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
