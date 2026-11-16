import test from 'node:test';
import assert from 'node:assert';
import {
  computeRankingsWithTies,
  computeRankDeltas,
} from '../utils/leaderboardCalculations';

test('Leaderboard ranking - calculates standard ranks descending', () => {
  const teams = [
    { team_id: 't1', total: 85.5 },
    { team_id: 't2', total: 92.0 },
    { team_id: 't3', total: 78.0 },
  ];

  const ranked = computeRankingsWithTies(teams);

  assert.strictEqual(ranked[0].team_id, 't2');
  assert.strictEqual(ranked[0].rank, 1);

  assert.strictEqual(ranked[1].team_id, 't1');
  assert.strictEqual(ranked[1].rank, 2);

  assert.strictEqual(ranked[2].team_id, 't3');
  assert.strictEqual(ranked[2].rank, 3);
});

test('Leaderboard ranking - handles ties with shared dense ranks', () => {
  const teams = [
    { team_id: 't1', total: 95.0 },
    { team_id: 't2', total: 90.0 },
    { team_id: 't3', total: 90.0 }, // tied with t2
    { team_id: 't4', total: 85.0 },
  ];

  const ranked = computeRankingsWithTies(teams);

  assert.strictEqual(ranked[0].team_id, 't1');
  assert.strictEqual(ranked[0].rank, 1);

  assert.strictEqual(ranked[1].rank, 2);
  assert.strictEqual(ranked[2].rank, 2); // shared rank

  assert.strictEqual(ranked[3].team_id, 't4');
  assert.strictEqual(ranked[3].rank, 3); // dense rank continues at 3
});

test('Leaderboard delta - calculates positive delta for improved ranks', () => {
  const current = [
    { team_id: 't1', rank: 1 },
    { team_id: 't2', rank: 2 },
  ];
  // Previously t2 was rank 4
  const prevMap = {
    t1: 1,
    t2: 4,
  };

  const deltas = computeRankDeltas(current, prevMap);

  assert.strictEqual(deltas['t1'], 0);  // 1 -> 1
  assert.strictEqual(deltas['t2'], 2);  // 4 -> 2 is +2
});

test('Leaderboard delta - calculates negative delta for dropped ranks', () => {
  const current = [
    { team_id: 't1', rank: 3 },
  ];
  // Previously t1 was rank 1
  const prevMap = {
    t1: 1,
  };

  const deltas = computeRankDeltas(current, prevMap);

  assert.strictEqual(deltas['t1'], -2); // 1 -> 3 is -2
});

test('Leaderboard delta - handles new teams not in previous snapshot', () => {
  const current = [
    { team_id: 't_new', rank: 2 },
  ];
  const prevMap = {
    t_other: 1,
  };

  const deltas = computeRankDeltas(current, prevMap);

  assert.strictEqual(deltas['t_new'], 0);
});
