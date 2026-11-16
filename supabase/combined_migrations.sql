-- Migration: 20261105000001_roles_and_helpers.sql
-- Description: Helper functions for reading authenticated user roles from auth.jwt() app_metadata

-- 1. Get current role from app_metadata ('participant', 'judge', 'admin')
create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role'),
    case when auth.uid() is null then 'anon' else 'participant' end
  );
$$;

-- 2. Check if current user is an admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- 3. Check if current user is a judge
create or replace function public.is_judge()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'judge', false);
$$;

-- Grant execution to authenticated & anon roles
grant execute on function public.current_role() to authenticated, anon;
grant execute on function public.is_admin() to authenticated, anon;
grant execute on function public.is_judge() to authenticated, anon;
-- Migration: 20261105000002_core_schema.sql
-- Description: Core tables with UUID primary keys and standard timestamps

create extension if not exists "pgcrypto";

-- 1. Teams
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  room text,
  track text,
  created_at timestamptz not null default now()
);

-- 2. Buses & Bus Stops
create table if not exists public.buses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  origin text,
  created_at timestamptz not null default now()
);

create table if not exists public.bus_stops (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references public.buses(id) on delete cascade,
  seq int not null,
  name text not null,
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  departs_at time,
  created_at timestamptz not null default now()
);

create index if not exists idx_bus_stops_bus_id_seq on public.bus_stops(bus_id, seq);

-- 3. Profiles (mirrors auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  team_id uuid references public.teams(id) on delete set null,
  bus_id uuid references public.buses(id) on delete set null,
  must_change_password boolean not null default true,
  role text not null default 'participant',
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_team_id on public.profiles(team_id);
create index if not exists idx_profiles_bus_id on public.profiles(bus_id);

-- 4. Events / Schedule
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  location text,
  day int not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  kind text not null check (kind in ('checkin', 'ceremony', 'hacking', 'break', 'mentor', 'judging', 'other')),
  created_at timestamptz not null default now()
);

create index if not exists idx_events_starts_at on public.events(starts_at);
create index if not exists idx_events_day on public.events(day);

-- 5. Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  pinned boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_announcements_pinned_created on public.announcements(pinned desc, created_at desc);

-- 6. Problem Statements
create table if not exists public.problem_statements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  track text,
  reveal_at timestamptz not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_problem_statements_reveal on public.problem_statements(is_published, reveal_at);

-- 7. Rounds & Criteria
create table if not exists public.rounds (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  seq int not null unique,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.criteria (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  name text not null,
  max_points numeric not null check (max_points > 0),
  weight numeric not null default 1 check (weight > 0),
  seq int not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_criteria_round_id_seq on public.criteria(round_id, seq);

-- 8. Judges & Judge Assignments
create table if not exists public.judges (
  id uuid primary key references auth.users(id) on delete cascade,
  judge_code text not null unique,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.judge_assignments (
  judge_id uuid not null references public.judges(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  round_id uuid not null references public.rounds(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (judge_id, team_id, round_id)
);

create index if not exists idx_judge_assignments_team on public.judge_assignments(team_id);
create index if not exists idx_judge_assignments_round on public.judge_assignments(round_id);

-- 9. Submissions & Scores
create table if not exists public.submissions (
  judge_id uuid not null references public.judges(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  round_id uuid not null references public.rounds(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (judge_id, team_id, round_id)
);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  judge_id uuid not null references public.judges(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  round_id uuid not null references public.rounds(id) on delete cascade,
  criterion_id uuid not null references public.criteria(id) on delete cascade,
  value numeric not null check (value >= 0),
  comment text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (judge_id, team_id, criterion_id)
);

create index if not exists idx_scores_judge_team_round on public.scores(judge_id, team_id, round_id);

-- 10. Leaderboard Published Snapshot
create table if not exists public.leaderboard_published (
  round_id uuid not null references public.rounds(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  total numeric not null,
  rank int not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (round_id, team_id)
);

create index if not exists idx_leaderboard_round_rank on public.leaderboard_published(round_id, rank asc);

-- 11. Push Tokens
create table if not exists public.push_tokens (
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios', 'android', 'web')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, token)
);
-- Migration: 20261105000003_triggers_and_constraints.sql
-- Description: Business rules, data integrity triggers, and profile auto-creation

-- 1. Trigger to auto-create profile on auth.users insert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    full_name,
    email,
    phone,
    role,
    must_change_password
  ) values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_app_meta_data ->> 'full_name', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'phone', new.raw_app_meta_data ->> 'phone', null),
    coalesce(new.raw_app_meta_data ->> 'role', 'participant'),
    coalesce((new.raw_app_meta_data ->> 'must_change_password')::boolean, true)
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    role = excluded.role;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Scores validation trigger
-- - checks that value <= criterion.max_points
-- - blocks insert/update/delete if submission is already submitted
create or replace function public.validate_score_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_points numeric;
  v_submission_status text;
  v_judge_id uuid;
  v_team_id uuid;
  v_round_id uuid;
begin
  v_judge_id := coalesce(new.judge_id, old.judge_id);
  v_team_id := coalesce(new.team_id, old.team_id);
  v_round_id := coalesce(new.round_id, old.round_id);

  -- Check if submission for this judge, team, and round is already submitted
  select status into v_submission_status
  from public.submissions
  where judge_id = v_judge_id
    and team_id = v_team_id
    and round_id = v_round_id;

  if v_submission_status = 'submitted' and not public.is_admin() then
    raise exception 'Scores cannot be modified once the submission has been finalized and submitted.'
      using errcode = 'P0001';
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    -- Verify criterion belongs to the round and fetch max_points
    select max_points into v_max_points
    from public.criteria
    where id = new.criterion_id
      and round_id = new.round_id;

    if v_max_points is null then
      raise exception 'Criterion % does not exist or does not belong to round %', new.criterion_id, new.round_id
        using errcode = 'P0002';
    end if;

    if new.value > v_max_points then
      raise exception 'Score value (%) exceeds the criterion maximum allowable points (%)', new.value, v_max_points
        using errcode = 'P0003';
    end if;

    new.updated_at := now();
    return new;
  end if;

  return old;
end;
$$;

drop trigger if exists trg_validate_score on public.scores;
create trigger trg_validate_score
  before insert or update or delete on public.scores
  for each row execute function public.validate_score_rules();

-- 3. Submission validation trigger
create or replace function public.handle_submission_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.status = 'submitted' and new.status = 'submitted' and not public.is_admin() then
    raise exception 'This submission has already been finalized and cannot be modified.'
      using errcode = 'P0004';
  end if;

  if new.status = 'submitted' and (old.status is null or old.status <> 'submitted') then
    new.submitted_at := now();
  elsif new.status = 'draft' then
    new.submitted_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_submission_lifecycle on public.submissions;
create trigger trg_submission_lifecycle
  before insert or update on public.submissions
  for each row execute function public.handle_submission_lifecycle();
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
-- Migration: 20261105000005_functions.sql
-- Description: Admin-only scoring, leaderboard calculation, and lifecycle RPC functions

-- 1. Publish Round & Calculate Leaderboard
create or replace function public.publish_round(p_round uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: Only admins can publish a round and compute leaderboard.'
      using errcode = '42501';
  end if;

  -- Verify round exists
  if not exists (select 1 from public.rounds where id = p_round) then
    raise exception 'Round % does not exist.', p_round
      using errcode = 'P0006';
  end if;

  -- Atomically compute weighted scores and rank teams
  delete from public.leaderboard_published where round_id = p_round;

  with judge_scores as (
    select
      s.round_id,
      s.team_id,
      s.judge_id,
      round(
        (
          sum((sc.value / cr.max_points) * cr.weight) / nullif(sum(cr.weight), 0)
        ) * 100,
        2
      ) as judge_weighted_score
    from public.submissions s
    join public.scores sc
      on sc.round_id = s.round_id
     and sc.team_id = s.team_id
     and sc.judge_id = s.judge_id
    join public.criteria cr
      on cr.id = sc.criterion_id
     and cr.round_id = s.round_id
    where s.round_id = p_round
      and s.status = 'submitted'
    group by s.round_id, s.team_id, s.judge_id
  ),
  team_averages as (
    select
      round_id,
      team_id,
      round(avg(judge_weighted_score), 2) as total
    from judge_scores
    group by round_id, team_id
  ),
  ranked_teams as (
    select
      round_id,
      team_id,
      total,
      dense_rank() over (order by total desc)::int as rank
    from team_averages
  )
  insert into public.leaderboard_published (
    round_id,
    team_id,
    total,
    rank,
    published_at
  )
  select
    round_id,
    team_id,
    total,
    rank,
    now()
  from ranked_teams;

  -- Mark round as published
  update public.rounds
  set is_published = true,
      published_at = now()
  where id = p_round;
end;
$$;

-- 2. Unpublish Round (sets is_published false, keeps snapshot rows)
create or replace function public.unpublish_round(p_round uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: Only admins can unpublish a round.'
      using errcode = '42501';
  end if;

  update public.rounds
  set is_published = false
  where id = p_round;
end;
$$;

-- 3. Unlock Submission (sets status back to draft and clears submitted_at)
create or replace function public.unlock_submission(
  p_judge uuid,
  p_team uuid,
  p_round uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: Only admins can unlock a submitted evaluation.'
      using errcode = '42501';
  end if;

  update public.submissions
  set status = 'draft',
      submitted_at = null
  where judge_id = p_judge
    and team_id = p_team
    and round_id = p_round;

  if not found then
    raise exception 'No submission found for judge %, team %, and round %', p_judge, p_team, p_round
      using errcode = 'P0007';
  end if;
end;
$$;

-- 4. Admin Score Matrix
create or replace function public.admin_score_matrix(p_round uuid)
returns table (
  team_id uuid,
  team_name text,
  judge_id uuid,
  judge_code text,
  judge_display_name text,
  submission_status text,
  judge_score numeric,
  team_average numeric
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: Admin role required to view the score matrix.'
      using errcode = '42501';
  end if;

  return query
  with judge_calculated_scores as (
    select
      ja.team_id,
      ja.judge_id,
      round(
        (
          sum((sc.value / cr.max_points) * cr.weight) / nullif(sum(cr.weight), 0)
        ) * 100,
        2
      ) as score
    from public.judge_assignments ja
    left join public.scores sc
      on sc.round_id = ja.round_id
     and sc.team_id = ja.team_id
     and sc.judge_id = ja.judge_id
    left join public.criteria cr
      on cr.id = sc.criterion_id
     and cr.round_id = ja.round_id
    where ja.round_id = p_round
    group by ja.team_id, ja.judge_id
  ),
  team_averages as (
    select
      s.team_id,
      round(avg(jcs.score), 2) as avg_score
    from public.submissions s
    join judge_calculated_scores jcs
      on jcs.team_id = s.team_id
     and jcs.judge_id = s.judge_id
    where s.round_id = p_round
      and s.status = 'submitted'
    group by s.team_id
  )
  select
    t.id as team_id,
    t.name as team_name,
    j.id as judge_id,
    j.judge_code,
    j.display_name as judge_display_name,
    coalesce(s.status, 'draft') as submission_status,
    jcs.score as judge_score,
    ta.avg_score as team_average
  from public.judge_assignments ja
  join public.teams t on t.id = ja.team_id
  join public.judges j on j.id = ja.judge_id
  left join public.submissions s
    on s.round_id = ja.round_id
   and s.team_id = ja.team_id
   and s.judge_id = ja.judge_id
  left join judge_calculated_scores jcs
    on jcs.team_id = ja.team_id
   and jcs.judge_id = ja.judge_id
  left join team_averages ta
    on ta.team_id = ja.team_id
  where ja.round_id = p_round
  order by t.name asc, j.judge_code asc;
end;
$$;

-- Grant execution to authenticated role (internal checks enforce admin)
grant execute on function public.publish_round(uuid) to authenticated;
grant execute on function public.unpublish_round(uuid) to authenticated;
grant execute on function public.unlock_submission(uuid, uuid, uuid) to authenticated;
grant execute on function public.admin_score_matrix(uuid) to authenticated;
-- Migration: 20261105000006_realtime.sql
-- Description: Add realtime publication for live updates on leaderboard, announcements, events, and rounds

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end;
$$;

alter publication supabase_realtime add table public.leaderboard_published;
alter publication supabase_realtime add table public.announcements;
alter publication supabase_realtime add table public.events;
alter publication supabase_realtime add table public.rounds;
-- Migration: 20261105000007_enforce_password_change.sql
-- Description: Restrict sensitive tables to accounts with completed password change, and provide complete_password_change RPC

-- 1. Helper to check if caller has completed their initial password change
create or replace function public.has_completed_password_change()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and must_change_password = false
  );
$$;

grant execute on function public.has_completed_password_change() to authenticated, anon;

-- 2. Update problem_statements select policy
drop policy if exists "problem_statements_select_revealed" on public.problem_statements;

create policy "problem_statements_select_revealed"
  on public.problem_statements
  for select
  using (
    public.is_admin() or
    (
      is_published = true and
      reveal_at <= now() and
      public.has_completed_password_change()
    )
  );

-- 3. Update leaderboard_published select policy
drop policy if exists "leaderboard_select_published_round" on public.leaderboard_published;

create policy "leaderboard_select_published_round"
  on public.leaderboard_published
  for select
  using (
    public.is_admin() or
    (
      exists (
        select 1 from public.rounds r
        where r.id = leaderboard_published.round_id
          and r.is_published = true
      ) and
      public.has_completed_password_change()
    )
  );

-- 4. RPC complete_password_change()
create or replace function public.complete_password_change()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Unauthorized: Authentication required.'
      using errcode = '42501';
  end if;

  -- Update profiles table
  update public.profiles
  set must_change_password = false
  where id = v_uid;

  -- Also update auth.users app_metadata for fast JWT reflection
  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"must_change_password": false}'::jsonb
  where id = v_uid;
end;
$$;

grant execute on function public.complete_password_change() to authenticated;
-- Migration: 20261105000008_server_time_and_next_reveal.sql
-- Description: RPC for server time synchronization and public-safe next_reveal view

-- 1. RPC to get exact PostgreSQL server timestamp
create or replace function public.get_server_time()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select now();
$$;

grant execute on function public.get_server_time() to authenticated, anon;

-- 2. Public-safe view for next reveal time without exposing statement contents
-- Only returns min reveal_at and count of upcoming/unrevealed statements
create or replace view public.next_reveal as
select
  min(reveal_at) as next_reveal_at,
  count(*)::int as upcoming_count
from public.problem_statements
where reveal_at > now() or is_published = false;

grant select on public.next_reveal to authenticated, anon;
-- Migration: 20261105000009_bus_enhancements.sql
-- Description: Add profiles.boarding_stop_id and announcements.bus_id with foreign keys and indexes

-- 1. Add boarding_stop_id to profiles
alter table public.profiles
  add column if not exists boarding_stop_id uuid references public.bus_stops(id) on delete set null;

create index if not exists idx_profiles_boarding_stop_id on public.profiles(boarding_stop_id);

-- 2. Add bus_id to announcements
alter table public.announcements
  add column if not exists bus_id uuid references public.buses(id) on delete set null;

create index if not exists idx_announcements_bus_id on public.announcements(bus_id);
-- Migration: 20261105000010_push_notifications.sql
-- Description: Push notifications backend infrastructure: push_log, notify flags, and automated triggers

-- 1. Create push_log table for delivery tracking and audit
create table if not exists public.push_log (
  id uuid primary key default gen_random_uuid(),
  caller_id uuid references auth.users(id) on delete set null,
  audience text not null,
  title text not null,
  body text not null,
  token_count int not null default 0,
  success_count int not null default 0,
  error_count int not null default 0,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_push_log_caller_created on public.push_log(caller_id, created_at desc);

alter table public.push_log enable row level security;

create policy "push_log_admin_all"
  on public.push_log
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Add notify flag to announcements
alter table public.announcements
  add column if not exists notify boolean not null default false;

-- 3. Add reveal_notified flag to problem_statements
alter table public.problem_statements
  add column if not exists reveal_notified boolean not null default false;

create index if not exists idx_problem_statements_reveal_notified
  on public.problem_statements(reveal_at, is_published, reveal_notified);

-- 4. Trigger function: dispatch announcement notification via pg_net
create or replace function public.notify_on_announcement()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_supabase_url text;
  v_service_key text;
  v_audience text;
  v_payload jsonb;
begin
  -- Only execute if notify is set to true
  if new.notify is true then
    v_supabase_url := coalesce(
      current_setting('app.settings.supabase_url', true),
      'http://localhost:54321'
    );
    v_service_key := coalesce(
      current_setting('app.settings.service_role_key', true),
      ''
    );

    -- Audience is bus-specific if bus_id exists, otherwise broadcast to all
    if new.bus_id is not null then
      v_audience := 'bus:' || new.bus_id::text;
    else
      v_audience := 'all';
    end if;

    v_payload := jsonb_build_object(
      'title', new.title,
      'body', new.body,
      'audience', v_audience,
      'data', jsonb_build_object(
        'type', case when new.bus_id is not null then 'bus_delay' else 'announcement' end,
        'announcementId', new.id
      )
    );

    -- Invoke send-push Edge Function via pg_net if extension exists
    if exists (select 1 from pg_extension where extname = 'pg_net') then
      perform net.http_post(
        url := v_supabase_url || '/functions/v1/send-push',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || v_service_key
        ),
        body := v_payload
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_announcement on public.announcements;
create trigger trg_notify_on_announcement
  after insert on public.announcements
  for each row execute function public.notify_on_announcement();

-- 5. Trigger function: create notification announcement on event schedule change
create or replace function public.notify_on_event_schedule_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_body text;
begin
  -- Trigger only if starts_at, ends_at, or location actually changed
  if (old.starts_at is distinct from new.starts_at) or
     (old.ends_at is distinct from new.ends_at) or
     (old.location is distinct from new.location) then

    v_body := 'Schedule updated for ' || new.title || '.';
    if old.location is distinct from new.location and new.location is not null then
      v_body := v_body || ' New location: ' || new.location || '.';
    end if;

    -- Insert announcement with notify = true which cascades into trg_notify_on_announcement
    insert into public.announcements (
      title,
      body,
      pinned,
      notify,
      created_by
    ) values (
      'Schedule Updated: ' || new.title,
      v_body,
      false,
      true,
      auth.uid()
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_event_schedule_change on public.events;
create trigger trg_notify_on_event_schedule_change
  after update on public.events
  for each row execute function public.notify_on_event_schedule_change();

-- 6. Helper function for scheduled problem reveal notification (run via pg_cron or edge function)
create or replace function public.check_and_notify_problem_reveal()
returns int
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_count int := 0;
  v_supabase_url text;
  v_service_key text;
  v_payload jsonb;
begin
  -- Check for un-notified published problem statements that reached reveal_at
  select count(*) into v_count
  from public.problem_statements
  where is_published = true
    and reveal_at <= now()
    and reveal_notified = false;

  if v_count > 0 then
    -- Mark as notified
    update public.problem_statements
    set reveal_notified = true
    where is_published = true
      and reveal_at <= now()
      and reveal_notified = false;

    v_supabase_url := coalesce(
      current_setting('app.settings.supabase_url', true),
      'http://localhost:54321'
    );
    v_service_key := coalesce(
      current_setting('app.settings.service_role_key', true),
      ''
    );

    v_payload := jsonb_build_object(
      'title', 'Problem Statements Unlocked!',
      'body', 'Problem statements are now live. Tap to choose your hackathon challenge.',
      'audience', 'all',
      'data', jsonb_build_object(
        'type', 'problem_reveal'
      )
    );

    if exists (select 1 from pg_extension where extname = 'pg_net') then
      perform net.http_post(
        url := v_supabase_url || '/functions/v1/send-push',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || v_service_key
        ),
        body := v_payload
      );
    end if;
  end if;

  return v_count;
end;
$$;

grant execute on function public.check_and_notify_problem_reveal() to authenticated, service_role;
