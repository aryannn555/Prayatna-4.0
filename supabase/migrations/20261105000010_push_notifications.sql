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
