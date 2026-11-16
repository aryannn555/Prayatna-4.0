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
