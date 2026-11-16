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
