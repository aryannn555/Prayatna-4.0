/**
 * Pure functions for leaderboard ranking with ties and delta comparisons.
 */

export interface TeamScoreEntry {
  team_id: string;
  total: number;
  [key: string]: unknown;
}

export interface RankedTeamEntry extends TeamScoreEntry {
  rank: number;
}

/**
 * Computes dense rank ordering with ties for an array of team scores.
 * Teams with identical total scores share the exact same rank.
 */
export function computeRankingsWithTies<T extends TeamScoreEntry>(
  items: T[]
): (T & { rank: number })[] {
  if (!items || items.length === 0) return [];

  // Sort descending by total score
  const sorted = [...items].sort((a, b) => b.total - a.total);

  let currentRank = 1;
  const result: (T & { rank: number })[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];

    if (i > 0) {
      const prev = sorted[i - 1];
      if (item.total < prev.total) {
        currentRank += 1;
      }
      // If totals are equal, currentRank stays the same!
    }

    result.push({
      ...item,
      rank: currentRank,
    });
  }

  return result;
}

/**
 * Computes rank movements compared with a previous snapshot map.
 * Positive delta (+N) means the team improved by N spots (e.g. rank 4 -> rank 2 is +2).
 * Negative delta (-N) means the team dropped by N spots (e.g. rank 1 -> rank 3 is -2).
 * 0 means no change or new entry.
 */
export function computeRankDeltas(
  currentEntries: { team_id: string; rank: number }[],
  previousRanksMap?: Record<string, number> | null
): Record<string, number> {
  const deltas: Record<string, number> = {};
  if (!previousRanksMap) return deltas;

  for (const entry of currentEntries) {
    const prevRank = previousRanksMap[entry.team_id];
    if (prevRank !== undefined) {
      // Improved rank means numerical rank decreased (4 -> 2 is +2)
      deltas[entry.team_id] = prevRank - entry.rank;
    } else {
      deltas[entry.team_id] = 0;
    }
  }

  return deltas;
}
