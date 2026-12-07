do $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.app_setup_tokens;
  if v_count <> 0 then
    raise exception 'expected 0 setup tokens, found %', v_count;
  end if;

  select count(*) into v_count from public.app_sessions;
  if v_count <> 0 then
    raise exception 'expected 0 sessions, found %', v_count;
  end if;

  select count(*) into v_count from public.login_attempts;
  if v_count <> 0 then
    raise exception 'expected 0 login attempts, found %', v_count;
  end if;

  select count(*) into v_count from public.audit_log;
  if v_count <> 0 then
    raise exception 'expected 0 audit log rows, found %', v_count;
  end if;

  select count(*) into v_count
  from public.app_users
  where role = 'admin' and password_hash is not null;
  if v_count <> 0 then
    raise exception 'admin password should still be unset, found %', v_count;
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
      'audit_log',
      'app_setup_tokens'
    );
  if v_count <> 20 then
    raise exception 'expected 20 public tables, found %', v_count;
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
      'audit_log',
      'app_setup_tokens'
    )
    and not c.relrowsecurity;
  if v_count <> 0 then
    raise exception 'found % public tables without RLS', v_count;
  end if;

  select count(*) into v_count
  from information_schema.role_table_grants
  where table_schema = 'public'
    and grantee in ('anon', 'authenticated', 'PUBLIC');
  if v_count <> 0 then
    raise exception 'found % direct table grants for anon/authenticated', v_count;
  end if;

  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname like 'rpc\_%'
    and not p.prosecdef;
  if v_count <> 0 then
    raise exception 'found % RPC functions without security definer', v_count;
  end if;

  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname like 'rpc\_%'
    and (
      p.proconfig is null
      or not exists (
        select 1
        from unnest(p.proconfig) cfg
        where cfg like 'search_path=%'
      )
    );
  if v_count <> 0 then
    raise exception 'found % RPC functions without a fixed search_path', v_count;
  end if;

  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname like 'rpc\_%'
    and not has_function_privilege('anon', p.oid, 'EXECUTE');
  if v_count <> 0 then
    raise exception 'found % RPC functions not executable by anon', v_count;
  end if;

  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname like 'rpc\_%'
    and not has_function_privilege('authenticated', p.oid, 'EXECUTE');
  if v_count <> 0 then
    raise exception 'found % RPC functions not executable by authenticated', v_count;
  end if;

  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'user_json',
      'password_validation_error',
      'find_session_user',
      'require_session_user',
      'require_admin',
      'require_staff',
      'issue_admin_setup_token',
      'level_json',
      'student_json',
      'evaluator_json',
      'field_json',
      'assignment_json',
      'task_json',
      'period_json',
      'evaluation_json',
      'publication_json',
      'compute_evaluation_snapshot',
      'pick_best_evaluation',
      'validate_task_payload'
    )
    and (
      has_function_privilege('anon', p.oid, 'EXECUTE')
      or has_function_privilege('authenticated', p.oid, 'EXECUTE')
    );
  if v_count <> 0 then
    raise exception 'found % internal functions exposed to client roles', v_count;
  end if;

  if not has_function_privilege(
    'service_role',
    'public.issue_admin_setup_token(integer)',
    'EXECUTE'
  ) then
    raise exception 'service_role cannot execute issue_admin_setup_token';
  end if;

  if (public.rpc_setup_status()->>'ok')::boolean is distinct from true then
    raise exception 'rpc_setup_status did not return ok';
  end if;

  if (public.rpc_me('invalid-token')->>'ok')::boolean is distinct from false then
    raise exception 'rpc_me accepted an invalid token';
  end if;

  raise notice 'RPC surface, grants, RLS, and setup state verified successfully.';
end;
$$;
