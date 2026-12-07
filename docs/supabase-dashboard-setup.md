# Supabase Dashboard Setup

This guide sets up the database manually through the Supabase website. It does not use the Supabase CLI, Docker, or local database commands.

The API style is Postgres RPC. The database schema, sanitized seed data, lockdown rules, authentication, and RPC functions are created here. The frontend connection layer, first-run setup screen, RPC-backed auth store, and RPC-backed data store are implemented. Live end-to-end testing still depends on a configured Supabase project.

## Prerequisites

- A Supabase account.
- Access to the Supabase Dashboard for the target project.
- The SQL files in `supabase/sql/`.
- A separate development project is recommended before creating the production project.

## 1. Create the Project

1. Open `https://supabase.com/dashboard`.
2. Select **New project**.
3. Choose the organization, project name, region, and a strong database password.
4. Wait for project provisioning to finish.

## 2. Save the Public API Settings

Open **Project Settings → API**.

Copy and keep:

- **Project URL**
- **anon public key**

Do not place the `service_role` key in the frontend, GitHub, or any public file. The `anon` key is safe to use later with the frontend because the tables are locked down.

## 3. Run the SQL Scripts

Open **SQL Editor → New query**.

Run these files in order. Copy the whole file, paste it into the editor, and click **Run**.

| Order | File | Purpose |
| --- | --- | --- |
| 1 | `supabase/sql/00_extensions.sql` | Enables `pgcrypto` for password hashing and token helpers. |
| 2 | `supabase/sql/01_schema.sql` | Creates enums, tables, indexes, and foreign keys. |
| 3 | `supabase/sql/02_constraints_triggers.sql` | Adds timestamps and integrity rules. |
| 4 | `supabase/sql/03_rls_grants.sql` | Enables RLS and blocks direct table access. |
| 5 | `supabase/sql/04_seed.sql` | Loads sanitized seed data. |
| 6 | `supabase/sql/05_verify.sql` | Verifies counts, references, task totals, and lockdown. |
| 7 | `supabase/sql/06_auth.sql` | Adds setup tokens, sessions, login, logout, and password RPCs. |
| 8 | `supabase/sql/07_rpc_read.sql` | Adds the role-filtered data loader and read helpers. |
| 9 | `supabase/sql/08_rpc_admin.sql` | Adds admin CRUD, publishing, and period duplication RPCs. |
| 10 | `supabase/sql/09_rpc_scores.sql` | Adds score saving and evaluation submission RPCs. |
| 11 | `supabase/sql/10_rpc_verify.sql` | Verifies the RPC surface, grants, RLS, and setup state. |

Each script is intended to run once. Scripts `00`–`04` and `06`–`09` use a transaction; if one fails, its changes roll back. The verification scripts are read-only `DO` blocks. Fix the problem and rerun the failed script.

If the project was created from an older schema, run `supabase/sql/06b_fix_ordering_columns.sql` between `06_auth.sql` and `07_rpc_read.sql`.

Do not skip the verification scripts. `05_verify.sql` and `10_rpc_verify.sql` fail loudly if the database is inconsistent.

Both verification scripts are fresh-setup checks, not routine health checks. They expect empty sessions, login attempts, and audit log. After the app starts using the database, rerunning them will fail on those counts.

## 4. Inspect the Tables

Open **Table Editor** and confirm these tables exist:

- `levels`
- `app_users`
- `evaluator_assignments`
- `assignment_levels`
- `assignment_students`
- `evaluation_fields`
- `periods`
- `tasks`
- `task_levels`
- `task_fields`
- `evaluations`
- `evaluation_scores`
- `publications`
- `publication_entries`
- `publication_task_results`
- `user_preferences`
- `app_sessions`
- `login_attempts`
- `audit_log`
- `app_setup_tokens`

Use Table Editor only for inspection at this stage. Direct edits bypass application behavior and can break integrity rules.

## 5. Confirm the Seed

The seed intentionally fixes two problems in the old frontend data:

- Missing levels were added as `Level 3` and `Level 4`.
- Invalid evaluation scores that referenced `fld-3`–`fld-6` were removed.

Expected seed state:

- 3 levels
- 1 admin
- 2 teachers
- 2 students
- 2 evaluation fields
- 2 periods, with exactly 1 active
- 3 tasks
- 4 evaluations
- 16 valid evaluation scores
- 1 publication with 1 student entry and 2 task results

## 6. Passwords

Admin and teacher rows are seeded with `password_hash = null`. Admin and teachers cannot log in until a password is set.

This is intentional: no known demo passwords are stored in the database. Do not paste production passwords into the SQL Editor, because SQL history may retain them.

Students remain no-password accounts and have no password hash. They sign in with their student code or username.

### Admin Bootstrap

After `10_rpc_verify.sql` passes:

1. In the SQL Editor, run `select public.issue_admin_setup_token();`.
2. Copy the returned one-time token.
3. Open `/#/setup` in the app and enter that token plus the new admin password.
4. The setup call stores only a bcrypt hash, marks the token used, and deletes unused bootstrap tokens.
5. If the token expires or is lost, run the helper again.

`issue_admin_setup_token` is not callable by the public app. The token expires after one hour and works once.

After admin login, the admin can set teacher passwords through `rpc_reset_evaluator_password`. Signed-in admins and teachers can change their own password from the Settings page, which calls `rpc_change_password` and signs out the account's other sessions.

## 7. Authentication Settings

This database does not use Supabase Auth for application login.

Optional hardening:

1. Open **Authentication → Providers**.
2. Disable email signups if you do not plan to use Supabase Auth.
3. Do not create application users through Supabase Auth.

The application uses its own `app_sessions` table. Passwords are bcrypt hashes created with `pgcrypto`; raw passwords are never stored.

## 8. Security State After Setup

The database is intentionally locked:

- RLS is enabled on every public table.
- Direct table access is revoked from `anon`, `authenticated`, and `PUBLIC`.
- Only the intended public RPC functions are executable by `anon` and `authenticated`.
- Helper functions and setup-token issuance are not executable by client roles.
- The `service_role` key is never used by the frontend.
- Evaluator score writes and submissions are restricted to active students covered by the evaluator's current assignment; admins can edit any evaluator's records.

The app reads and writes only through RPC functions. Direct table access from the frontend should never be added.

## 9. Development and Production Projects

Recommended:

1. Create a development Supabase project.
2. Run all scripts there and verify.
3. Create a production Supabase project later.
4. Run the same scripts in production.

Do not use the same project for test data and real school data.

## 10. Updating the Schema Later

Because this workflow does not use CLI migrations:

- Add a new numbered SQL file, for example `supabase/sql/11_add_feature.sql`.
- Run it manually in each Supabase project.
- Record the run date and project in your notes.
- Never edit old scripts after they have been applied. Add a new script instead.

## 11. Troubleshooting

**`extension "pgcrypto" is not available`**

Run `00_extensions.sql` first and confirm the project is fully provisioned.

**`relation already exists`**

A script was already run. Do not rerun a partially applied setup script. Inspect the table list first.

**`column tf.sort_order does not exist` or `column ptr.task_order does not exist`**

The project was created from an older schema. Run `supabase/sql/06b_fix_ordering_columns.sql`, then rerun the failed script. The patch is safe on current projects because it uses `if not exists`.

**`expected 0 setup tokens` in `10_rpc_verify.sql`**

`10_rpc_verify.sql` is a fresh, pre-bootstrap check. It expects no setup tokens, sessions, login attempts, audit rows, or admin password. After the admin account is initialized, skip this verifier.

**`task_fields_must_total_ten`**

An active task does not have field totals equal to 10. Fix the task field values in a new SQL script.

**`one active period` verification fails**

There is more than one row with `status = 'active'` in `periods`. Update the periods so only one is active.

**`permission denied for table ...`**

This is expected for direct `anon` and `authenticated` table access. Use the RPC functions instead.

**Table Editor shows data but the app does not**

Expected when the app is not configured, has no valid session, or has not logged in. The app reads data through `rpc_load_data` after authentication.

**Deployed site says Supabase is not configured**

`.env.local` is ignored by git and is not uploaded to GitHub. Vite embeds `VITE_*` values at build time, so the deploy workflow must receive them as repository secrets:

1. Open GitHub → repository → **Settings → Secrets and variables → Actions**.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as `.env.local`.
3. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
4. Re-run the **Deploy to GitHub Pages** workflow, or push a new commit.
5. Confirm the workflow’s **Verify Supabase configuration** step passes before the build.

If the values are missing, the updated workflow fails the build instead of deploying a broken site.

## 12. RPC Surface

Public RPCs are named `rpc_*` and are called through Supabase REST using the `anon` key.

Authentication and setup:

- `rpc_setup_status`
- `rpc_bootstrap_admin`
- `rpc_login_staff`
- `rpc_login_student`
- `rpc_logout`
- `rpc_me`
- `rpc_change_password`
- `rpc_impersonate_student`
- `rpc_end_impersonation`

Reads and scores:

- `rpc_load_data`
- `rpc_save_score`
- `rpc_submit_evaluation`

Admin CRUD and publishing:

- `rpc_add_level`, `rpc_update_level`, `rpc_delete_level`
- `rpc_add_student`, `rpc_update_student`, `rpc_set_student_status`
- `rpc_add_evaluator`, `rpc_update_evaluator`, `rpc_set_evaluator_status`
- `rpc_delete_evaluator`, `rpc_reset_evaluator_password`
- `rpc_set_assignment`
- `rpc_add_field`, `rpc_update_field`, `rpc_delete_field`
- `rpc_add_task`, `rpc_update_task`, `rpc_delete_task`, `rpc_set_task_status`
- `rpc_add_period`, `rpc_update_period`, `rpc_delete_period`
- `rpc_activate_period`, `rpc_close_period`, `rpc_duplicate_period`
- `rpc_publish_level`, `rpc_unpublish_level`

Every RPC except setup, login, and logout requires a valid session token. Admin RPCs also require the admin role.

## 13. Connect the Frontend

The connection files are already in the project:

- `.env.example` shows the required variable names.
- `.env.local` is the local file to fill in.
- `src/lib/supabase.ts` creates the browser client lazily.
- `src/lib/rpc.ts` calls Postgres RPC functions.
- `src/lib/rpcApi.ts` contains typed wrappers for the RPC surface.
- `src/features/auth/AdminSetupPage.tsx` is the first-run admin setup screen.

Fill `.env.local`:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Then restart the dev server and open `/#/setup`. Paste the token from `select public.issue_admin_setup_token();`, set the admin password, and sign in at `/#/staff/login`.

For GitHub Pages, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as repository secrets. The deploy workflow passes them to the build.

## 14. Next Step

After `10_rpc_verify.sql` passes, fill `.env.local`, restart the dev server, and test the app end to end.

The frontend cutover is implemented:

- Auth uses RPC login, session-token persistence, logout, and admin impersonation.
- Data hydration uses `rpc_load_data`.
- All data mutations call their matching `rpc_*` wrapper in `src/lib/rpcApi.ts`.
- `Evaluator.passwordHash` is optional because the read RPC omits it.
- The visual design and terminology are unchanged.

Manual test checklist:

- Run `npm run lint` and `npm run build`.
- Open `/#/setup`, issue an admin token, and bootstrap the admin account.
- Sign in at `/#/staff/login`, confirm data loads, and open Settings.
- Change a staff password from Settings, then confirm the new password signs in.
- Create and edit levels, fields, periods, tasks, students, teachers, and assignments.
- Sign in as a teacher, save scores, submit an evaluation, and confirm the teacher cannot score unassigned students.
- Preview a student as admin, return to admin, and sign out.
- Publish and unpublish a level, then confirm the student portal shows the published result.
