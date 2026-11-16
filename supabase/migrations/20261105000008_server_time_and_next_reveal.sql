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
