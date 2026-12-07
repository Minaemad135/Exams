do $$
declare
  v_count integer;
begin
  select count(*) into v_count from pg_extension where extname = 'pgcrypto';
  if v_count <> 1 then
    raise exception 'expected pgcrypto extension, found %', v_count;
  end if;

  select count(*) into v_count from public.levels;
  if v_count <> 3 then
    raise exception 'expected 3 levels, found %', v_count;
  end if;

  select count(*) into v_count from public.app_users where role = 'admin';
  if v_count <> 1 then
    raise exception 'expected 1 admin, found %', v_count;
  end if;

  select count(*) into v_count from public.app_users where role = 'evaluator';
  if v_count <> 2 then
    raise exception 'expected 2 evaluators, found %', v_count;
  end if;

  select count(*) into v_count from public.app_users where role = 'student';
  if v_count <> 2 then
    raise exception 'expected 2 students, found %', v_count;
  end if;

  select count(*) into v_count from public.evaluation_fields;
  if v_count <> 2 then
    raise exception 'expected 2 evaluation fields, found %', v_count;
  end if;

  select count(*) into v_count from public.periods;
  if v_count <> 2 then
    raise exception 'expected 2 periods, found %', v_count;
  end if;

  select count(*) into v_count from public.tasks;
  if v_count <> 3 then
    raise exception 'expected 3 tasks, found %', v_count;
  end if;

  select count(*) into v_count from public.task_fields;
  if v_count <> 6 then
    raise exception 'expected 6 task fields, found %', v_count;
  end if;

  select count(*) into v_count from public.task_levels;
  if v_count <> 2 then
    raise exception 'expected 2 task levels, found %', v_count;
  end if;

  select count(*) into v_count from public.evaluator_assignments;
  if v_count <> 2 then
    raise exception 'expected 2 evaluator assignments, found %', v_count;
  end if;

  select count(*) into v_count from public.assignment_levels;
  if v_count <> 1 then
    raise exception 'expected 1 assignment level, found %', v_count;
  end if;

  select count(*) into v_count from public.assignment_students;
  if v_count <> 1 then
    raise exception 'expected 1 assignment student, found %', v_count;
  end if;

  select count(*) into v_count from public.evaluations;
  if v_count <> 4 then
    raise exception 'expected 4 evaluations, found %', v_count;
  end if;

  select count(*) into v_count from public.evaluation_scores;
  if v_count <> 16 then
    raise exception 'expected 16 evaluation scores, found %', v_count;
  end if;

  select count(*) into v_count from public.publications;
  if v_count <> 1 then
    raise exception 'expected 1 publication, found %', v_count;
  end if;

  select count(*) into v_count from public.publication_entries;
  if v_count <> 1 then
    raise exception 'expected 1 publication entry, found %', v_count;
  end if;

  select count(*) into v_count from public.publication_task_results;
  if v_count <> 2 then
    raise exception 'expected 2 publication task results, found %', v_count;
  end if;

  select count(*) into v_count from public.user_preferences;
  if v_count <> 0 then
    raise exception 'expected 0 user preferences, found %', v_count;
  end if;

  select count(*) into v_count from public.app_sessions;
  if v_count <> 0 then
    raise exception 'expected 0 app sessions, found %', v_count;
  end if;

  select count(*) into v_count from public.login_attempts;
  if v_count <> 0 then
    raise exception 'expected 0 login attempts, found %', v_count;
  end if;

  select count(*) into v_count from public.audit_log;
  if v_count <> 0 then
    raise exception 'expected 0 audit log rows, found %', v_count;
  end if;

  select count(*) into v_count from public.periods where status = 'active';
  if v_count <> 1 then
    raise exception 'expected exactly 1 active period, found %', v_count;
  end if;

  select count(*) into v_count
  from public.app_users u
  left join public.levels l on l.id = u.level_id
  where u.role = 'student' and l.id is null;

  if v_count <> 0 then
    raise exception 'found % students with missing levels', v_count;
  end if;

  select count(*) into v_count
  from (
    select t.id
    from public.tasks t
    left join public.task_fields tf on tf.task_id = t.id
    where t.status = 'active'
    group by t.id
    having coalesce(sum(tf.max_score), 0) <> 10
  ) invalid_tasks;

  if v_count <> 0 then
    raise exception 'found % active tasks whose fields do not total 10', v_count;
  end if;

  select count(*) into v_count
  from public.tasks t
  where t.type = 'level'
    and not exists (
      select 1 from public.task_levels tl where tl.task_id = t.id
    );

  if v_count <> 0 then
    raise exception 'found % level tasks with no levels', v_count;
  end if;

  select count(*) into v_count
  from public.tasks t
  where t.type = 'common'
    and exists (
      select 1 from public.task_levels tl where tl.task_id = t.id
    );

  if v_count <> 0 then
    raise exception 'found % common tasks with level rows', v_count;
  end if;

  select count(*) into v_count
  from public.evaluation_scores es
  join public.task_fields tf
    on tf.task_id = es.task_id and tf.field_id = es.field_id
  where es.value is null or es.value < 0 or es.value > tf.max_score;

  if v_count <> 0 then
    raise exception 'found % invalid evaluation scores', v_count;
  end if;

  select count(*) into v_count
  from public.evaluations e
  join public.app_users s on s.id = e.student_id
  where e.level_id <> s.level_id;

  if v_count <> 0 then
    raise exception 'found % evaluations with mismatched student levels', v_count;
  end if;

  select count(*) into v_count
  from public.evaluations e
  where e.submitted
    and (
      not exists (
        select 1
        from public.tasks t
        where t.period_id = e.period_id
          and t.status = 'active'
          and (
            t.type = 'common'
            or exists (
              select 1
              from public.task_levels tl
              where tl.task_id = t.id and tl.level_id = e.level_id
            )
          )
      )
      or exists (
        select 1
        from public.tasks t
        join public.task_fields tf on tf.task_id = t.id
        where t.period_id = e.period_id
          and t.status = 'active'
          and (
            t.type = 'common'
            or exists (
              select 1
              from public.task_levels tl
              where tl.task_id = t.id and tl.level_id = e.level_id
            )
          )
          and not exists (
            select 1
            from public.evaluation_scores es
            where es.evaluation_id = e.id
              and es.task_id = tf.task_id
              and es.field_id = tf.field_id
              and es.value is not null
          )
      )
    );

  if v_count <> 0 then
    raise exception 'found % submitted evaluations with missing scores', v_count;
  end if;

  select count(*) into v_count
  from public.publication_entries pe
  join public.app_users s on s.id = pe.student_id
  where s.role <> 'student' or pe.level_id <> s.level_id;

  if v_count <> 0 then
    raise exception 'found % invalid publication entries', v_count;
  end if;

  select count(*) into v_count
  from public.app_users
  where role in ('admin', 'evaluator') and password_hash is not null;

  if v_count <> 0 then
    raise exception 'seed staff must not have passwords yet, found %', v_count;
  end if;

  select count(*) into v_count
  from public.app_users
  where role = 'student' and password_hash is not null;

  if v_count <> 0 then
    raise exception 'students must not have password hashes, found %', v_count;
  end if;

  select count(*) into v_count
  from information_schema.role_table_grants
  where table_schema = 'public'
    and grantee in ('anon', 'authenticated', 'PUBLIC');

  if v_count <> 0 then
    raise exception 'found % direct table grants for anon/authenticated', v_count;
  end if;

  select count(*) into v_count
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relname in (
      'levels',
      'app_users',
      'evaluator_assignments',
      'assignment_levels',
      'assignment_students',
      'evaluation_fields',
      'periods',
      'tasks',
      'task_levels',
      'task_fields',
      'evaluations',
      'evaluation_scores',
      'publications',
      'publication_entries',
      'publication_task_results',
      'user_preferences',
      'app_sessions',
      'login_attempts',
      'audit_log'
    );

  if v_count <> 19 then
    raise exception 'expected 19 public tables, found %', v_count;
  end if;

  select count(*) into v_count
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relname in (
      'levels',
      'app_users',
      'evaluator_assignments',
      'assignment_levels',
      'assignment_students',
      'evaluation_fields',
      'periods',
      'tasks',
      'task_levels',
      'task_fields',
      'evaluations',
      'evaluation_scores',
      'publications',
      'publication_entries',
      'publication_task_results',
      'user_preferences',
      'app_sessions',
      'login_attempts',
      'audit_log'
    )
    and not c.relrowsecurity;

  if v_count <> 0 then
    raise exception 'found % public tables without RLS', v_count;
  end if;

  raise notice 'Supabase schema, seed, and lockdown verified successfully.';
end;
$$;
