begin;

create type public.user_role as enum ('admin', 'evaluator', 'student');
create type public.account_status as enum ('active', 'inactive');
create type public.assignment_mode as enum ('all', 'assigned');
create type public.task_type as enum ('common', 'level');
create type public.period_status as enum ('active', 'closed');

create table public.levels (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint levels_name_not_blank check (name = btrim(name) and name <> '')
);

create unique index levels_name_lower_key on public.levels (lower(name));

create table public.app_users (
  id text primary key default gen_random_uuid()::text,
  role public.user_role not null,
  username text not null,
  full_name text not null,
  status public.account_status not null default 'active',
  password_hash text,
  student_code text,
  level_id text references public.levels(id) on update cascade on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_users_username_not_blank check (
    username = btrim(username) and username <> ''
  ),
  constraint app_users_full_name_not_blank check (
    full_name = btrim(full_name) and full_name <> ''
  ),
  constraint app_users_student_code_not_blank check (
    student_code is null
    or (student_code = btrim(student_code) and student_code <> '')
  ),
  constraint app_users_reserved_admin check (
    role = 'admin' or lower(username) <> 'admin'
  ),
  constraint app_users_role_fields check (
    (
      role = 'student'
      and student_code is not null
      and level_id is not null
      and password_hash is null
    )
    or
    (
      role in ('admin', 'evaluator')
      and student_code is null
      and level_id is null
    )
  )
);

create unique index app_users_staff_username_key
  on public.app_users (lower(username))
  where role in ('admin', 'evaluator');

create unique index app_users_student_username_key
  on public.app_users (lower(username))
  where role = 'student';

create unique index app_users_student_code_key
  on public.app_users (lower(student_code))
  where role = 'student';

create index app_users_level_id_idx on public.app_users (level_id);

create table public.evaluator_assignments (
  evaluator_id text primary key
    references public.app_users(id) on update cascade on delete cascade,
  mode public.assignment_mode not null default 'assigned',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assignment_levels (
  evaluator_id text not null
    references public.evaluator_assignments(evaluator_id)
    on update cascade on delete cascade,
  level_id text not null
    references public.levels(id) on update cascade on delete cascade,
  primary key (evaluator_id, level_id)
);

create table public.assignment_students (
  evaluator_id text not null
    references public.evaluator_assignments(evaluator_id)
    on update cascade on delete cascade,
  student_id text not null
    references public.app_users(id) on update cascade on delete cascade,
  primary key (evaluator_id, student_id)
);

create table public.evaluation_fields (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  default_max_score integer not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evaluation_fields_name_not_blank check (
    name = btrim(name) and name <> ''
  ),
  constraint evaluation_fields_max_score_positive check (default_max_score > 0)
);

create unique index evaluation_fields_name_lower_key
  on public.evaluation_fields (lower(name));

create table public.periods (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  start_date date,
  end_date date,
  status public.period_status not null default 'closed',
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint periods_name_not_blank check (name = btrim(name) and name <> ''),
  constraint periods_date_order check (
    start_date is null or end_date is null or start_date <= end_date
  )
);

create unique index periods_one_active_key
  on public.periods (status)
  where status = 'active';

create table public.tasks (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  description text,
  type public.task_type not null,
  period_id text not null
    references public.periods(id) on update cascade on delete restrict,
  status public.account_status not null default 'inactive',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_name_not_blank check (name = btrim(name) and name <> '')
);

create index tasks_period_id_idx on public.tasks (period_id);
create index tasks_status_idx on public.tasks (status);

create table public.task_levels (
  task_id text not null
    references public.tasks(id) on update cascade on delete cascade,
  level_id text not null
    references public.levels(id) on update cascade on delete restrict,
  primary key (task_id, level_id)
);

create table public.task_fields (
  task_id text not null
    references public.tasks(id) on update cascade on delete cascade,
  field_id text not null
    references public.evaluation_fields(id) on update cascade on delete restrict,
  max_score integer not null,
  sort_order integer not null default 0,
  primary key (task_id, field_id),
  constraint task_fields_max_score_positive check (max_score > 0)
);

create table public.evaluations (
  id text primary key default gen_random_uuid()::text,
  evaluator_id text not null
    references public.app_users(id) on update cascade on delete restrict,
  student_id text not null
    references public.app_users(id) on update cascade on delete restrict,
  period_id text not null
    references public.periods(id) on update cascade on delete restrict,
  level_id text not null
    references public.levels(id) on update cascade on delete restrict,
  submitted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evaluations_unique_owner unique (evaluator_id, student_id, period_id)
);

create index evaluations_student_period_idx
  on public.evaluations (student_id, period_id);
create index evaluations_evaluator_period_idx
  on public.evaluations (evaluator_id, period_id);

create table public.evaluation_scores (
  evaluation_id text not null
    references public.evaluations(id) on update cascade on delete cascade,
  task_id text not null,
  field_id text not null,
  value integer,
  primary key (evaluation_id, task_id, field_id),
  foreign key (task_id, field_id)
    references public.task_fields(task_id, field_id)
    on update cascade on delete restrict,
  constraint evaluation_scores_value_non_negative check (
    value is null or value >= 0
  )
);

create table public.publications (
  id text primary key default gen_random_uuid()::text,
  period_id text not null
    references public.periods(id) on update cascade on delete restrict,
  level_id text not null
    references public.levels(id) on update cascade on delete restrict,
  published_at timestamptz not null default now(),
  published_by text not null
    references public.app_users(id) on update cascade on delete restrict,
  constraint publications_unique_period_level unique (period_id, level_id)
);

create index publications_period_idx on public.publications (period_id);

create table public.publication_entries (
  publication_id text not null
    references public.publications(id) on update cascade on delete cascade,
  student_id text not null
    references public.app_users(id) on update cascade on delete restrict,
  level_id text not null
    references public.levels(id) on update cascade on delete restrict,
  overall_score integer not null default 0,
  max_score integer not null default 0,
  completed boolean not null default false,
  primary key (publication_id, student_id),
  constraint publication_entries_scores_non_negative check (
    overall_score >= 0 and max_score >= 0 and overall_score <= max_score
  )
);

create table public.publication_task_results (
  publication_id text not null,
  student_id text not null,
  task_id text not null,
  name text not null,
  score integer not null default 0,
  max_score integer not null default 0,
  completed boolean not null default false,
  task_order integer not null default 0,
  primary key (publication_id, student_id, task_id),
  foreign key (publication_id, student_id)
    references public.publication_entries(publication_id, student_id)
    on update cascade on delete cascade,
  constraint publication_task_results_scores_non_negative check (
    score >= 0 and max_score >= 0 and score <= max_score
  )
);

create table public.user_preferences (
  user_id text primary key
    references public.app_users(id) on update cascade on delete cascade,
  theme text not null default 'light',
  language text not null default 'en',
  updated_at timestamptz not null default now(),
  constraint user_preferences_theme_check check (theme in ('light', 'dark')),
  constraint user_preferences_language_check check (language in ('en', 'ar'))
);

create table public.app_sessions (
  id text primary key default gen_random_uuid()::text,
  token_hash text not null unique,
  user_id text not null
    references public.app_users(id) on update cascade on delete cascade,
  impersonator_id text
    references public.app_users(id) on update cascade on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create index app_sessions_user_id_idx on public.app_sessions (user_id);
create index app_sessions_expires_at_idx on public.app_sessions (expires_at);

create table public.login_attempts (
  id bigserial primary key,
  identifier text not null,
  ip_address text,
  success boolean not null default false,
  attempted_at timestamptz not null default now()
);

create index login_attempts_identifier_time_idx
  on public.login_attempts (lower(identifier), attempted_at desc);

create table public.audit_log (
  id bigserial primary key,
  actor_id text
    references public.app_users(id) on update cascade on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_created_at_idx on public.audit_log (created_at desc);

commit;
