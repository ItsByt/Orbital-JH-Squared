begin;

-- Existing modules and inserts from older clients count towards both degrees.
alter table public.planner_modules
    add column degree_assignment text not null default 'both'
    constraint planner_modules_degree_assignment_check
    check (degree_assignment in ('both', 'degree1', 'degree2'));

create table public.planner_settings (
    user_id uuid primary key references auth.users(id) on delete cascade,
    gpa_tracking_mode text not null default 'single'
        check (gpa_tracking_mode in ('single', 'double')),
    degree_1_name text not null default 'Degree 1'
        check (char_length(btrim(degree_1_name)) between 1 and 50),
    degree_2_name text not null default 'Degree 2'
        check (char_length(btrim(degree_2_name)) between 1 and 50)
);

alter table public.planner_settings enable row level security;

create policy "Users can read their planner settings"
    on public.planner_settings for select to authenticated
    using ((select auth.uid()) = user_id);

create policy "Users can create their planner settings"
    on public.planner_settings for insert to authenticated
    with check ((select auth.uid()) = user_id);

create policy "Users can update their planner settings"
    on public.planner_settings for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

revoke all on table public.planner_settings from anon;
grant select, insert, update on table public.planner_settings to authenticated;

commit;
