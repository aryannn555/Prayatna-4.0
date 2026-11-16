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
