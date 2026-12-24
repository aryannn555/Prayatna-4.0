-- Migration: 20261224000001_passes_and_resting_room.sql
-- Description: Digital Meal Passes (QR scan) & Resting Room Pass (2-at-table rule)

-- ==========================================
-- 1. Tables
-- ==========================================

create table if not exists public.meal_slots (
  id uuid primary key default gen_random_uuid(),
  day int not null check (day >= 1),
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'high_tea', 'dinner')),
  label text not null,
  is_enabled boolean not null default true,
  sort_order int not null default 1,
  created_at timestamptz not null default now(),
  unique (day, meal_type)
);

create table if not exists public.meal_claims (
  id uuid primary key default gen_random_uuid(),
  meal_slot_id uuid not null references public.meal_slots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz not null default now(),
  unique (meal_slot_id, user_id)
);

create index if not exists idx_meal_claims_user on public.meal_claims(user_id);
create index if not exists idx_meal_claims_slot on public.meal_claims(meal_slot_id);

create table if not exists public.resting_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  admitted_at timestamptz not null default now(),
  admitted_by uuid references auth.users(id) on delete set null,
  exited_at timestamptz,
  exited_by uuid references auth.users(id) on delete set null
);

create unique index if not exists idx_resting_passes_active_user
  on public.resting_passes(user_id)
  where exited_at is null;

create index if not exists idx_resting_passes_team_active
  on public.resting_passes(team_id, exited_at);

-- ==========================================
-- 2. Row Level Security & Realtime
-- ==========================================

alter table public.meal_slots enable row level security;
alter table public.meal_claims enable row level security;
alter table public.resting_passes enable row level security;

drop policy if exists "meal_slots_admin_all" on public.meal_slots;
create policy "meal_slots_admin_all"
  on public.meal_slots
  for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "meal_slots_select_authenticated" on public.meal_slots;
create policy "meal_slots_select_authenticated"
  on public.meal_slots
  for select
  to authenticated
  using (true);

drop policy if exists "meal_claims_admin_all" on public.meal_claims;
create policy "meal_claims_admin_all"
  on public.meal_claims
  for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "meal_claims_select_own" on public.meal_claims;
create policy "meal_claims_select_own"
  on public.meal_claims
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "resting_passes_admin_all" on public.resting_passes;
create policy "resting_passes_admin_all"
  on public.resting_passes
  for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "resting_passes_select_team" on public.resting_passes;
create policy "resting_passes_select_team"
  on public.resting_passes
  for select
  to authenticated
  using (
    team_id in (
      select p.team_id from public.profiles p
      where p.id = auth.uid() and p.team_id is not null
    )
  );

-- Enable Realtime broadcasts
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'meal_slots'
  ) then
    alter publication supabase_realtime add table public.meal_slots;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'meal_claims'
  ) then
    alter publication supabase_realtime add table public.meal_claims;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'resting_passes'
  ) then
    alter publication supabase_realtime add table public.resting_passes;
  end if;
end $$;

-- ==========================================
-- 3. RPCs
-- ==========================================

-- 3a. Participant Team Resting Status (safe team-scoped view)
create or replace function public.get_my_team_resting_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_team_id uuid;
  v_team_name text;
  v_team_room text;
  v_team_size int;
  v_active_count int;
  v_max_resting int;
  v_my_pass_id uuid;
  v_my_admitted_at timestamptz;
  v_members jsonb;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select p.team_id, t.name, t.room
  into v_team_id, v_team_name, v_team_room
  from public.profiles p
  left join public.teams t on t.id = p.team_id
  where p.id = v_uid;

  if v_team_id is null then
    return jsonb_build_object(
      'hasTeam', false,
      'teamId', null,
      'teamName', null,
      'teamRoom', null,
      'teamSize', 0,
      'activeRestingCount', 0,
      'maxResting', 0,
      'isMeResting', false,
      'myAdmittedAt', null,
      'members', '[]'::jsonb
    );
  end if;

  select count(*)::int
  into v_team_size
  from public.profiles
  where team_id = v_team_id and role = 'participant';

  select count(*)::int
  into v_active_count
  from public.resting_passes
  where team_id = v_team_id and exited_at is null;

  select rp.id, rp.admitted_at
  into v_my_pass_id, v_my_admitted_at
  from public.resting_passes rp
  where rp.user_id = v_uid and rp.exited_at is null
  limit 1;

  v_max_resting := greatest(0, v_team_size - 2);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', m.id,
        'fullName', coalesce(m.full_name, m.email, 'Participant'),
        'isResting', (rp.id is not null),
        'admittedAt', rp.admitted_at
      )
      order by (rp.id is not null) desc, m.full_name asc
    ),
    '[]'::jsonb
  )
  into v_members
  from public.profiles m
  left join public.resting_passes rp
    on rp.user_id = m.id and rp.exited_at is null
  where m.team_id = v_team_id and m.role = 'participant';

  return jsonb_build_object(
    'hasTeam', true,
    'teamId', v_team_id,
    'teamName', v_team_name,
    'teamRoom', v_team_room,
    'teamSize', v_team_size,
    'activeRestingCount', v_active_count,
    'maxResting', v_max_resting,
    'isMeResting', (v_my_pass_id is not null),
    'myAdmittedAt', v_my_admitted_at,
    'members', v_members
  );
end;
$$;

grant execute on function public.get_my_team_resting_status() to authenticated;

-- 3b. Atomic Meal Pass Scanner RPC (Admin / Service Role)
create or replace function public.scan_meal_pass(
  p_user_id uuid,
  p_meal_slot_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot record;
  v_user record;
  v_existing record;
  v_claim record;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin privileges required.' using errcode = '42501';
  end if;

  select id, day, meal_type, label, is_enabled
  into v_slot
  from public.meal_slots
  where id = p_meal_slot_id;

  if v_slot.id is null then
    return jsonb_build_object('status', 'error', 'message', 'Meal slot not found.');
  end if;

  if not v_slot.is_enabled then
    return jsonb_build_object('status', 'error', 'message', 'This meal slot is currently disabled/skipped.');
  end if;

  select p.id, p.full_name, p.email, p.role, t.name as team_name
  into v_user
  from public.profiles p
  left join public.teams t on t.id = p.team_id
  where p.id = p_user_id;

  if v_user.id is null then
    return jsonb_build_object('status', 'error', 'message', 'Invalid pass: participant not found.');
  end if;

  select id, claimed_at
  into v_existing
  from public.meal_claims
  where meal_slot_id = p_meal_slot_id and user_id = p_user_id;

  if v_existing.id is not null then
    return jsonb_build_object(
      'status', 'already_claimed',
      'message', 'Meal pass already redeemed for this slot.',
      'claimedAt', v_existing.claimed_at,
      'participantName', coalesce(v_user.full_name, v_user.email),
      'teamName', v_user.team_name,
      'slotLabel', 'Day ' || v_slot.day || ' · ' || v_slot.label
    );
  end if;

  insert into public.meal_claims (meal_slot_id, user_id, claimed_by)
  values (p_meal_slot_id, p_user_id, auth.uid())
  returning id, claimed_at into v_claim;

  return jsonb_build_object(
    'status', 'approved',
    'message', 'Meal pass approved! Serve meal.',
    'claimedAt', v_claim.claimed_at,
    'participantName', coalesce(v_user.full_name, v_user.email),
    'teamName', v_user.team_name,
    'slotLabel', 'Day ' || v_slot.day || ' · ' || v_slot.label
  );
end;
$$;

grant execute on function public.scan_meal_pass(uuid, uuid) to authenticated, service_role;

-- 3c. Atomic Resting Room Pass Scanner RPC (Admin / Service Role)
-- Supports p_action = 'scan' (admit if outside, or prompt checkout if inside)
-- and p_action = 'checkout' (free slot on exit)
create or replace function public.scan_resting_pass(
  p_user_id uuid,
  p_action text default 'scan'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user record;
  v_team_size int;
  v_active_count int;
  v_max_resting int;
  v_active_pass record;
  v_new_pass record;
  v_resting_names jsonb;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin privileges required.' using errcode = '42501';
  end if;

  select p.id, p.full_name, p.email, p.team_id, t.name as team_name, t.room as team_room
  into v_user
  from public.profiles p
  left join public.teams t on t.id = p.team_id
  where p.id = p_user_id;

  if v_user.id is null then
    return jsonb_build_object('status', 'error', 'message', 'Invalid pass: participant not found.');
  end if;

  if v_user.team_id is null then
    return jsonb_build_object(
      'status', 'error',
      'message', coalesce(v_user.full_name, v_user.email) || ' is not assigned to a team.'
    );
  end if;

  -- Lock team row to serialize concurrent scans for the same team
  perform 1 from public.teams where id = v_user.team_id for update;

  select count(*)::int
  into v_team_size
  from public.profiles
  where team_id = v_user.team_id and role = 'participant';

  v_max_resting := greatest(0, v_team_size - 2);

  select id, admitted_at
  into v_active_pass
  from public.resting_passes
  where user_id = p_user_id and exited_at is null;

  select count(*)::int
  into v_active_count
  from public.resting_passes
  where team_id = v_user.team_id and exited_at is null;

  select coalesce(
    jsonb_agg(coalesce(p.full_name, p.email)),
    '[]'::jsonb
  )
  into v_resting_names
  from public.resting_passes rp
  join public.profiles p on p.id = rp.user_id
  where rp.team_id = v_user.team_id and rp.exited_at is null;

  -- Case 1: Participant is currently inside the Resting Room
  if v_active_pass.id is not null then
    if p_action = 'checkout' then
      update public.resting_passes
      set exited_at = now(), exited_by = auth.uid()
      where id = v_active_pass.id;

      return jsonb_build_object(
        'status', 'checked_out',
        'message', 'Checked out! Resting slot freed.',
        'participantName', coalesce(v_user.full_name, v_user.email),
        'teamName', v_user.team_name,
        'teamRoom', v_user.team_room,
        'activeCount', greatest(0, v_active_count - 1),
        'maxResting', v_max_resting,
        'teamSize', v_team_size
      );
    else
      return jsonb_build_object(
        'status', 'already_inside',
        'message', 'Driver is currently in Resting Room. Confirm checkout to free slot.',
        'admittedAt', v_active_pass.admitted_at,
        'participantName', coalesce(v_user.full_name, v_user.email),
        'teamName', v_user.team_name,
        'teamRoom', v_user.team_room,
        'activeCount', v_active_count,
        'maxResting', v_max_resting,
        'teamSize', v_team_size,
        'restingMembers', v_resting_names
      );
    end if;
  end if;

  -- Case 2: Participant is outside & requesting entry
  if v_active_count >= v_max_resting then
    return jsonb_build_object(
      'status', 'denied',
      'message', 'Entry denied: minimum 2 teammates must stay at the table.',
      'participantName', coalesce(v_user.full_name, v_user.email),
      'teamName', v_user.team_name,
      'teamRoom', v_user.team_room,
      'activeCount', v_active_count,
      'maxResting', v_max_resting,
      'teamSize', v_team_size,
      'restingMembers', v_resting_names
    );
  end if;

  insert into public.resting_passes (user_id, team_id, admitted_by)
  values (p_user_id, v_user.team_id, auth.uid())
  returning id, admitted_at into v_new_pass;

  return jsonb_build_object(
    'status', 'admitted',
    'message', 'Admitted to Resting Room.',
    'admittedAt', v_new_pass.admitted_at,
    'participantName', coalesce(v_user.full_name, v_user.email),
    'teamName', v_user.team_name,
    'teamRoom', v_user.team_room,
    'activeCount', v_active_count + 1,
    'maxResting', v_max_resting,
    'teamSize', v_team_size
  );
end;
$$;

grant execute on function public.scan_resting_pass(uuid, text) to authenticated, service_role;

-- ==========================================
-- 4. Default 2-Day Meal Slots Seed
-- ==========================================

insert into public.meal_slots (day, meal_type, label, is_enabled, sort_order)
values
  (1, 'breakfast', 'Breakfast', false, 1),
  (1, 'lunch',     'Lunch',     false, 2),
  (1, 'high_tea',  'High Tea',  true,  3),
  (1, 'dinner',    'Dinner',    true,  4),
  (2, 'breakfast', 'Breakfast', true,  5),
  (2, 'lunch',     'Lunch',     true,  6),
  (2, 'high_tea',  'High Tea',  true,  7),
  (2, 'dinner',    'Dinner',    false, 8)
on conflict (day, meal_type) do nothing;
