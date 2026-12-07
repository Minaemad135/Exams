begin;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger levels_set_updated_at
before update on public.levels
for each row execute function public.set_updated_at();

create trigger app_users_set_updated_at
before update on public.app_users
for each row execute function public.set_updated_at();

create trigger evaluator_assignments_set_updated_at
before update on public.evaluator_assignments
for each row execute function public.set_updated_at();

create trigger evaluation_fields_set_updated_at
before update on public.evaluation_fields
for each row execute function public.set_updated_at();

create trigger periods_set_updated_at
before update on public.periods
for each row execute function public.set_updated_at();

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

create trigger evaluations_set_updated_at
before update on public.evaluations
for each row execute function public.set_updated_at();

create trigger user_preferences_set_updated_at
before update on public.user_preferences
for each row execute function public.set_updated_at();

create or replace function public.validate_evaluator_assignment_row()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from public.app_users
    where id = new.evaluator_id and role = 'evaluator'
  ) then
    raise exception 'assignment_requires_evaluator' using errcode = '23514';
  end if;

  if new.mode = 'all' and (
    exists (
      select 1
      from public.assignment_levels
      where evaluator_id = new.evaluator_id
    )
    or exists (
      select 1
      from public.assignment_students
      where evaluator_id = new.evaluator_id
    )
  ) then
    raise exception 'assignment_mode_all_cannot_have_children'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger evaluator_assignments_validate
before insert or update on public.evaluator_assignments
for each row execute function public.validate_evaluator_assignment_row();

create or replace function public.validate_assignment_child()
returns trigger
language plpgsql
as $$
declare
  v_mode public.assignment_mode;
begin
  select mode into v_mode
  from public.evaluator_assignments
  where evaluator_id = new.evaluator_id;

  if not found then
    raise exception 'assignment_parent_not_found' using errcode = '23503';
  end if;

  if v_mode <> 'assigned' then
    raise exception 'assignment_mode_all_cannot_have_children'
      using errcode = '23514';
  end if;

  if tg_table_name = 'assignment_students' then
    if not exists (
      select 1
      from public.app_users
      where id = new.student_id and role = 'student'
    ) then
      raise exception 'assignment_requires_student' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger assignment_levels_validate
before insert on public.assignment_levels
for each row execute function public.validate_assignment_child();

create trigger assignment_students_validate
before insert on public.assignment_students
for each row execute function public.validate_assignment_child();

create or replace function public.prepare_evaluation()
returns trigger
language plpgsql
as $$
declare
  v_evaluator_role public.user_role;
  v_assignment_mode public.assignment_mode;
  v_student_role public.user_role;
  v_student_level text;
begin
  select role into v_evaluator_role
  from public.app_users
  where id = new.evaluator_id;

  if v_evaluator_role is distinct from 'evaluator' then
    raise exception 'evaluation_requires_evaluator' using errcode = '23514';
  end if;

  select mode into v_assignment_mode
  from public.evaluator_assignments
  where evaluator_id = new.evaluator_id;

  if not found then
    raise exception 'evaluation_requires_assignment' using errcode = '23514';
  end if;

  select role, level_id into v_student_role, v_student_level
  from public.app_users
  where id = new.student_id;

  if v_student_role is distinct from 'student' then
    raise exception 'evaluation_requires_student' using errcode = '23514';
  end if;

  if v_assignment_mode = 'assigned'
    and not exists (
      select 1
      from public.assignment_students
      where evaluator_id = new.evaluator_id
        and student_id = new.student_id
    )
    and not exists (
      select 1
      from public.assignment_levels
      where evaluator_id = new.evaluator_id
        and level_id = v_student_level
    )
  then
    raise exception 'evaluation_not_assigned' using errcode = '23514';
  end if;

  if new.level_id is null then
    new.level_id := v_student_level;
  end if;

  if new.level_id is distinct from v_student_level then
    raise exception 'evaluation_level_mismatch' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger evaluations_prepare
before insert on public.evaluations
for each row execute function public.prepare_evaluation();

create or replace function public.validate_evaluation_identity()
returns trigger
language plpgsql
as $$
begin
  if new.evaluator_id is distinct from old.evaluator_id
    or new.student_id is distinct from old.student_id
    or new.period_id is distinct from old.period_id
    or new.level_id is distinct from old.level_id
  then
    raise exception 'evaluation_identity_immutable' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger evaluations_identity_guard
before update on public.evaluations
for each row execute function public.validate_evaluation_identity();

create or replace function public.validate_evaluation_submit()
returns trigger
language plpgsql
as $$
declare
  v_applicable_count integer;
  v_missing_count integer;
begin
  if new.submitted and not old.submitted then
    select count(*) into v_applicable_count
    from public.tasks t
    where t.period_id = new.period_id
      and t.status = 'active'
      and (
        t.type = 'common'
        or exists (
          select 1
          from public.task_levels tl
          where tl.task_id = t.id and tl.level_id = new.level_id
        )
      );

    if v_applicable_count = 0 then
      raise exception 'incomplete_evaluation' using errcode = '23514';
    end if;

    select count(*) into v_missing_count
    from public.tasks t
    join public.task_fields tf on tf.task_id = t.id
    where t.period_id = new.period_id
      and t.status = 'active'
      and (
        t.type = 'common'
        or exists (
          select 1
          from public.task_levels tl
          where tl.task_id = t.id and tl.level_id = new.level_id
        )
      )
      and not exists (
        select 1
        from public.evaluation_scores es
        where es.evaluation_id = new.id
          and es.task_id = tf.task_id
          and es.field_id = tf.field_id
          and es.value is not null
      );

    if v_missing_count > 0 then
      raise exception 'incomplete_evaluation' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger evaluations_submit_guard
before update on public.evaluations
for each row execute function public.validate_evaluation_submit();

create or replace function public.validate_evaluation_score()
returns trigger
language plpgsql
as $$
declare
  v_period_id text;
  v_level_id text;
  v_task_period_id text;
  v_task_type public.task_type;
  v_max_score integer;
begin
  select period_id, level_id into v_period_id, v_level_id
  from public.evaluations
  where id = new.evaluation_id;

  if not found then
    raise exception 'evaluation_not_found' using errcode = '23503';
  end if;

  select period_id, type into v_task_period_id, v_task_type
  from public.tasks
  where id = new.task_id;

  if not found then
    raise exception 'task_not_found' using errcode = '23503';
  end if;

  if v_task_period_id <> v_period_id then
    raise exception 'score_task_period_mismatch' using errcode = '23514';
  end if;

  if v_task_type = 'level' and not exists (
    select 1
    from public.task_levels
    where task_id = new.task_id and level_id = v_level_id
  ) then
    raise exception 'score_task_not_applicable' using errcode = '23514';
  end if;

  select max_score into v_max_score
  from public.task_fields
  where task_id = new.task_id and field_id = new.field_id;

  if not found then
    raise exception 'score_field_not_in_task' using errcode = '23514';
  end if;

  if new.value is not null and (new.value < 0 or new.value > v_max_score) then
    raise exception 'invalid_score' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger evaluation_scores_validate
before insert or update on public.evaluation_scores
for each row execute function public.validate_evaluation_score();

create or replace function public.validate_task_row()
returns trigger
language plpgsql
as $$
declare
  v_task_id text;
  v_type public.task_type;
  v_status public.account_status;
  v_field_count integer;
  v_total integer;
  v_level_count integer;
  v_invalid_scores integer;
begin
  if tg_table_name = 'tasks' then
    if tg_op = 'DELETE' then
      v_task_id := old.id;
    else
      v_task_id := new.id;
    end if;
  elsif tg_table_name in ('task_fields', 'task_levels') then
    if tg_op = 'DELETE' then
      v_task_id := old.task_id;
    else
      v_task_id := new.task_id;
    end if;
  else
    return null;
  end if;

  if tg_table_name = 'task_fields' and tg_op in ('INSERT', 'UPDATE') then
    select count(*) into v_invalid_scores
    from public.evaluation_scores
    where task_id = new.task_id
      and field_id = new.field_id
      and value is not null
      and value > new.max_score;

    if v_invalid_scores > 0 then
      raise exception 'field_max_below_existing_scores' using errcode = '23514';
    end if;
  end if;

  select type, status into v_type, v_status
  from public.tasks
  where id = v_task_id;

  if not found then
    return null;
  end if;

  select count(*), coalesce(sum(max_score), 0)
  into v_field_count, v_total
  from public.task_fields
  where task_id = v_task_id;

  select count(*) into v_level_count
  from public.task_levels
  where task_id = v_task_id;

  if v_type = 'level' and v_level_count = 0 then
    raise exception 'task_levels_required' using errcode = '23514';
  end if;

  if v_type = 'common' and v_level_count > 0 then
    raise exception 'task_levels_not_allowed' using errcode = '23514';
  end if;

  if v_status = 'active' then
    if v_field_count = 0 then
      raise exception 'task_fields_required' using errcode = '23514';
    end if;

    if v_total <> 10 then
      raise exception 'task_fields_must_total_ten' using errcode = '23514';
    end if;
  end if;

  return null;
end;
$$;

create constraint trigger tasks_validate_row
after insert or update on public.tasks
deferrable initially deferred
for each row execute function public.validate_task_row();

create constraint trigger task_fields_validate_row
after insert or update or delete on public.task_fields
deferrable initially deferred
for each row execute function public.validate_task_row();

create constraint trigger task_levels_validate_row
after insert or update or delete on public.task_levels
deferrable initially deferred
for each row execute function public.validate_task_row();

commit;
