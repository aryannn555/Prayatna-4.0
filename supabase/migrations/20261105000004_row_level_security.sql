-- Migration: 20261105000004_row_level_security.sql
-- Description: Complete Row Level Security policies for participants, judges, and admins

-- ==========================================
-- 1. Enable RLS on all tables
-- ==========================================
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.buses enable row level security;
alter table public.bus_stops enable row level security;
alter table public.events enable row level security;
alter table public.announcements enable row level security;
alter table public.problem_statements enable row level security;
alter table public.rounds enable row level security;
alter table public.criteria enable row level security;
alter table public.judges enable row level security;
alter table public.judge_assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.scores enable row level security;
alter table public.leaderboard_published enable row level security;
alter table public.push_tokens enable row level security;

-- ==========================================
-- 2. Profiles Policies
-- ==========================================
create policy "profiles_admin_all"
  on public.profiles
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "profiles_select_own"
  on public.profiles
  for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Restrict non-admin updates on profiles to only phone & must_change_password
create or replace function public.validate_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    if new.id <> old.id or
       new.email <> old.email or
       new.role <> old.role or
       new.team_id is distinct from old.team_id or
       new.bus_id is distinct from old.bus_id or
       new.full_name is distinct from old.full_name then
      raise exception 'Participants can only update their phone number and must_change_password status.'
        using errcode = 'P0005';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_profile_update on public.profiles;
create trigger trg_validate_profile_update
  before update on public.profiles
  for each row execute function public.validate_profile_update();

-- ==========================================
-- 3. Teams Policies
-- ==========================================
create policy "teams_admin_all"
  on public.teams
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "teams_select_authenticated"
  on public.teams
  for select
  using (auth.role() = 'authenticated');

-- ==========================================
-- 4. Buses & Bus Stops Policies
-- ==========================================
create policy "buses_admin_all"
  on public.buses
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "buses_select_authenticated"
  on public.buses
  for select
  using (auth.role() = 'authenticated');

create policy "bus_stops_admin_all"
  on public.bus_stops
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "bus_stops_select_authenticated"
  on public.bus_stops
  for select
  using (auth.role() = 'authenticated');

-- ==========================================
-- 5. Events / Schedule Policies
-- ==========================================
create policy "events_admin_all"
  on public.events
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "events_select_authenticated"
  on public.events
  for select
  using (auth.role() = 'authenticated');

-- ==========================================
-- 6. Announcements Policies
-- ==========================================
create policy "announcements_admin_all"
  on public.announcements
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "announcements_select_authenticated"
  on public.announcements
  for select
  using (auth.role() = 'authenticated');

-- ==========================================
-- 7. Problem Statements Policies
-- ==========================================
create policy "problem_statements_admin_all"
  on public.problem_statements
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "problem_statements_select_revealed"
  on public.problem_statements
  for select
  using (
    public.is_admin() or
    (is_published = true and reveal_at <= now())
  );

-- ==========================================
-- 8. Rounds & Criteria Policies
-- ==========================================
create policy "rounds_admin_all"
  on public.rounds
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "rounds_select_authenticated"
  on public.rounds
  for select
  using (auth.role() = 'authenticated');

create policy "criteria_admin_all"
  on public.criteria
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "criteria_select_authenticated"
  on public.criteria
  for select
  using (auth.role() = 'authenticated');

-- ==========================================
-- 9. Judges & Judge Assignments Policies
-- ==========================================
create policy "judges_admin_all"
  on public.judges
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "judges_select_self"
  on public.judges
  for select
  using (auth.uid() = id or public.is_admin());

create policy "judge_assignments_admin_all"
  on public.judge_assignments
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "judge_assignments_select_assigned"
  on public.judge_assignments
  for select
  using (judge_id = auth.uid() or public.is_admin());

-- ==========================================
-- 10. Submissions Policies
-- ==========================================
-- NEVER readable by participants (only admins and judges)
create policy "submissions_admin_all"
  on public.submissions
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "submissions_judge_select"
  on public.submissions
  for select
  using (judge_id = auth.uid() and public.is_judge());

create policy "submissions_judge_insert"
  on public.submissions
  for insert
  with check (
    judge_id = auth.uid() and
    public.is_judge() and
    exists (
      select 1 from public.judge_assignments ja
      where ja.judge_id = auth.uid()
        and ja.team_id = submissions.team_id
        and ja.round_id = submissions.round_id
    )
  );

create policy "submissions_judge_update"
  on public.submissions
  for update
  using (
    judge_id = auth.uid() and
    public.is_judge() and
    status <> 'submitted'
  )
  with check (
    judge_id = auth.uid() and
    public.is_judge()
  );

-- ==========================================
-- 11. Scores Policies
-- ==========================================
-- NEVER readable by participants (only admins and judges)
create policy "scores_admin_all"
  on public.scores
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "scores_judge_select"
  on public.scores
  for select
  using (judge_id = auth.uid() and public.is_judge());

create policy "scores_judge_insert"
  on public.scores
  for insert
  with check (
    judge_id = auth.uid() and
    public.is_judge() and
    exists (
      select 1 from public.judge_assignments ja
      where ja.judge_id = auth.uid()
        and ja.team_id = scores.team_id
        and ja.round_id = scores.round_id
    ) and
    not exists (
      select 1 from public.submissions s
      where s.judge_id = auth.uid()
        and s.team_id = scores.team_id
        and s.round_id = scores.round_id
        and s.status = 'submitted'
    )
  );

create policy "scores_judge_update"
  on public.scores
  for update
  using (
    judge_id = auth.uid() and
    public.is_judge() and
    not exists (
      select 1 from public.submissions s
      where s.judge_id = auth.uid()
        and s.team_id = scores.team_id
        and s.round_id = scores.round_id
        and s.status = 'submitted'
    )
  )
  with check (
    judge_id = auth.uid() and
    public.is_judge()
  );

-- ==========================================
-- 12. Leaderboard Published Policies
-- ==========================================
create policy "leaderboard_admin_all"
  on public.leaderboard_published
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "leaderboard_select_published_round"
  on public.leaderboard_published
  for select
  using (
    public.is_admin() or
    exists (
      select 1 from public.rounds r
      where r.id = leaderboard_published.round_id
        and r.is_published = true
    )
  );

-- ==========================================
-- 13. Push Tokens Policies
-- ==========================================
create policy "push_tokens_admin_all"
  on public.push_tokens
  for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "push_tokens_user_manage_own"
  on public.push_tokens
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
