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
