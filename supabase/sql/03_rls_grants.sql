begin;

alter table public.levels enable row level security;
alter table public.app_users enable row level security;
alter table public.evaluator_assignments enable row level security;
alter table public.assignment_levels enable row level security;
alter table public.assignment_students enable row level security;
alter table public.evaluation_fields enable row level security;
alter table public.periods enable row level security;
alter table public.tasks enable row level security;
alter table public.task_levels enable row level security;
alter table public.task_fields enable row level security;
alter table public.evaluations enable row level security;
alter table public.evaluation_scores enable row level security;
alter table public.publications enable row level security;
alter table public.publication_entries enable row level security;
alter table public.publication_task_results enable row level security;
alter table public.user_preferences enable row level security;
alter table public.app_sessions enable row level security;
alter table public.login_attempts enable row level security;
alter table public.audit_log enable row level security;

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

alter default privileges in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges in schema public
  revoke execute on functions from public, anon, authenticated;

grant execute on function public.set_updated_at() to service_role;
grant execute on function public.validate_evaluator_assignment_row() to service_role;
grant execute on function public.validate_assignment_child() to service_role;
grant execute on function public.prepare_evaluation() to service_role;
grant execute on function public.validate_evaluation_identity() to service_role;
grant execute on function public.validate_evaluation_submit() to service_role;
grant execute on function public.validate_evaluation_score() to service_role;
grant execute on function public.validate_task_row() to service_role;

notify pgrst, 'reload schema';

commit;
