begin;

create table public.app_setup_tokens (
  id text primary key default gen_random_uuid()::text,
  purpose text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.app_setup_tokens enable row level security;
revoke all on public.app_setup_tokens from public, anon, authenticated;

create or replace function public.user_json(p_user public.app_users)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'id', p_user.id,
    'role', p_user.role,
    'username', p_user.username,
    'fullName', p_user.full_name,
    'studentId', p_user.student_code,
    'levelId', p_user.level_id
  );
$$;

create or replace function public.password_validation_error(p_password text)
returns text
language sql
immutable
as $$
  select case
    when p_password is null or btrim(p_password) = '' then 'required'
    when char_length(p_password) < 6 then 'passwordTooShort'
    else null
  end;
$$;

create or replace function public.find_session_user(p_token text)
returns public.app_users
language plpgsql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_user public.app_users;
begin
  if p_token is null or btrim(p_token) = '' then
    return null;
  end if;

  select u.*
  into v_user
  from public.app_sessions s
  join public.app_users u on u.id = s.user_id
  where s.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and s.expires_at > now()
    and (u.status = 'active' or s.impersonator_id is not null);

  if not found then
    return null;
  end if;

  return v_user;
end;
$$;

create or replace function public.require_session_user(
  p_token text,
  p_roles public.user_role[] default null
)
returns public.app_users
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_user public.app_users;
begin
  v_user := public.find_session_user(p_token);

  if v_user.id is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if p_roles is not null and not (v_user.role = any(p_roles)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.app_sessions
  set last_seen_at = now()
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');

  return v_user;
end;
$$;

create or replace function public.require_admin(p_token text)
returns public.app_users
language sql
security definer
set search_path = public, extensions, pg_catalog
as $$
  select public.require_session_user(
    p_token,
    array['admin']::public.user_role[]
  );
$$;

create or replace function public.require_staff(p_token text)
returns public.app_users
language sql
security definer
set search_path = public, extensions, pg_catalog
as $$
  select public.require_session_user(
    p_token,
    array['admin', 'evaluator']::public.user_role[]
  );
$$;

create or replace function public.issue_admin_setup_token(p_hours integer default 1)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_token text;
begin
  if exists (
    select 1 from public.app_users
    where role = 'admin' and password_hash is not null
  ) then
    raise exception 'adminAlreadyInitialized' using errcode = '23514';
  end if;

  delete from public.app_setup_tokens
  where purpose = 'admin-bootstrap' and used_at is null;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  insert into public.app_setup_tokens (purpose, token_hash, expires_at)
  values (
    'admin-bootstrap',
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    now() + make_interval(hours => greatest(coalesce(p_hours, 1), 1))
  );

  return v_token;
end;
$$;

create or replace function public.rpc_setup_status()
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_catalog
as $$
  select jsonb_build_object(
    'ok', true,
    'adminInitialized', exists (
      select 1 from public.app_users
      where role = 'admin' and password_hash is not null
    )
  );
$$;

create or replace function public.rpc_bootstrap_admin(
  p_setup_token text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_error text;
  v_admin public.app_users;
  v_setup_id text;
begin
  v_error := public.password_validation_error(p_password);
  if v_error is not null then
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  select *
  into v_admin
  from public.app_users
  where role = 'admin'
  order by created_at
  limit 1
  for update;

  if v_admin.id is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_admin.password_hash is not null then
    return jsonb_build_object('ok', false, 'error', 'alreadyInitialized');
  end if;

  update public.app_setup_tokens
  set used_at = now()
  where purpose = 'admin-bootstrap'
    and used_at is null
    and expires_at > now()
    and token_hash = encode(extensions.digest(p_setup_token, 'sha256'), 'hex')
  returning id into v_setup_id;

  if v_setup_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalidSetupToken');
  end if;

  update public.app_users
  set password_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 12))
  where id = v_admin.id;

  delete from public.app_sessions where user_id = v_admin.id;

  delete from public.app_setup_tokens
  where purpose = 'admin-bootstrap' and used_at is null;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_login_staff(
  p_username text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_username text;
  v_user public.app_users;
  v_token text;
begin
  v_username := lower(btrim(coalesce(p_username, '')));

  if v_username = '' or p_password is null then
    insert into public.login_attempts (identifier, success)
    values (v_username, false);
    return jsonb_build_object('ok', false, 'error', 'invalidCredentials');
  end if;

  select *
  into v_user
  from public.app_users
  where role in ('admin', 'evaluator')
    and lower(username) = v_username;

  if v_user.id is null
    or v_user.password_hash is null
    or extensions.crypt(p_password, v_user.password_hash) <> v_user.password_hash
  then
    insert into public.login_attempts (identifier, success)
    values (v_username, false);
    return jsonb_build_object('ok', false, 'error', 'invalidCredentials');
  end if;

  if v_user.status <> 'active' then
    insert into public.login_attempts (identifier, success)
    values (v_username, false);
    return jsonb_build_object('ok', false, 'error', 'inactiveAccount');
  end if;

  delete from public.app_sessions where expires_at <= now();

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.app_sessions (token_hash, user_id, expires_at)
  values (
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    v_user.id,
    now() + interval '12 hours'
  );

  insert into public.login_attempts (identifier, success)
  values (v_username, true);

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'user', public.user_json(v_user)
  );
end;
$$;

create or replace function public.rpc_login_student(p_identifier text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_identifier text;
  v_user public.app_users;
  v_token text;
begin
  v_identifier := lower(btrim(coalesce(p_identifier, '')));

  if v_identifier = '' then
    insert into public.login_attempts (identifier, success)
    values (v_identifier, false);
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  select *
  into v_user
  from public.app_users
  where role = 'student'
    and (
      lower(username) = v_identifier
      or lower(student_code) = v_identifier
    );

  if v_user.id is null then
    insert into public.login_attempts (identifier, success)
    values (v_identifier, false);
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  if v_user.status <> 'active' then
    insert into public.login_attempts (identifier, success)
    values (v_identifier, false);
    return jsonb_build_object('ok', false, 'error', 'inactiveAccount');
  end if;

  delete from public.app_sessions where expires_at <= now();

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.app_sessions (token_hash, user_id, expires_at)
  values (
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    v_user.id,
    now() + interval '12 hours'
  );

  insert into public.login_attempts (identifier, success)
  values (v_identifier, true);

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'user', public.user_json(v_user)
  );
end;
$$;

create or replace function public.rpc_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
begin
  delete from public.app_sessions
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_me(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_user public.app_users;
begin
  v_user := public.find_session_user(p_token);

  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  update public.app_sessions
  set last_seen_at = now()
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');

  return jsonb_build_object('ok', true, 'user', public.user_json(v_user));
end;
$$;

create or replace function public.rpc_change_password(
  p_token text,
  p_current_password text,
  p_new_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_user public.app_users;
  v_error text;
begin
  v_user := public.require_staff(p_token);
  v_error := public.password_validation_error(p_new_password);

  if v_error is not null then
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  if v_user.password_hash is null
    or p_current_password is null
    or extensions.crypt(p_current_password, v_user.password_hash) <> v_user.password_hash
  then
    return jsonb_build_object('ok', false, 'error', 'invalidCredentials');
  end if;

  update public.app_users
  set password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 12))
  where id = v_user.id;

  delete from public.app_sessions
  where (user_id = v_user.id or impersonator_id = v_user.id)
    and token_hash <> encode(extensions.digest(p_token, 'sha256'), 'hex');

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_impersonate_student(
  p_token text,
  p_student_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  v_admin public.app_users;
  v_student public.app_users;
  v_token text;
begin
  v_admin := public.require_admin(p_token);

  select *
  into v_student
  from public.app_users
  where id = p_student_id and role = 'student';

  if v_student.id is null then
    return jsonb_build_object('ok', false, 'error', 'notFound');
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.app_sessions (
    token_hash,
    user_id,
    impersonator_id,
    expires_at
  )
  values (
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    v_student.id,
    v_admin.id,
    now() + interval '12 hours'
  );

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'user', public.user_json(v_student)
  );
end;
$$;

create or replace function public.rpc_end_impersonation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
begin
  delete from public.app_sessions
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and impersonator_id is not null;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.user_json(public.app_users) from public, anon, authenticated;
revoke all on function public.password_validation_error(text) from public, anon, authenticated;
revoke all on function public.find_session_user(text) from public, anon, authenticated;
revoke all on function public.require_session_user(text, public.user_role[]) from public, anon, authenticated;
revoke all on function public.require_admin(text) from public, anon, authenticated;
revoke all on function public.require_staff(text) from public, anon, authenticated;
revoke all on function public.issue_admin_setup_token(integer) from public, anon, authenticated;

grant execute on function public.issue_admin_setup_token(integer) to service_role;

grant execute on function public.rpc_setup_status() to anon, authenticated;
grant execute on function public.rpc_bootstrap_admin(text, text) to anon, authenticated;
grant execute on function public.rpc_login_staff(text, text) to anon, authenticated;
grant execute on function public.rpc_login_student(text) to anon, authenticated;
grant execute on function public.rpc_logout(text) to anon, authenticated;
grant execute on function public.rpc_me(text) to anon, authenticated;
grant execute on function public.rpc_change_password(text, text, text) to anon, authenticated;
grant execute on function public.rpc_impersonate_student(text, text) to anon, authenticated;
grant execute on function public.rpc_end_impersonation(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
