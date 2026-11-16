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
