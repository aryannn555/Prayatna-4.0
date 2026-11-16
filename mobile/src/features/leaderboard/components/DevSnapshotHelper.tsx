import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography } from '@/theme';
import { LEADERBOARD_QUERY_KEY, type LeaderboardEntry } from '../api/useLeaderboard';
import { computeRankingsWithTies, computeRankDeltas } from '../utils/leaderboardCalculations';

export interface DevSnapshotHelperProps {
  roundId?: string;
}

export function DevSnapshotHelper({ roundId }: DevSnapshotHelperProps) {
  const queryClient = useQueryClient();

  if (!__DEV__ || !roundId) {
    return null;
  }

  const handleSimulateUpdate = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const queryKey = LEADERBOARD_QUERY_KEY(roundId);
    const existing = queryClient.getQueryData<LeaderboardEntry[]>(queryKey) ?? [];

    if (existing.length === 0) return;

    // Previous rank map for deltas
    const prevMap: Record<string, number> = {};
    existing.forEach((e) => {
      prevMap[e.team_id] = e.rank;
    });

    // Randomize scores slightly to trigger rank swap
    const shuffled = existing.map((item) => {
      const variance = (Math.random() - 0.5) * 6; // +/- 3 pts
      const newTotal = Math.min(100, Math.max(50, Math.round((item.total + variance) * 10) / 10));
      return {
        ...item,
        total: newTotal,
      };
    });

    // Recompute dense ranks with ties
    const reRanked = computeRankingsWithTies(shuffled);
    const deltas = computeRankDeltas(reRanked, prevMap);

    const updated: LeaderboardEntry[] = reRanked.map((item) => ({
      ...item,
      delta: deltas[item.team_id] ?? 0,
      published_at: new Date().toISOString(),
    }));

    queryClient.setQueryData(queryKey, updated);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.devButton}
        onPress={handleSimulateUpdate}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Dev: Simulate snapshot update"
      >
        <Text style={styles.devButtonText}>⚡ DEV: SIMULATE SNAPSHOT UPDATE</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing[12],
    alignItems: 'center',
  },
  devButton: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.pill,
    paddingHorizontal: spacing[14],
    paddingVertical: spacing[8],
  },
  devButtonText: {
    ...typography.captionMedium,
    color: colors.accent,
    fontSize: 11,
    letterSpacing: 0.5,
  },
});
