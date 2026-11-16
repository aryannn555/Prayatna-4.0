-- Supabase pgTAP Test Suite
-- Run with: supabase test db

begin;
select plan(5);

-- ----------------------------------------------------
-- Setup Mock Users
-- ----------------------------------------------------
insert into auth.users (id, email, raw_app_meta_data)
values
  ('11111111-1111-1111-1111-111111111111', 'participant@test.com', '{"role":"participant"}'),
  ('22222222-2222-2222-2222-222222222222', 'judge1@test.com', '{"role":"judge"}'),
  ('33333333-3333-3333-3333-333333333333', 'judge2@test.com', '{"role":"judge"}')
on conflict (id) do nothing;

insert into public.judges (id, judge_code, display_name)
values
  ('22222222-2222-2222-2222-222222222222', 'JT-01', 'Test Judge 1'),
  ('33333333-3333-3333-3333-333333333333', 'JT-02', 'Test Judge 2')
on conflict (id) do nothing;

insert into public.judge_assignments (judge_id, team_id, round_id)
values
  ('22222222-2222-2222-2222-222222222222', 't1111111-1111-1111-1111-111111111111', 'r1111111-1111-1111-1111-111111111111'),
  ('33333333-3333-3333-3333-333333333333', 't1111111-1111-1111-1111-111111111111', 'r1111111-1111-1111-1111-111111111111')
on conflict do nothing;

-- Judge 2 enters a score
insert into public.scores (judge_id, team_id, round_id, criterion_id, value)
values ('33333333-3333-3333-3333-333333333333', 't1111111-1111-1111-1111-111111111111', 'r1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 18)
on conflict do nothing;

-- ----------------------------------------------------
-- Test 1: Participant cannot read scores
-- ----------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","app_metadata":{"role":"participant"}}';

select is_empty(
  'select * from public.scores',
  '1. Participant cannot read scores (RLS strictly denies select on scores)'
);

-- ----------------------------------------------------
-- Test 2: Participant cannot read locked problem statements
-- ----------------------------------------------------
select is_empty(
  'select * from public.problem_statements where reveal_at > now()',
  '2. Participant cannot read locked problem statements before reveal_at'
);

-- ----------------------------------------------------
-- Test 3: Participant cannot read leaderboard before publish
-- ----------------------------------------------------
select is_empty(
  'select * from public.leaderboard_published',
  '3. Participant cannot read leaderboard when round is_published is false'
);

-- ----------------------------------------------------
-- Test 4: Judge cannot read another judge''s scores
-- ----------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","app_metadata":{"role":"judge"}}';

select is_empty(
  'select * from public.scores where judge_id = ''33333333-3333-3333-3333-333333333333''',
  '4. Judge 1 cannot read Judge 2''s scores'
);

-- ----------------------------------------------------
-- Test 5: A submitted score cannot be edited
-- ----------------------------------------------------
-- Create a score and mark submission as submitted for Judge 1
reset role;

insert into public.submissions (judge_id, team_id, round_id, status)
values ('22222222-2222-2222-2222-222222222222', 't1111111-1111-1111-1111-111111111111', 'r1111111-1111-1111-1111-111111111111', 'submitted')
on conflict (judge_id, team_id, round_id) do update set status = 'submitted';

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","app_metadata":{"role":"judge"}}';

select throws_ok(
  'update public.scores set value = 19 where judge_id = ''22222222-2222-2222-2222-222222222222''',
  'P0001',
  'Scores cannot be modified once the submission has been finalized and submitted.',
  '5. Updating a score after submission is finalized throws P0001 exception'
);

select * from finish();
rollback;
