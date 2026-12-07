begin;

create or replace function public.rpc_save_score(
  p_token text,
  p_evaluator_id text,
  p_student_id text,
  p_period_id text,
  p_task_id text,
  p_field_id text,
  p_value integer,
  p_allow_closed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_user public.app_users;
  v_student_level text;
  v_period_status public.period_status;
  v_task_type public.task_type;
  v_task_period_id text;
  v_max_score integer;
  v_eval_id text;
  v_eval_level_id text;
begin
  v_user := public.require_staff(p_token);

  if v_user.role = 'evaluator' then
    if v_user.id <> p_evaluator_id then
      return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    p_allow_closed := false;
  else
    if not exists (
      select 1 from public.app_users
      where id = p_evaluator_id and role = 'evaluator'
    ) then
      return jsonb_build_object('ok', false, 'error', 'notFound');
    end if;
  end if;

  select level_id
  into v_student_level
  from public.app_users
  where id = p_student_id and role = 'student';

  if v_student_level is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_user.role = 'evaluator' and not exists (
    select 1
    from public.app_users
    where id = p_student_id and status = 'active'
  ) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if v_user.role = 'evaluator' and not exists (
    select 1
    from public.evaluator_assignments a
    where a.evaluator_id = v_user.id
      and (
        a.mode = 'all'
        or exists (
          select 1
          from public.assignment_students ast
          where ast.evaluator_id = a.evaluator_id
            and ast.student_id = p_student_id
        )
        or exists (
          select 1
          from public.assignment_levels al
          where al.evaluator_id = a.evaluator_id
            and al.level_id = v_student_level
        )
      )
  ) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  select status
  into v_period_status
  from public.periods
  where id = p_period_id;

  if v_period_status is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_period_status = 'closed' and not p_allow_closed then
    return jsonb_build_object('ok', false, 'error', 'periodClosed');
  end if;

  select type, period_id
  into v_task_type, v_task_period_id
  from public.tasks
  where id = p_task_id;

  if v_task_type is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_task_period_id <> p_period_id then
    return jsonb_build_object('ok', false, 'error', 'invalidTask');
  end if;

  select max_score
  into v_max_score
  from public.task_fields
  where task_id = p_task_id and field_id = p_field_id;

  if v_max_score is null then
    return jsonb_build_object('ok', false, 'error', 'invalidTask');
  end if;

  if p_value is not null and (p_value < 0 or p_value > v_max_score) then
    return jsonb_build_object('ok', false, 'error', 'invalidScore');
  end if;

  select id, level_id
  into v_eval_id, v_eval_level_id
  from public.evaluations
  where evaluator_id = p_evaluator_id
    and student_id = p_student_id
    and period_id = p_period_id;

  if v_eval_id is null then
    if p_value is null then
      return jsonb_build_object('ok', true);
    end if;
    v_eval_level_id := v_student_level;
  end if;

  if v_task_type = 'level' and not exists (
    select 1
    from public.task_levels
    where task_id = p_task_id and level_id = v_eval_level_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalidTask');
  end if;

  if v_eval_id is null then
    insert into public.evaluations (
      evaluator_id,
      student_id,
      period_id,
      level_id
    )
    values (
      p_evaluator_id,
      p_student_id,
      p_period_id,
      v_student_level
    )
    returning id into v_eval_id;
  end if;

  insert into public.evaluation_scores (
    evaluation_id,
    task_id,
    field_id,
    value
  )
  values (
    v_eval_id,
    p_task_id,
    p_field_id,
    p_value
  )
  on conflict (evaluation_id, task_id, field_id)
  do update set value = excluded.value;

  update public.evaluations
  set updated_at = now()
  where id = v_eval_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_submit_evaluation(
  p_token text,
  p_evaluator_id text,
  p_student_id text,
  p_period_id text,
  p_allow_closed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_user public.app_users;
  v_student_level text;
  v_period_status public.period_status;
  v_eval_id text;
begin
  v_user := public.require_staff(p_token);

  if v_user.role = 'evaluator' then
    if v_user.id <> p_evaluator_id then
      return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    p_allow_closed := false;
  else
    if not exists (
      select 1 from public.app_users
      where id = p_evaluator_id and role = 'evaluator'
    ) then
      return jsonb_build_object('ok', false, 'error', 'notFound');
    end if;
  end if;

  select level_id
  into v_student_level
  from public.app_users
  where id = p_student_id and role = 'student';

  if v_student_level is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_user.role = 'evaluator' and not exists (
    select 1
    from public.app_users
    where id = p_student_id and status = 'active'
  ) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if v_user.role = 'evaluator' and not exists (
    select 1
    from public.evaluator_assignments a
    where a.evaluator_id = v_user.id
      and (
        a.mode = 'all'
        or exists (
          select 1
          from public.assignment_students ast
          where ast.evaluator_id = a.evaluator_id
            and ast.student_id = p_student_id
        )
        or exists (
          select 1
          from public.assignment_levels al
          where al.evaluator_id = a.evaluator_id
            and al.level_id = v_student_level
        )
      )
  ) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  select status
  into v_period_status
  from public.periods
  where id = p_period_id;

  if v_period_status is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_period_status = 'closed' and not p_allow_closed then
    return jsonb_build_object('ok', false, 'error', 'periodClosed');
  end if;

  select id
  into v_eval_id
  from public.evaluations
  where evaluator_id = p_evaluator_id
    and student_id = p_student_id
    and period_id = p_period_id;

  if v_eval_id is null then
    return jsonb_build_object('ok', false, 'error', 'incompleteEvaluation');
  end if;

  begin
    update public.evaluations
    set submitted = true
    where id = v_eval_id;
  exception
    when check_violation then
      return jsonb_build_object('ok', false, 'error', 'incompleteEvaluation');
  end;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.rpc_save_score(text, text, text, text, text, text, integer, boolean) to anon, authenticated;
grant execute on function public.rpc_submit_evaluation(text, text, text, text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
