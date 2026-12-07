begin;

insert into public.levels (id, name, created_at, updated_at)
values
  ('lvl-grad', 'شباب و خريجيين', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
  ('lvl-3', 'Level 3', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
  ('lvl-4', 'Level 4', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');

insert into public.app_users (
  id,
  role,
  username,
  full_name,
  status,
  password_hash,
  student_code,
  level_id,
  created_at,
  updated_at
)
values
  (
    'admin-1',
    'admin',
    'admin',
    'Portal Administrator',
    'active',
    null,
    null,
    null,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'eval-1',
    'evaluator',
    'marina',
    'Marina',
    'active',
    null,
    null,
    null,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'eval-2',
    'evaluator',
    'danial',
    'Danial',
    'active',
    null,
    null,
    null,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'stu-1',
    'student',
    'marina',
    'مارينا',
    'active',
    null,
    'S1001',
    'lvl-3',
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'stu-2',
    'student',
    'mario',
    'ماريو',
    'active',
    null,
    'S1002',
    'lvl-4',
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  );

insert into public.evaluator_assignments (
  evaluator_id,
  mode,
  created_at,
  updated_at
)
values
  ('eval-1', 'assigned', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
  ('eval-2', 'all', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');

insert into public.assignment_levels (evaluator_id, level_id)
values
  ('eval-1', 'lvl-3');

insert into public.assignment_students (evaluator_id, student_id)
values
  ('eval-1', 'stu-2');

insert into public.evaluation_fields (
  id,
  name,
  default_max_score,
  description,
  created_at,
  updated_at
)
values
  (
    'fld-1',
    'تسميع اللحن',
    7,
    'تسميع اللحن',
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'fld-2',
    'تسميع غيابي',
    3,
    'تسميع غيابي',
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  );

insert into public.periods (
  id,
  name,
  start_date,
  end_date,
  status,
  published,
  created_at,
  updated_at
)
values
  (
    'per-1',
    'الفصل الأول',
    '2026-01-15',
    '2026-03-15',
    'active',
    true,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'per-2',
    'الفصل الثاني',
    '2026-03-20',
    '2026-06-10',
    'closed',
    false,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  );

insert into public.tasks (
  id,
  name,
  description,
  type,
  period_id,
  status,
  sort_order,
  created_at,
  updated_at
)
values
  (
    'task-1',
    'لحن الهوس الرابع',
    'لحن الهوس الرابع',
    'common',
    'per-1',
    'active',
    1,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'task-2',
    'لحن الهوس التاني',
    'لحن الهوس التاني',
    'level',
    'per-1',
    'active',
    2,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  ),
  (
    'task-3',
    'لحن تي شوري',
    'لحن تي شوري',
    'common',
    'per-1',
    'inactive',
    3,
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00Z'
  );

insert into public.task_levels (task_id, level_id)
values
  ('task-2', 'lvl-3'),
  ('task-2', 'lvl-4');

insert into public.task_fields (task_id, field_id, max_score, sort_order)
values
  ('task-1', 'fld-1', 7, 1),
  ('task-1', 'fld-2', 3, 2),
  ('task-2', 'fld-1', 7, 1),
  ('task-2', 'fld-2', 3, 2),
  ('task-3', 'fld-1', 7, 1),
  ('task-3', 'fld-2', 3, 2);

insert into public.evaluations (
  id,
  evaluator_id,
  student_id,
  period_id,
  level_id,
  submitted,
  created_at,
  updated_at
)
values
  (
    'evr-1',
    'eval-1',
    'stu-1',
    'per-1',
    'lvl-3',
    true,
    '2026-02-10T10:00:00Z',
    '2026-02-10T10:00:00Z'
  ),
  (
    'evr-4',
    'eval-1',
    'stu-2',
    'per-1',
    'lvl-4',
    true,
    '2026-02-13T10:00:00Z',
    '2026-02-13T10:00:00Z'
  ),
  (
    'evr-5',
    'eval-2',
    'stu-1',
    'per-1',
    'lvl-3',
    true,
    '2026-02-14T09:00:00Z',
    '2026-02-14T09:00:00Z'
  ),
  (
    'evr-6',
    'eval-2',
    'stu-2',
    'per-1',
    'lvl-4',
    true,
    '2026-02-14T11:00:00Z',
    '2026-02-14T11:00:00Z'
  );

insert into public.evaluation_scores (evaluation_id, task_id, field_id, value)
values
  ('evr-1', 'task-1', 'fld-1', 4),
  ('evr-1', 'task-1', 'fld-2', 3),
  ('evr-1', 'task-2', 'fld-1', 3),
  ('evr-1', 'task-2', 'fld-2', 2),
  ('evr-4', 'task-1', 'fld-1', 4),
  ('evr-4', 'task-1', 'fld-2', 3),
  ('evr-4', 'task-2', 'fld-1', 3),
  ('evr-4', 'task-2', 'fld-2', 2),
  ('evr-5', 'task-1', 'fld-1', 5),
  ('evr-5', 'task-1', 'fld-2', 3),
  ('evr-5', 'task-2', 'fld-1', 4),
  ('evr-5', 'task-2', 'fld-2', 2),
  ('evr-6', 'task-1', 'fld-1', 3),
  ('evr-6', 'task-1', 'fld-2', 2),
  ('evr-6', 'task-2', 'fld-1', 2),
  ('evr-6', 'task-2', 'fld-2', 2);

insert into public.publications (
  id,
  period_id,
  level_id,
  published_at,
  published_by
)
values
  (
    'pub-per-1-lvl-3',
    'per-1',
    'lvl-3',
    '2026-03-01T10:00:00Z',
    'admin-1'
  );

insert into public.publication_entries (
  publication_id,
  student_id,
  level_id,
  overall_score,
  max_score,
  completed
)
values
  ('pub-per-1-lvl-3', 'stu-1', 'lvl-3', 14, 20, true);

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
values
  (
    'pub-per-1-lvl-3',
    'stu-1',
    'task-1',
    'لحن الهوس الرابع',
    8,
    10,
    true,
    1
  ),
  (
    'pub-per-1-lvl-3',
    'stu-1',
    'task-2',
    'لحن الهوس التاني',
    6,
    10,
    true,
    2
  );

commit;
