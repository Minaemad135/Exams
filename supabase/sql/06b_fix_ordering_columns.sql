begin;

alter table public.tasks
  add column if not exists sort_order integer not null default 0;

alter table public.task_fields
  add column if not exists sort_order integer not null default 0;

alter table public.publication_task_results
  add column if not exists task_order integer not null default 0;

notify pgrst, 'reload schema';

commit;
