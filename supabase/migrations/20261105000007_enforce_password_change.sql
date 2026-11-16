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
