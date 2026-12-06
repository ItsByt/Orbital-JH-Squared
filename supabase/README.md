# Planner database migration

Before running or deploying the double-degree planner, apply
`migrations/20261206000000_planner_degrees.sql` to the project's Supabase database.
Run the file once in the Supabase SQL Editor, or apply it with your existing
Supabase migration workflow. This repository does not include Supabase project
linking/configuration or the original database schema.

The migration requires the existing `public.planner_modules` table. It adds:

- `planner_modules.degree_assignment`, defaulting existing and new modules to
  `both`, with `degree1` and `degree2` as the other supported values.
- A per-user `planner_settings` table for GPA mode and the two degree names, with
  row-level security policies that restrict access to the signed-in user's row.

Users without a settings row start in single-degree mode with the names
"Degree 1" and "Degree 2". The first settings change creates their row.

In the planner, choose **Double degree** under **GPA tracking**, use **Name degrees**
to set labels such as CS and Math, and choose **Both degrees**, **CS only**, or
**Math only** on each module. This applies to regular modules, custom modules,
and exemptions. GPA weighting, S/U handling, and exclusion rules are unchanged.

The overall, year-to-date, semester, and exemption GPA displays use the selected mode.
Single-degree mode uses all modules and preserves the saved double-degree
assignments and names. Shared modules count in full in each degree's GPA;
overall course, unit, and S/U totals still count each module only once.
Assignments and settings persist across reloads and sign-ins through Supabase.
