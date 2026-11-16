-- Supabase Security & RLS Verification Suite
-- Validates RLS policies and trigger constraints for participant, judge, and admin roles.

do $$
declare
  v_count int;
  v_error_caught boolean := false;
  v_test_round uuid := 'r1111111-1111-1111-1111-111111111111';
  v_test_team uuid := 't1111111-1111-1111-1111-111111111111';
  v_test_crit uuid := 'c1111111-1111-1111-1111-111111111111';
  v_participant uuid := '11111111-1111-1111-1111-111111111111';
  v_judge1 uuid := '22222222-2222-2222-2222-222222222222';
  v_judge2 uuid := '33333333-3333-3333-3333-333333333333';
begin
  raise notice '>>> Starting Security & RLS Tests...';

  -- ====================================================
  -- TEST 1: Participant cannot read scores
  -- ====================================================
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","app_metadata":{"role":"participant"}}';

  select count(*) into v_count from public.scores;
  if v_count <> 0 then
    raise exception 'TEST 1 FAILED: Participant was able to read % scores', v_count;
  end if;
  raise notice '✓ TEST 1 PASSED: Participant cannot read scores (RLS returned 0 rows)';

  -- ====================================================
  -- TEST 2: Participant cannot read locked problem statement
  -- ====================================================
  select count(*) into v_count
  from public.problem_statements
  where reveal_at > now();

  if v_count <> 0 then
    raise exception 'TEST 2 FAILED: Participant was able to read % locked problem statements', v_count;
  end if;
  raise notice '✓ TEST 2 PASSED: Participant cannot read locked problem statements before reveal_at';

  -- ====================================================
  -- TEST 3: Participant cannot read leaderboard before publish
  -- ====================================================
  select count(*) into v_count
  from public.leaderboard_published;

  if v_count <> 0 then
    raise exception 'TEST 3 FAILED: Participant was able to read % unpublished leaderboard rows', v_count;
  end if;
  raise notice '✓ TEST 3 PASSED: Participant cannot read unpublished leaderboard';

  -- ====================================================
  -- TEST 4: Judge cannot read another judge''s scores
  -- ====================================================
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","app_metadata":{"role":"judge"}}';

  select count(*) into v_count
  from public.scores
  where judge_id <> v_judge1;

  if v_count <> 0 then
    raise exception 'TEST 4 FAILED: Judge 1 was able to read % scores of another judge', v_count;
  end if;
  raise notice '✓ TEST 4 PASSED: Judge cannot read another judge''s scores';

  -- ====================================================
  -- TEST 5: A submitted score cannot be edited
  -- ====================================================
  -- Switch to admin context to setup submitted submission
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"99999999-9999-9999-9999-999999999999","app_metadata":{"role":"admin"}}';

  insert into public.submissions (judge_id, team_id, round_id, status)
  values (v_judge1, v_test_team, v_test_round, 'submitted')
  on conflict (judge_id, team_id, round_id) do update set status = 'submitted';

  -- Switch back to Judge 1 context and try to update score
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","app_metadata":{"role":"judge"}}';

  v_error_caught := false;
  begin
    update public.scores
    set value = 15
    where judge_id = v_judge1
      and team_id = v_test_team
      and round_id = v_test_round;
  exception
    when sqlstate 'P0001' then
      v_error_caught := true;
    when others then
      v_error_caught := true;
  end;

  if not v_error_caught then
    raise exception 'TEST 5 FAILED: Updating score after submission did not throw an exception';
  end if;
  raise notice '✓ TEST 5 PASSED: Submitted score cannot be edited (Trigger blocked update)';

  raise notice '>>> ALL 5 SECURITY VERIFICATION TESTS PASSED SUCCESSFULLY!';
end;
$$;
