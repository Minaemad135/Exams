begin;

create or replace function public.validate_task_payload(
  p_name text,
  p_type public.task_type,
  p_level_ids text[],
  p_period_id text,
  p_status public.account_status,
  p_fields jsonb
)
returns text
language plpgsql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_count integer;
  v_total integer;
begin
  if p_name is null or btrim(p_name) = '' then
    return 'required';
  end if;

  if p_type is null or p_status is null then
    return 'required';
  end if;

  if p_period_id is null
    or not exists (
      select 1 from public.periods where id = p_period_id
    )
  then
    return 'required';
  end if;

  if p_type = 'level' and coalesce(array_length(p_level_ids, 1), 0) = 0 then
    return 'required';
  end if;

  if p_type = 'level' and exists (
    select 1
    from unnest(coalesce(p_level_ids, '{}'::text[])) l
    where not exists (
      select 1 from public.levels where id = l
    )
  ) then
    return 'invalidTask';
  end if;

  if p_fields is null
    or jsonb_typeof(p_fields) <> 'array'
    or jsonb_array_length(p_fields) = 0
  then
    return 'invalidTask';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_fields) e
    where jsonb_typeof(e) <> 'object'
  ) then
    return 'invalidTask';
  end if;

  select count(*)
  into v_count
  from jsonb_to_recordset(p_fields)
    as x("fieldId" text, "maxScore" integer)
  where x."fieldId" is null or x."maxScore" is null;

  if v_count > 0 then
    return 'invalidTask';
  end if;

  select count(*)
  into v_count
  from jsonb_to_recordset(p_fields)
    as x("fieldId" text, "maxScore" integer)
  where not exists (
    select 1 from public.evaluation_fields f where f.id = x."fieldId"
  );

  if v_count > 0 then
    return 'invalidTask';
  end if;

  select count(*) - count(distinct x."fieldId")
  into v_count
  from jsonb_to_recordset(p_fields)
    as x("fieldId" text, "maxScore" integer);

  if v_count > 0 then
    return 'duplicateField';
  end if;

  select count(*)
  into v_count
  from jsonb_to_recordset(p_fields)
    as x("fieldId" text, "maxScore" integer)
  where x."maxScore" <= 0;

  if v_count > 0 then
    return 'invalidMaxScore';
  end if;

  select coalesce(sum(x."maxScore"), 0)
  into v_total
  from jsonb_to_recordset(p_fields)
    as x("fieldId" text, "maxScore" integer);

  if p_status = 'active' and v_total <> 10 then
    return 'fieldsMustTotalTen';
  end if;

  return null;
end;
$$;

create or replace function public.rpc_add_level(
  p_token text,
  p_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_name text;
  v_id text;
begin
  v_admin := public.require_admin(p_token);
  v_name := btrim(coalesce(p_name, ''));

  if v_name = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if exists (
    select 1 from public.levels where lower(name) = lower(v_name)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateLevel');
  end if;

  insert into public.levels (name)
  values (v_name)
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'data', public.level_json(v_id)
  );
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateLevel');
end;
$$;

create or replace function public.rpc_update_level(
  p_token text,
  p_id text,
  p_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_name text;
begin
  v_admin := public.require_admin(p_token);
  v_name := btrim(coalesce(p_name, ''));

  if v_name = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if not exists (
    select 1 from public.levels where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1
    from public.levels
    where id <> p_id and lower(name) = lower(v_name)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateLevel');
  end if;

  update public.levels set name = v_name where id = p_id;

  return jsonb_build_object('ok', true);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateLevel');
end;
$$;

create or replace function public.rpc_delete_level(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.levels where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1 from public.app_users where level_id = p_id
  ) or exists (
    select 1 from public.assignment_levels where level_id = p_id
  ) or exists (
    select 1 from public.task_levels where level_id = p_id
  ) or exists (
    select 1 from public.evaluations where level_id = p_id
  ) or exists (
    select 1 from public.publications where level_id = p_id
  ) or exists (
    select 1 from public.publication_entries where level_id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'levelInUse');
  end if;

  delete from public.levels where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_add_student(
  p_token text,
  p_full_name text,
  p_student_id text,
  p_username text,
  p_level_id text,
  p_status public.account_status default 'active'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_full_name text;
  v_student_id text;
  v_username text;
  v_id text;
begin
  v_admin := public.require_admin(p_token);
  v_full_name := btrim(coalesce(p_full_name, ''));
  v_student_id := btrim(coalesce(p_student_id, ''));
  v_username := btrim(coalesce(p_username, ''));

  if p_status is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if v_full_name = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if v_student_id = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if v_username = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if lower(v_username) = 'admin' then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
  end if;

  if p_level_id is null
    or not exists (
      select 1 from public.levels where id = p_level_id
    )
  then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if exists (
    select 1
    from public.app_users
    where role = 'student'
      and lower(student_code) = lower(v_student_id)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateStudentId');
  end if;

  if exists (
    select 1
    from public.app_users
    where role = 'student'
      and lower(username) = lower(v_username)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
  end if;

  insert into public.app_users (
    role,
    username,
    full_name,
    status,
    student_code,
    level_id
  )
  values (
    'student',
    v_username,
    v_full_name,
    p_status,
    v_student_id,
    p_level_id
  )
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'data', public.student_json(v_id)
  );
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
end;
$$;

create or replace function public.rpc_update_student(
  p_token text,
  p_id text,
  p_full_name text,
  p_student_id text,
  p_username text,
  p_level_id text,
  p_status public.account_status default 'active'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_full_name text;
  v_student_id text;
  v_username text;
begin
  v_admin := public.require_admin(p_token);
  v_full_name := btrim(coalesce(p_full_name, ''));
  v_student_id := btrim(coalesce(p_student_id, ''));
  v_username := btrim(coalesce(p_username, ''));

  if not exists (
    select 1 from public.app_users where id = p_id and role = 'student'
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if p_status is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if v_full_name = '' or v_student_id = '' or v_username = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if lower(v_username) = 'admin' then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
  end if;

  if p_level_id is null
    or not exists (
      select 1 from public.levels where id = p_level_id
    )
  then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if exists (
    select 1
    from public.app_users
    where role = 'student'
      and id <> p_id
      and lower(student_code) = lower(v_student_id)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateStudentId');
  end if;

  if exists (
    select 1
    from public.app_users
    where role = 'student'
      and id <> p_id
      and lower(username) = lower(v_username)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
  end if;

  update public.app_users
  set
    full_name = v_full_name,
    student_code = v_student_id,
    username = v_username,
    level_id = p_level_id,
    status = p_status
  where id = p_id;

  if p_status = 'inactive' then
    delete from public.app_sessions where user_id = p_id;
  end if;

  return jsonb_build_object('ok', true);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
end;
$$;

create or replace function public.rpc_set_student_status(
  p_token text,
  p_id text,
  p_status public.account_status
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if p_status is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if not exists (
    select 1 from public.app_users where id = p_id and role = 'student'
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  update public.app_users set status = p_status where id = p_id;

  if p_status = 'inactive' then
    delete from public.app_sessions where user_id = p_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_add_evaluator(
  p_token text,
  p_full_name text,
  p_username text,
  p_password text,
  p_status public.account_status default 'active'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_full_name text;
  v_username text;
  v_error text;
  v_id text;
begin
  v_admin := public.require_admin(p_token);
  v_full_name := btrim(coalesce(p_full_name, ''));
  v_username := btrim(coalesce(p_username, ''));
  v_error := public.password_validation_error(p_password);

  if p_status is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if v_full_name = '' or v_username = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if v_error is not null then
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  if lower(v_username) = 'admin' or exists (
    select 1
    from public.app_users
    where role in ('admin', 'evaluator')
      and lower(username) = lower(v_username)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
  end if;

  insert into public.app_users (
    role,
    username,
    full_name,
    status,
    password_hash
  )
  values (
    'evaluator',
    v_username,
    v_full_name,
    p_status,
    extensions.crypt(p_password, extensions.gen_salt('bf', 12))
  )
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'data', public.evaluator_json(v_id)
  );
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
end;
$$;

create or replace function public.rpc_update_evaluator(
  p_token text,
  p_id text,
  p_full_name text,
  p_username text,
  p_status public.account_status default 'active'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_full_name text;
  v_username text;
begin
  v_admin := public.require_admin(p_token);
  v_full_name := btrim(coalesce(p_full_name, ''));
  v_username := btrim(coalesce(p_username, ''));

  if not exists (
    select 1 from public.app_users where id = p_id and role = 'evaluator'
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if p_status is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if v_full_name = '' or v_username = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if lower(v_username) = 'admin' or exists (
    select 1
    from public.app_users
    where role in ('admin', 'evaluator')
      and id <> p_id
      and lower(username) = lower(v_username)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
  end if;

  update public.app_users
  set
    full_name = v_full_name,
    username = v_username,
    status = p_status
  where id = p_id;

  if p_status = 'inactive' then
    delete from public.app_sessions where user_id = p_id;
  end if;

  return jsonb_build_object('ok', true);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateUsername');
end;
$$;

create or replace function public.rpc_set_evaluator_status(
  p_token text,
  p_id text,
  p_status public.account_status
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if p_status is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if not exists (
    select 1 from public.app_users where id = p_id and role = 'evaluator'
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  update public.app_users set status = p_status where id = p_id;

  if p_status = 'inactive' then
    delete from public.app_sessions where user_id = p_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_delete_evaluator(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.app_users where id = p_id and role = 'evaluator'
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1 from public.evaluations where evaluator_id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'hasEvaluations');
  end if;

  delete from public.app_users where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_reset_evaluator_password(
  p_token text,
  p_id text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_error text;
begin
  v_admin := public.require_admin(p_token);
  v_error := public.password_validation_error(p_password);

  if v_error is not null then
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  if not exists (
    select 1 from public.app_users where id = p_id and role = 'evaluator'
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  update public.app_users
  set password_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 12))
  where id = p_id;

  delete from public.app_sessions where user_id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_set_assignment(
  p_token text,
  p_evaluator_id text,
  p_mode public.assignment_mode,
  p_level_ids text[] default '{}',
  p_student_ids text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if p_mode is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if not exists (
    select 1 from public.app_users
    where id = p_evaluator_id and role = 'evaluator'
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_level_ids, '{}'::text[])) l
    where not exists (
      select 1 from public.levels where id = l
    )
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_student_ids, '{}'::text[])) s
    where not exists (
      select 1
      from public.app_users
      where id = s and role = 'student'
    )
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  delete from public.assignment_levels where evaluator_id = p_evaluator_id;
  delete from public.assignment_students where evaluator_id = p_evaluator_id;

  insert into public.evaluator_assignments (evaluator_id, mode)
  values (p_evaluator_id, p_mode)
  on conflict (evaluator_id)
  do update set mode = excluded.mode, updated_at = now();

  if p_mode = 'assigned' then
    insert into public.assignment_levels (evaluator_id, level_id)
    select p_evaluator_id, l
    from unnest(coalesce(p_level_ids, '{}'::text[])) l
    on conflict do nothing;

    insert into public.assignment_students (evaluator_id, student_id)
    select p_evaluator_id, s
    from unnest(coalesce(p_student_ids, '{}'::text[])) s
    on conflict do nothing;
  end if;

  return jsonb_build_object(
    'ok', true,
    'data', public.assignment_json(p_evaluator_id)
  );
end;
$$;

create or replace function public.rpc_add_field(
  p_token text,
  p_name text,
  p_default_max_score integer,
  p_description text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_name text;
  v_id text;
begin
  v_admin := public.require_admin(p_token);
  v_name := btrim(coalesce(p_name, ''));

  if v_name = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if p_default_max_score is null or p_default_max_score <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalidMaxScore');
  end if;

  if exists (
    select 1 from public.evaluation_fields where lower(name) = lower(v_name)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateFieldName');
  end if;

  insert into public.evaluation_fields (
    name,
    default_max_score,
    description
  )
  values (
    v_name,
    p_default_max_score,
    nullif(btrim(coalesce(p_description, '')), '')
  )
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'data', public.field_json(v_id)
  );
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateFieldName');
end;
$$;

create or replace function public.rpc_update_field(
  p_token text,
  p_id text,
  p_name text,
  p_default_max_score integer,
  p_description text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_name text;
begin
  v_admin := public.require_admin(p_token);
  v_name := btrim(coalesce(p_name, ''));

  if not exists (
    select 1 from public.evaluation_fields where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_name = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if p_default_max_score is null or p_default_max_score <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalidMaxScore');
  end if;

  if exists (
    select 1
    from public.evaluation_fields
    where id <> p_id and lower(name) = lower(v_name)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicateFieldName');
  end if;

  update public.evaluation_fields
  set
    name = v_name,
    default_max_score = p_default_max_score,
    description = nullif(btrim(coalesce(p_description, '')), '')
  where id = p_id;

  return jsonb_build_object('ok', true);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicateFieldName');
end;
$$;

create or replace function public.rpc_delete_field(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.evaluation_fields where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1 from public.task_fields where field_id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'fieldInUse');
  end if;

  delete from public.evaluation_fields where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_add_task(
  p_token text,
  p_name text,
  p_description text,
  p_type public.task_type,
  p_level_ids text[],
  p_period_id text,
  p_status public.account_status,
  p_fields jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_error text;
  v_id text;
  v_sort_order integer;
begin
  v_admin := public.require_admin(p_token);
  v_error := public.validate_task_payload(
    p_name,
    p_type,
    p_level_ids,
    p_period_id,
    p_status,
    p_fields
  );

  if v_error is not null then
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  select coalesce(max(sort_order), 0) + 1
  into v_sort_order
  from public.tasks
  where period_id = p_period_id;

  insert into public.tasks (
    name,
    description,
    type,
    period_id,
    status,
    sort_order
  )
  values (
    btrim(p_name),
    nullif(btrim(coalesce(p_description, '')), ''),
    p_type,
    p_period_id,
    p_status,
    v_sort_order
  )
  returning id into v_id;

  if p_type = 'level' then
    insert into public.task_levels (task_id, level_id)
    select v_id, l
    from unnest(coalesce(p_level_ids, '{}'::text[])) l
    on conflict do nothing;
  end if;

  insert into public.task_fields (task_id, field_id, max_score, sort_order)
  select
    v_id,
    e.value->>'fieldId',
    (e.value->>'maxScore')::integer,
    e.ordinality::integer
  from jsonb_array_elements(p_fields) with ordinality as e(value, ordinality);

  return jsonb_build_object(
    'ok', true,
    'data', public.task_json(v_id)
  );
end;
$$;

create or replace function public.rpc_update_task(
  p_token text,
  p_id text,
  p_name text,
  p_description text,
  p_type public.task_type,
  p_level_ids text[],
  p_period_id text,
  p_status public.account_status,
  p_fields jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_task public.tasks;
  v_period_status public.period_status;
  v_has_scores boolean;
  v_error text;
  v_count integer;
  v_sort_order integer;
begin
  v_admin := public.require_admin(p_token);

  select *
  into v_task
  from public.tasks
  where id = p_id;

  if v_task.id is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  v_error := public.validate_task_payload(
    p_name,
    p_type,
    p_level_ids,
    p_period_id,
    p_status,
    p_fields
  );

  if v_error is not null then
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  select status
  into v_period_status
  from public.periods
  where id = v_task.period_id;

  select exists (
    select 1 from public.evaluation_scores where task_id = p_id
  )
  into v_has_scores;

  if v_task.period_id <> p_period_id and v_has_scores then
    return jsonb_build_object('ok', false, 'error', 'taskPeriodLocked');
  end if;

  if v_period_status = 'closed' and v_has_scores then
    return jsonb_build_object('ok', false, 'error', 'taskLocked');
  end if;

  if v_has_scores then
    if exists (
      select tf.field_id
      from public.task_fields tf
      where tf.task_id = p_id
      except
      select x."fieldId"
      from jsonb_to_recordset(p_fields)
        as x("fieldId" text, "maxScore" integer)
    ) or exists (
      select x."fieldId"
      from jsonb_to_recordset(p_fields)
        as x("fieldId" text, "maxScore" integer)
      except
      select tf.field_id
      from public.task_fields tf
      where tf.task_id = p_id
    ) then
      return jsonb_build_object('ok', false, 'error', 'taskInUse');
    end if;

    select count(*)
    into v_count
    from public.evaluation_scores es
    join jsonb_to_recordset(p_fields)
      as x("fieldId" text, "maxScore" integer)
      on x."fieldId" = es.field_id
    where es.task_id = p_id
      and es.value is not null
      and es.value > x."maxScore";

    if v_count > 0 then
      return jsonb_build_object('ok', false, 'error', 'invalidMaxScore');
    end if;

    if p_type = 'level' then
      if exists (
        select tl.level_id
        from public.task_levels tl
        where tl.task_id = p_id
        except
        select l from unnest(coalesce(p_level_ids, '{}'::text[])) l
      ) or exists (
        select l from unnest(coalesce(p_level_ids, '{}'::text[])) l
        except
        select tl.level_id
        from public.task_levels tl
        where tl.task_id = p_id
      ) then
        return jsonb_build_object('ok', false, 'error', 'taskInUse');
      end if;
    elsif exists (
      select 1 from public.task_levels where task_id = p_id
    ) then
      return jsonb_build_object('ok', false, 'error', 'taskInUse');
    end if;

    update public.task_fields tf
    set max_score = x."maxScore", sort_order = x."sortOrder"
    from (
      select
        e.value->>'fieldId' as "fieldId",
        (e.value->>'maxScore')::integer as "maxScore",
        e.ordinality::integer as "sortOrder"
      from jsonb_array_elements(p_fields) with ordinality as e(value, ordinality)
    ) x
    where tf.task_id = p_id
      and tf.field_id = x."fieldId";
  else
    delete from public.task_levels where task_id = p_id;
    delete from public.task_fields where task_id = p_id;

    if p_type = 'level' then
      insert into public.task_levels (task_id, level_id)
      select p_id, l
      from unnest(coalesce(p_level_ids, '{}'::text[])) l
      on conflict do nothing;
    end if;

    insert into public.task_fields (task_id, field_id, max_score, sort_order)
    select p_id, x."fieldId", x."maxScore", x."sortOrder"
    from jsonb_to_recordset(
      (
        select jsonb_agg(
          e.value || jsonb_build_object('sortOrder', e.ordinality)
          order by e.ordinality
        )
        from jsonb_array_elements(p_fields) with ordinality as e(value, ordinality)
      )
    ) as x("fieldId" text, "maxScore" integer, "sortOrder" integer);
  end if;

  v_sort_order := v_task.sort_order;

  if v_task.period_id <> p_period_id then
    select coalesce(max(sort_order), 0) + 1
    into v_sort_order
    from public.tasks
    where period_id = p_period_id;
  end if;

  update public.tasks
  set
    name = btrim(p_name),
    description = nullif(btrim(coalesce(p_description, '')), ''),
    type = p_type,
    period_id = p_period_id,
    status = p_status,
    sort_order = v_sort_order
  where id = p_id;

  return jsonb_build_object(
    'ok', true,
    'data', public.task_json(p_id)
  );
end;
$$;

create or replace function public.rpc_delete_task(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.tasks where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1 from public.evaluation_scores where task_id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'taskInUse');
  end if;

  delete from public.tasks where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_set_task_status(
  p_token text,
  p_id text,
  p_status public.account_status
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_task public.tasks;
  v_period_status public.period_status;
  v_has_scores boolean;
  v_total integer;
begin
  v_admin := public.require_admin(p_token);

  if p_status is null then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  select *
  into v_task
  from public.tasks
  where id = p_id;

  if v_task.id is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  select status
  into v_period_status
  from public.periods
  where id = v_task.period_id;

  select exists (
    select 1 from public.evaluation_scores where task_id = p_id
  )
  into v_has_scores;

  if v_period_status = 'closed' and v_has_scores then
    return jsonb_build_object('ok', false, 'error', 'taskLocked');
  end if;

  if p_status = 'active' then
    select coalesce(sum(max_score), 0)
    into v_total
    from public.task_fields
    where task_id = p_id;

    if v_total <> 10 then
      return jsonb_build_object('ok', false, 'error', 'fieldsMustTotalTen');
    end if;
  end if;

  update public.tasks set status = p_status where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_add_period(
  p_token text,
  p_name text,
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_name text;
  v_id text;
begin
  v_admin := public.require_admin(p_token);
  v_name := btrim(coalesce(p_name, ''));

  if v_name = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if p_start_date is not null
    and p_end_date is not null
    and p_start_date > p_end_date
  then
    return jsonb_build_object('ok', false, 'error', 'invalidDateRange');
  end if;

  insert into public.periods (name, start_date, end_date)
  values (v_name, p_start_date, p_end_date)
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'data', public.period_json(v_id)
  );
end;
$$;

create or replace function public.rpc_update_period(
  p_token text,
  p_id text,
  p_name text,
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_name text;
begin
  v_admin := public.require_admin(p_token);
  v_name := btrim(coalesce(p_name, ''));

  if not exists (
    select 1 from public.periods where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_name = '' then
    return jsonb_build_object('ok', false, 'error', 'required');
  end if;

  if p_start_date is not null
    and p_end_date is not null
    and p_start_date > p_end_date
  then
    return jsonb_build_object('ok', false, 'error', 'invalidDateRange');
  end if;

  update public.periods
  set
    name = v_name,
    start_date = p_start_date,
    end_date = p_end_date
  where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_delete_period(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.periods where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if exists (
    select 1 from public.tasks where period_id = p_id
  ) or exists (
    select 1 from public.evaluations where period_id = p_id
  ) or exists (
    select 1 from public.publications where period_id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'periodInUse');
  end if;

  delete from public.periods where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_activate_period(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.periods where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  update public.periods
  set status = 'closed'
  where status = 'active' and id <> p_id;

  update public.periods
  set status = 'active'
  where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_close_period(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.periods where id = p_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  update public.periods set status = 'closed' where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_duplicate_period(
  p_token text,
  p_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_source public.periods;
  v_new_period_id text;
  v_new_task_id text;
  v_task public.tasks;
begin
  v_admin := public.require_admin(p_token);

  select *
  into v_source
  from public.periods
  where id = p_id;

  if v_source.id is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  insert into public.periods (name, status, published)
  values (v_source.name || ' (Copy)', 'closed', false)
  returning id into v_new_period_id;

  for v_task in
    select *
    from public.tasks
    where period_id = p_id
    order by created_at
  loop
    v_new_task_id := gen_random_uuid()::text;

    insert into public.tasks (
      id,
      name,
      description,
      type,
      period_id,
      status,
      sort_order
    )
    values (
      v_new_task_id,
      v_task.name,
      v_task.description,
      v_task.type,
      v_new_period_id,
      v_task.status,
      v_task.sort_order
    );

    insert into public.task_levels (task_id, level_id)
    select v_new_task_id, level_id
    from public.task_levels
    where task_id = v_task.id;

    insert into public.task_fields (task_id, field_id, max_score, sort_order)
    select v_new_task_id, field_id, max_score, sort_order
    from public.task_fields
    where task_id = v_task.id;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'data', public.period_json(v_new_period_id)
  );
end;
$$;

create or replace function public.rpc_publish_level(
  p_token text,
  p_period_id text,
  p_level_id text,
  p_sources jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_student record;
  v_eval_id text;
  v_eval_level_id text;
  v_snapshot jsonb;
  v_entries jsonb := '[]'::jsonb;
  v_pub_id text;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.periods where id = p_period_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if not exists (
    select 1 from public.levels where id = p_level_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if not exists (
    select 1
    from public.app_users
    where role = 'student'
      and level_id = p_level_id
      and status = 'active'
  ) then
    return jsonb_build_object('ok', false, 'error', 'noStudents');
  end if;

  for v_student in
    select id, level_id
    from public.app_users
    where role = 'student'
      and level_id = p_level_id
      and status = 'active'
    order by full_name
  loop
    v_eval_id := public.pick_best_evaluation(
      v_student.id,
      p_period_id,
      p_sources->>v_student.id
    );

    select level_id
    into v_eval_level_id
    from public.evaluations
    where id = v_eval_id;

    v_snapshot := public.compute_evaluation_snapshot(
      v_eval_id,
      coalesce(v_eval_level_id, v_student.level_id),
      p_period_id
    );

    v_entries := v_entries || jsonb_build_array(jsonb_build_object(
      'studentId', v_student.id,
      'levelId', p_level_id,
      'overallScore', (v_snapshot->>'score')::integer,
      'maxScore', (v_snapshot->>'maxScore')::integer,
      'completed', (v_snapshot->>'completed')::boolean,
      'tasks', v_snapshot->'tasks'
    ));
  end loop;

  delete from public.publications
  where period_id = p_period_id and level_id = p_level_id;

  insert into public.publications (period_id, level_id, published_by)
  values (p_period_id, p_level_id, v_admin.id)
  returning id into v_pub_id;

  insert into public.publication_entries (
    publication_id,
    student_id,
    level_id,
    overall_score,
    max_score,
    completed
  )
  select
    v_pub_id,
    x."studentId",
    x."levelId",
    x."overallScore",
    x."maxScore",
    x."completed"
  from jsonb_to_recordset(v_entries)
    as x(
      "studentId" text,
      "levelId" text,
      "overallScore" integer,
      "maxScore" integer,
      "completed" boolean
    );

  insert into public.publication_task_results (
    publication_id,
    student_id,
    task_id,
    name,
    score,
    max_score,
    completed,
    task_order
  )
  select
    v_pub_id,
    e.value->>'studentId',
    t.value->>'taskId',
    t.value->>'name',
    (t.value->>'score')::integer,
    (t.value->>'maxScore')::integer,
    (t.value->>'completed')::boolean,
    t.ordinality::integer
  from jsonb_array_elements(v_entries) e
  cross join lateral jsonb_array_elements(e.value->'tasks') with ordinality as t(value, ordinality);

  update public.periods
  set published = true
  where id = p_period_id;

  return jsonb_build_object(
    'ok', true,
    'data', public.publication_json(v_pub_id)
  );
end;
$$;

create or replace function public.rpc_unpublish_level(
  p_token text,
  p_period_id text,
  p_level_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_count integer;
begin
  v_admin := public.require_admin(p_token);

  if not exists (
    select 1 from public.periods where id = p_period_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  delete from public.publications
  where period_id = p_period_id and level_id = p_level_id;

  get diagnostics v_count = row_count;

  if v_count = 0 then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  update public.periods p
  set published = exists (
    select 1 from public.publications where period_id = p.id
  )
  where p.id = p_period_id;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.validate_task_payload(text, public.task_type, text[], text, public.account_status, jsonb) from public, anon, authenticated;

grant execute on function public.rpc_add_level(text, text) to anon, authenticated;
grant execute on function public.rpc_update_level(text, text, text) to anon, authenticated;
grant execute on function public.rpc_delete_level(text, text) to anon, authenticated;
grant execute on function public.rpc_add_student(text, text, text, text, text, public.account_status) to anon, authenticated;
grant execute on function public.rpc_update_student(text, text, text, text, text, text, public.account_status) to anon, authenticated;
grant execute on function public.rpc_set_student_status(text, text, public.account_status) to anon, authenticated;
grant execute on function public.rpc_add_evaluator(text, text, text, text, public.account_status) to anon, authenticated;
grant execute on function public.rpc_update_evaluator(text, text, text, text, public.account_status) to anon, authenticated;
grant execute on function public.rpc_set_evaluator_status(text, text, public.account_status) to anon, authenticated;
grant execute on function public.rpc_delete_evaluator(text, text) to anon, authenticated;
grant execute on function public.rpc_reset_evaluator_password(text, text, text) to anon, authenticated;
grant execute on function public.rpc_set_assignment(text, text, public.assignment_mode, text[], text[]) to anon, authenticated;
grant execute on function public.rpc_add_field(text, text, integer, text) to anon, authenticated;
grant execute on function public.rpc_update_field(text, text, text, integer, text) to anon, authenticated;
grant execute on function public.rpc_delete_field(text, text) to anon, authenticated;
grant execute on function public.rpc_add_task(text, text, text, public.task_type, text[], text, public.account_status, jsonb) to anon, authenticated;
grant execute on function public.rpc_update_task(text, text, text, text, public.task_type, text[], text, public.account_status, jsonb) to anon, authenticated;
grant execute on function public.rpc_delete_task(text, text) to anon, authenticated;
grant execute on function public.rpc_set_task_status(text, text, public.account_status) to anon, authenticated;
grant execute on function public.rpc_add_period(text, text, date, date) to anon, authenticated;
grant execute on function public.rpc_update_period(text, text, text, date, date) to anon, authenticated;
grant execute on function public.rpc_delete_period(text, text) to anon, authenticated;
grant execute on function public.rpc_activate_period(text, text) to anon, authenticated;
grant execute on function public.rpc_close_period(text, text) to anon, authenticated;
grant execute on function public.rpc_duplicate_period(text, text) to anon, authenticated;
grant execute on function public.rpc_publish_level(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.rpc_unpublish_level(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
