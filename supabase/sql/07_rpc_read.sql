begin;

create or replace function public.level_json(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object('id', l.id, 'name', l.name)
  from public.levels l
  where l.id = p_id;
$$;

create or replace function public.student_json(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', s.id,
    'studentId', s.student_code,
    'username', s.username,
    'fullName', s.full_name,
    'levelId', s.level_id,
    'status', s.status,
    'createdAt', s.created_at
  )
  from public.app_users s
  where s.id = p_id and s.role = 'student';
$$;

create or replace function public.evaluator_json(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', e.id,
    'username', e.username,
    'fullName', e.full_name,
    'status', e.status,
    'createdAt', e.created_at
  )
  from public.app_users e
  where e.id = p_id and e.role = 'evaluator';
$$;

create or replace function public.field_json(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', f.id,
    'name', f.name,
    'defaultMaxScore', f.default_max_score,
    'description', f.description,
    'createdAt', f.created_at
  )
  from public.evaluation_fields f
  where f.id = p_id;
$$;

create or replace function public.assignment_json(p_evaluator_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'evaluatorId', a.evaluator_id,
    'mode', a.mode,
    'levelIds', coalesce((
      select jsonb_agg(al.level_id order by al.level_id)
      from public.assignment_levels al
      where al.evaluator_id = a.evaluator_id
    ), '[]'::jsonb),
    'studentIds', coalesce((
      select jsonb_agg(ast.student_id order by ast.student_id)
      from public.assignment_students ast
      where ast.evaluator_id = a.evaluator_id
    ), '[]'::jsonb)
  )
  from public.evaluator_assignments a
  where a.evaluator_id = p_evaluator_id;
$$;

create or replace function public.task_json(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'description', t.description,
    'type', t.type,
    'levelIds', coalesce((
      select jsonb_agg(tl.level_id order by tl.level_id)
      from public.task_levels tl
      where tl.task_id = t.id
    ), '[]'::jsonb),
    'periodId', t.period_id,
    'status', t.status,
    'fields', coalesce((
      select jsonb_agg(jsonb_build_object(
        'fieldId', tf.field_id,
        'maxScore', tf.max_score
      ) order by tf.sort_order, tf.field_id)
      from public.task_fields tf
      where tf.task_id = t.id
    ), '[]'::jsonb),
    'createdAt', t.created_at
  )
  from public.tasks t
  where t.id = p_id;
$$;

create or replace function public.period_json(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'startDate', p.start_date,
    'endDate', p.end_date,
    'status', p.status,
    'published', p.published,
    'createdAt', p.created_at
  )
  from public.periods p
  where p.id = p_id;
$$;

create or replace function public.evaluation_json(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', e.id,
    'evaluatorId', e.evaluator_id,
    'studentId', e.student_id,
    'periodId', e.period_id,
    'levelId', e.level_id,
    'scores', coalesce((
      select jsonb_object_agg(x.task_id, x.fields)
      from (
        select
          es.task_id,
          jsonb_object_agg(es.field_id, es.value) as fields
        from public.evaluation_scores es
        where es.evaluation_id = e.id
        group by es.task_id
      ) x
    ), '{}'::jsonb),
    'submitted', e.submitted,
    'updatedAt', e.updated_at
  )
  from public.evaluations e
  where e.id = p_id;
$$;

create or replace function public.publication_json(
  p_publication_id text,
  p_student_id text default null
)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', p.id,
    'periodId', p.period_id,
    'levelId', p.level_id,
    'publishedAt', p.published_at,
    'publishedBy', p.published_by,
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'studentId', pe.student_id,
        'levelId', pe.level_id,
        'overallScore', pe.overall_score,
        'maxScore', pe.max_score,
        'completed', pe.completed,
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object(
            'taskId', ptr.task_id,
            'name', ptr.name,
            'score', ptr.score,
            'maxScore', ptr.max_score,
            'completed', ptr.completed
          ) order by ptr.task_order, ptr.task_id)
          from public.publication_task_results ptr
          where ptr.publication_id = p.id
            and ptr.student_id = pe.student_id
        ), '[]'::jsonb)
      ) order by pe.student_id)
      from public.publication_entries pe
      where pe.publication_id = p.id
        and (p_student_id is null or pe.student_id = p_student_id)
    ), '[]'::jsonb)
  )
  from public.publications p
  where p.id = p_publication_id;
$$;

create or replace function public.compute_evaluation_snapshot(
  p_evaluation_id text,
  p_level_id text,
  p_period_id text
)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
with applicable_tasks as (
  select t.*
  from public.tasks t
  where t.period_id = p_period_id
    and t.status = 'active'
    and (
      t.type = 'common'
      or exists (
        select 1
        from public.task_levels tl
        where tl.task_id = t.id and tl.level_id = p_level_id
      )
    )
),
task_rows as (
  select
    t.id,
    t.name,
    t.created_at,
    t.sort_order,
    coalesce((
      select sum(es.value)
      from public.evaluation_scores es
      where es.evaluation_id = p_evaluation_id
        and es.task_id = t.id
        and es.value is not null
    ), 0)::integer as score,
    coalesce((
      select sum(tf.max_score)
      from public.task_fields tf
      where tf.task_id = t.id
    ), 0)::integer as max_score,
    (
      (select count(*) from public.task_fields tf where tf.task_id = t.id) > 0
      and
      (select count(*) from public.task_fields tf where tf.task_id = t.id)
        = (
          select count(*)
          from public.task_fields tf
          join public.evaluation_scores es
            on es.task_id = tf.task_id
           and es.field_id = tf.field_id
           and es.evaluation_id = p_evaluation_id
           and es.value is not null
          where tf.task_id = t.id
        )
    ) as completed
  from applicable_tasks t
),
task_rollup as (
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'taskId', tr.id,
      'name', tr.name,
      'score', tr.score,
      'maxScore', tr.max_score,
      'completed', tr.completed
    ) order by tr.sort_order, tr.created_at, tr.id), '[]'::jsonb) as tasks,
    coalesce(sum(tr.score), 0)::integer as score,
    coalesce(sum(tr.max_score), 0)::integer as max_score,
    count(*) as task_count,
    count(*) filter (where tr.completed) as completed_count
  from task_rows tr
)
select jsonb_build_object(
  'score', tr.score,
  'maxScore', tr.max_score,
  'completed',
    tr.task_count > 0
    and tr.completed_count = tr.task_count
    and coalesce((
      select e.submitted
      from public.evaluations e
      where e.id = p_evaluation_id
    ), false),
  'tasks', tr.tasks
)
from task_rollup tr;
$$;

create or replace function public.pick_best_evaluation(
  p_student_id text,
  p_period_id text,
  p_source_evaluator_id text default null
)
returns text
language plpgsql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_id text;
  v_record record;
  v_progress jsonb;
  v_rank integer;
  v_best_rank integer := -1;
begin
  if p_source_evaluator_id is not null then
    select e.id
    into v_id
    from public.evaluations e
    where e.student_id = p_student_id
      and e.period_id = p_period_id
      and e.evaluator_id = p_source_evaluator_id;

    if v_id is not null then
      return v_id;
    end if;
  end if;

  for v_record in
    select e.id, e.level_id
    from public.evaluations e
    where e.student_id = p_student_id
      and e.period_id = p_period_id
    order by e.updated_at desc, e.created_at
  loop
    v_progress := public.compute_evaluation_snapshot(
      v_record.id,
      v_record.level_id,
      p_period_id
    );

    v_rank := (
      case when (v_progress->>'completed')::boolean then 100000 else 0 end
    ) + (v_progress->>'score')::integer;

    if v_rank > v_best_rank then
      v_best_rank := v_rank;
      v_id := v_record.id;
    end if;
  end loop;

  return v_id;
end;
$$;

create or replace function public.rpc_load_data(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_user public.app_users;
  v_levels jsonb;
  v_students jsonb;
  v_evaluators jsonb;
  v_assignments jsonb;
  v_evaluations jsonb;
  v_fields jsonb;
  v_tasks jsonb;
  v_periods jsonb;
  v_publications jsonb;
begin
  v_user := public.require_session_user(p_token);

  select coalesce(
    jsonb_agg(public.level_json(l.id) order by lower(l.name)),
    '[]'::jsonb
  )
  into v_levels
  from public.levels l;

  select coalesce(
    jsonb_agg(public.student_json(s.id) order by lower(s.full_name)),
    '[]'::jsonb
  )
  into v_students
  from public.app_users s
  where s.role = 'student'
    and (
      v_user.role = 'admin'
      or (v_user.role = 'student' and s.id = v_user.id)
      or (
        v_user.role = 'evaluator'
        and (
          exists (
            select 1
            from public.evaluator_assignments a
            where a.evaluator_id = v_user.id
              and (
                a.mode = 'all'
                or exists (
                  select 1
                  from public.assignment_students ast
                  where ast.evaluator_id = a.evaluator_id
                    and ast.student_id = s.id
                )
                or exists (
                  select 1
                  from public.assignment_levels al
                  where al.evaluator_id = a.evaluator_id
                    and al.level_id = s.level_id
                )
              )
          )
          or exists (
            select 1
            from public.evaluations ev
            where ev.evaluator_id = v_user.id
              and ev.student_id = s.id
          )
        )
      )
    );

  select coalesce(
    jsonb_agg(public.evaluator_json(e.id) order by lower(e.full_name)),
    '[]'::jsonb
  )
  into v_evaluators
  from public.app_users e
  where e.role = 'evaluator'
    and (
      v_user.role = 'admin'
      or (v_user.role = 'evaluator' and e.id = v_user.id)
    );

  select coalesce(
    jsonb_agg(public.assignment_json(a.evaluator_id) order by a.evaluator_id),
    '[]'::jsonb
  )
  into v_assignments
  from public.evaluator_assignments a
  where v_user.role = 'admin'
    or (v_user.role = 'evaluator' and a.evaluator_id = v_user.id);

  select coalesce(
    jsonb_agg(public.evaluation_json(e.id) order by e.updated_at desc),
    '[]'::jsonb
  )
  into v_evaluations
  from public.evaluations e
  where v_user.role = 'admin'
    or (v_user.role = 'evaluator' and e.evaluator_id = v_user.id);

  select coalesce(
    jsonb_agg(public.field_json(f.id) order by lower(f.name)),
    '[]'::jsonb
  )
  into v_fields
  from public.evaluation_fields f
  where v_user.role in ('admin', 'evaluator');

  select coalesce(
    jsonb_agg(public.task_json(t.id) order by t.sort_order, t.created_at, t.id),
    '[]'::jsonb
  )
  into v_tasks
  from public.tasks t
  where v_user.role in ('admin', 'evaluator');

  select coalesce(
    jsonb_agg(public.period_json(p.id) order by p.created_at, p.id),
    '[]'::jsonb
  )
  into v_periods
  from public.periods p;

  if v_user.role = 'admin' then
    select coalesce(
      jsonb_agg(public.publication_json(p.id) order by p.published_at),
      '[]'::jsonb
    )
    into v_publications
    from public.publications p;
  elsif v_user.role = 'student' then
    select coalesce(
      jsonb_agg(public.publication_json(p.id, v_user.id) order by p.published_at),
      '[]'::jsonb
    )
    into v_publications
    from public.publications p
    where exists (
      select 1
      from public.publication_entries pe
      where pe.publication_id = p.id
        and pe.student_id = v_user.id
    );
  else
    v_publications := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'levels', v_levels,
    'students', v_students,
    'evaluators', v_evaluators,
    'assignments', v_assignments,
    'evaluations', v_evaluations,
    'fields', v_fields,
    'tasks', v_tasks,
    'periods', v_periods,
    'publications', v_publications
  );
end;
$$;

revoke all on function public.level_json(text) from public, anon, authenticated;
revoke all on function public.student_json(text) from public, anon, authenticated;
revoke all on function public.evaluator_json(text) from public, anon, authenticated;
revoke all on function public.field_json(text) from public, anon, authenticated;
revoke all on function public.assignment_json(text) from public, anon, authenticated;
revoke all on function public.task_json(text) from public, anon, authenticated;
revoke all on function public.period_json(text) from public, anon, authenticated;
revoke all on function public.evaluation_json(text) from public, anon, authenticated;
revoke all on function public.publication_json(text, text) from public, anon, authenticated;
revoke all on function public.compute_evaluation_snapshot(text, text, text) from public, anon, authenticated;
revoke all on function public.pick_best_evaluation(text, text, text) from public, anon, authenticated;

grant execute on function public.rpc_load_data(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
