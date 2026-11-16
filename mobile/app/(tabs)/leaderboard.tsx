import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { colors, radius, spacing, typography, layout } from '@/theme';
import {
  Screen,
  Card,
  Badge,
  Chip,
  SkeletonCard,
  EmptyState,
  ErrorState,
  LockIcon,
} from '@/components';
import { useSession } from '@/features/auth';
import { useRounds, useLeaderboard, type LeaderboardEntry } from '@/features/leaderboard/api/useLeaderboard';
import { DeltaBadge } from '@/features/leaderboard/components/DeltaBadge';
import { DevSnapshotHelper } from '@/features/leaderboard/components/DevSnapshotHelper';
import { supabase } from '@/lib/supabase';
import { useIsOffline } from '@/lib/useIsOffline';
import { formatTime24 } from '@/lib/time';

export default function LeaderboardScreen() {
  const router = useRouter();
  const { user, mustChangePassword } = useSession();
  const isOffline = useIsOffline();
  const shouldReduceMotion = useReducedMotion();

  // Route guard: if must_change_password is true, route to change-password
  useEffect(() => {
    if (mustChangePassword) {
      router.replace('/(auth)/change-password');
    }
  }, [mustChangePassword, router]);

  // User profile team lookup
  const [userTeamId, setUserTeamId] = useState<string | null>(null);
  const [userTeamName, setUserTeamName] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function fetchUserTeam() {
      const { data } = await supabase
        .from('profiles')
        .select('team_id, teams (name)')
        .eq('id', user?.id ?? '')
        .single();

      if (mounted && data) {
        setUserTeamId(data.team_id);
        const teamObj = data.teams as unknown as { name?: string } | null;
        setUserTeamName(teamObj?.name ?? null);
      }
    }

    void fetchUserTeam();
    return () => {
      mounted = false;
    };
  }, [user]);

  // Fetch rounds
  const {
    data: rounds,
    isLoading: roundsLoading,
    isError: roundsError,
    refetch: refetchRounds,
  } = useRounds();

  // Find first published round as default
  const defaultRoundId = useMemo(() => {
    if (!rounds || rounds.length === 0) return undefined;
    const published = rounds.find((r) => r.is_published);
    return published ? published.id : rounds[0]?.id;
  }, [rounds]);

  const [activeRoundId, setActiveRoundId] = useState<string | undefined>(undefined);
  const selectedRoundId = activeRoundId ?? defaultRoundId;

  const currentRound = useMemo(() => {
    if (!rounds || !selectedRoundId) return null;
    return rounds.find((r) => r.id === selectedRoundId) ?? null;
  }, [rounds, selectedRoundId]);

  // Fetch leaderboard for selected round
  const {
    data: leaderboard,
    isLoading: leaderboardLoading,
    isError: leaderboardError,
    refetch: refetchLeaderboard,
    isRefetching,
    isRealtimeConnected,
  } = useLeaderboard(selectedRoundId);

  const handleRefresh = async () => {
    await Promise.all([refetchRounds(), refetchLeaderboard()]);
  };

  // Find user's team entry in current leaderboard
  const userTeamEntry = useMemo<LeaderboardEntry | null>(() => {
    if (!leaderboard || !userTeamId) return null;
    return leaderboard.find((item) => item.team_id === userTeamId) ?? null;
  }, [leaderboard, userTeamId]);

  const isRoundPublished = Boolean(currentRound?.is_published);
  const latestPublishedAt = leaderboard && leaderboard.length > 0 ? leaderboard[0].published_at : currentRound?.published_at;

  return (
    <Screen
      refreshing={isRefetching}
      onRefresh={handleRefresh}
      testID="leaderboard-screen"
    >
      {/* Offline Saved Banner */}
      {isOffline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Showing saved results</Text>
        </View>
      )}

      {/* Header */}
      <View style={styles.topHeader}>
        <View style={styles.headerTitles}>
          <Text style={typography.eyebrow}>PRAYATNA STANDINGS</Text>
          <Text style={typography.screenTitle}>Leaderboard</Text>
        </View>

        {/* Live / Offline Realtime Badge */}
        <Badge
          label={isRealtimeConnected && !isOffline ? 'LIVE' : 'SAVED'}
          variant={isRealtimeConnected && !isOffline ? 'success' : 'neutral'}
        />
      </View>

      {/* Round Selector Chips */}
      {rounds && rounds.length > 0 && (
        <View style={styles.roundsRow}>
          {rounds.map((round) => {
            const isSelected = round.id === selectedRoundId;
            const isPublished = round.is_published;

            return (
              <Chip
                key={round.id}
                label={`${round.name}${!isPublished ? ' (Unpublished)' : ''}`}
                active={isSelected}
                onPress={() => {
                  if (isPublished) {
                    setActiveRoundId(round.id);
                  }
                }}
                style={!isPublished ? styles.disabledChip : undefined}
                icon={!isPublished ? <LockIcon size={14} color={colors.muted} /> : undefined}
              />
            );
          })}
        </View>
      )}

      {/* Loading Skeletons */}
      {(roundsLoading || leaderboardLoading) && (
        <View style={styles.loadingContainer}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      )}

      {/* Error State */}
      {(roundsError || leaderboardError) && (
        <ErrorState
          title="Could not load leaderboard"
          message="Failed to fetch published scores. Please check your network connection."
          onRetry={handleRefresh}
          style={styles.mb20}
        />
      )}

      {/* Not Published State */}
      {!roundsLoading && !leaderboardLoading && !roundsError && !leaderboardError && (!isRoundPublished || !leaderboard || leaderboard.length === 0) && (
        <EmptyState
          title="Not Published Yet"
          description="Results will appear here when the organizers publish them. Stay tuned for official evaluations!"
          icon={<LockIcon size={32} color={colors.muted} />}
          actionTitle="Refresh Scores"
          onAction={() => void handleRefresh()}
          style={styles.mb20}
        />
      )}

      {/* Published Leaderboard Content */}
      {!roundsLoading && !leaderboardLoading && isRoundPublished && leaderboard && leaderboard.length > 0 && (
        <>
          {/* Dark 'Your Team' Hero Card */}
          <Card variant="dark" hero style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <Badge label="YOUR TEAM" variant="accent" />
              {userTeamEntry && userTeamEntry.delta !== 0 && (
                <DeltaBadge delta={userTeamEntry.delta} />
              )}
            </View>

            <Text style={[typography.screenTitle, styles.heroTeamName]} numberOfLines={1}>
              {userTeamName || (userTeamEntry ? userTeamEntry.team_name : 'Team Not Assigned')}
            </Text>

            <View style={styles.heroScoreRow}>
              <View>
                <Text style={styles.heroMetaLabel}>OFFICIAL RANK</Text>
                <Text style={typography.bigNumberLarge}>
                  {userTeamEntry ? `#${String(userTeamEntry.rank).padStart(2, '0')}` : '—'}
                </Text>
              </View>

              <View style={styles.heroScoreBox}>
                <Text style={styles.heroMetaLabel}>TOTAL SCORE</Text>
                <Text style={styles.heroScoreValue}>
                  {userTeamEntry ? `${userTeamEntry.total.toFixed(1)} pts` : 'Pending'}
                </Text>
              </View>
            </View>
          </Card>

          {/* Ranked List Card */}
          <View style={styles.section}>
            <Text style={typography.sectionLabel}>OVERALL RANKINGS</Text>
            <Card style={styles.listCard}>
              {leaderboard.map((item, index) => {
                const isUserTeam = item.team_id === userTeamId;
                const isLast = index === leaderboard.length - 1;

                return (
                  <Animated.View
                    key={item.team_id}
                    layout={shouldReduceMotion ? undefined : LinearTransition.duration(300)}
                    style={[
                      styles.rankedRow,
                      isUserTeam && styles.userTeamRow,
                      !isLast && !isUserTeam && styles.rowDivider,
                    ]}
                  >
                    {/* Rank Number */}
                    <View style={styles.rankCol}>
                      <Text
                        style={[
                          styles.rankText,
                          isUserTeam && styles.userTeamAccentText,
                        ]}
                      >
                        {item.rank}
                      </Text>
                    </View>

                    {/* Team Name & Delta */}
                    <View style={styles.teamInfoCol}>
                      <View style={styles.teamTitleRow}>
                        <Text
                          style={[
                            typography.cardTitle,
                            styles.teamNameText,
                            isUserTeam && styles.userTeamAccentText,
                          ]}
                          numberOfLines={1}
                        >
                          {item.team_name}
                        </Text>
                        <DeltaBadge delta={item.delta} />
                      </View>
                      {item.team_track && (
                        <Text style={styles.trackText} numberOfLines={1}>
                          {item.team_track}
                        </Text>
                      )}
                    </View>

                    {/* Total Score */}
                    <View style={styles.scoreCol}>
                      <Text
                        style={[
                          typography.cardTitle,
                          styles.scoreText,
                          isUserTeam && styles.userTeamAccentText,
                        ]}
                      >
                        {item.total.toFixed(1)}
                      </Text>
                      <Text style={styles.ptsText}>pts</Text>
                    </View>
                  </Animated.View>
                );
              })}
            </Card>
          </View>

          {/* Footer Caption */}
          {latestPublishedAt && (
            <Text style={styles.footerCaption}>
              Updated {formatTime24(latestPublishedAt)} · Scores appear when organizers publish
            </Text>
          )}

          {/* Dev Helper (Active only in __DEV__) */}
          <DevSnapshotHelper roundId={selectedRoundId} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  offlineBanner: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: radius.pill,
    paddingVertical: spacing[4],
    paddingHorizontal: spacing[12],
    alignSelf: 'center',
    marginBottom: spacing[12],
  },
  offlineText: {
    ...typography.captionMedium,
    color: colors.warning,
    fontSize: 11,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[16],
  },
  headerTitles: {
    flex: 1,
  },
  roundsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[8],
    marginBottom: spacing[20],
  },
  disabledChip: {
    opacity: 0.55,
  },
  loadingContainer: {
    gap: spacing[12],
    marginBottom: spacing[20],
  },
  heroCard: {
    marginBottom: spacing[20],
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[12],
  },
  heroTeamName: {
    color: colors.card,
    marginBottom: spacing[16],
  },
  heroScoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    backgroundColor: colors.darkTrack,
    borderRadius: radius.small,
    padding: spacing[14],
  },
  heroMetaLabel: {
    ...typography.caption,
    fontSize: 10,
    color: colors.darkText,
    letterSpacing: 0.5,
    marginBottom: spacing[4],
  },
  heroScoreBox: {
    alignItems: 'flex-end',
  },
  heroScoreValue: {
    ...typography.cardTitle,
    fontSize: 22,
    color: colors.card,
  },
  section: {
    marginBottom: spacing[16],
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  rankedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[14],
    paddingHorizontal: spacing[16],
    minHeight: layout.minTouchTarget,
  },
  userTeamRow: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.card,
    marginHorizontal: spacing[4],
    marginVertical: spacing[4],
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rankCol: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  rankText: {
    ...typography.cardTitle,
    color: colors.muted,
    fontSize: 16,
  },
  teamInfoCol: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing[8],
  },
  teamTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  teamNameText: {
    color: colors.ink,
  },
  trackText: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  scoreCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[4],
  },
  scoreText: {
    color: colors.ink,
    fontSize: 15,
  },
  ptsText: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 11,
  },
  userTeamAccentText: {
    color: colors.accent,
    fontFamily: 'Inter_600SemiBold',
  },
  footerCaption: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[8],
    marginBottom: spacing[16],
  },
  mb20: {
    marginBottom: spacing[20],
  },
});
