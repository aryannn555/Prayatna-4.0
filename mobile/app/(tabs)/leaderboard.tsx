import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { colors, radius, spacing, typography, fontFamilies } from '@/theme';
import {
  Screen,
  Card,
  Badge,
  Chip,
  CurvedTabs,
  CrimsonDivider,
  SkeletonCard,
  EmptyState,
  ErrorState,
  LockIcon,
  StopwatchIcon,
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

  useEffect(() => {
    if (mustChangePassword) {
      router.replace('/(auth)/change-password');
    }
  }, [mustChangePassword, router]);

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

  const {
    data: rounds,
    isLoading: roundsLoading,
    isError: roundsError,
    refetch: refetchRounds,
  } = useRounds();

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

  const userTeamEntry = useMemo<LeaderboardEntry | null>(() => {
    if (!leaderboard || !userTeamId) return null;
    return leaderboard.find((item) => item.team_id === userTeamId) ?? null;
  }, [leaderboard, userTeamId]);

  const isRoundPublished = Boolean(currentRound?.is_published);
  const latestPublishedAt =
    leaderboard && leaderboard.length > 0
      ? leaderboard[0].published_at
      : currentRound?.published_at;

  const roundTabs = useMemo(() => {
    if (!rounds) return [];
    return rounds.map((r) => ({
      key: r.id,
      label: r.is_published ? r.name : `${r.name} · 🔒`,
      disabled: !r.is_published,
    }));
  }, [rounds]);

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
          <View style={styles.titleRow}>
            <Text style={typography.screenTitle}>Standings</Text>
            <Text style={typography.screenSubtitleLight}>4.0</Text>
          </View>
          <Text style={typography.eyebrow}>CONSTRUCTORS TIMING BOARD</Text>
        </View>

        <Badge
          label={isRealtimeConnected && !isOffline ? 'LIVE TIMING' : 'SAVED'}
          variant={isRealtimeConnected && !isOffline ? 'success' : 'neutral'}
        />
      </View>

      {/* Round Selector (Connected Curved Tabs for <= 4 rounds, scrollable Chips if more) */}
      {rounds && rounds.length > 0 && (
        rounds.length <= 4 ? (
          <View style={styles.curvedTabsWrapper}>
            <CurvedTabs
              tabs={roundTabs}
              activeKey={selectedRoundId ?? ''}
              onSelect={(id) => setActiveRoundId(id)}
              testID="leaderboard-round-tabs"
            />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.roundsRow}
          >
            {rounds.map((round) => {
              const isSelected = round.id === selectedRoundId;
              const isPublished = round.is_published;

              return (
                <Chip
                  key={round.id}
                  label={`${round.name}${!isPublished ? ' (Locked)' : ''}`}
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
          </ScrollView>
        )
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
      {!roundsLoading &&
        !leaderboardLoading &&
        !roundsError &&
        !leaderboardError &&
        (!isRoundPublished || !leaderboard || leaderboard.length === 0) && (
          <EmptyState
            title="Results Under Steward Review"
            description="Official standings will appear here once coordinators publish this round's scores."
            icon={<LockIcon size={32} color={colors.muted} />}
            actionTitle="Refresh Timing"
            onAction={() => void handleRefresh()}
            style={styles.mb20}
          />
        )}

      {/* Published Leaderboard Content */}
      {!roundsLoading &&
        !leaderboardLoading &&
        isRoundPublished &&
        leaderboard &&
        leaderboard.length > 0 && (
          <>
            {/* Dark Crimson 'Your Team' Hero Card */}
            <Card variant="dark" hero style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <Badge label="YOUR TEAM GARAGE" variant="accent" />
                {userTeamEntry && userTeamEntry.delta !== 0 && (
                  <DeltaBadge delta={userTeamEntry.delta} />
                )}
              </View>

              <Text style={styles.heroTeamName} numberOfLines={1}>
                {userTeamName || (userTeamEntry ? userTeamEntry.team_name : 'Team Not Assigned')}
              </Text>

              <View style={styles.heroScoreRow}>
                <View>
                  <Text style={styles.heroMetaLabel}>POSITION</Text>
                  <Text style={styles.heroRankValue}>
                    {userTeamEntry ? `P${String(userTeamEntry.rank).padStart(2, '0')}` : '—'}
                  </Text>
                </View>

                <View style={styles.heroScoreBox}>
                  <Text style={styles.heroMetaLabel}>TOTAL TELEMETRY</Text>
                  <Text style={styles.heroScoreValue}>
                    {userTeamEntry ? `${userTeamEntry.total.toFixed(1)}` : 'Pending'}
                    {userTeamEntry ? <Text style={styles.heroPtsSuffix}> PTS</Text> : null}
                  </Text>
                </View>
              </View>
            </Card>

            {/* Driver-Style Timing Rows (Inspired by Reference Screen 1) */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={typography.sectionLabel}>TIMING CLASSIFICATION</Text>
                <Text style={styles.timingHint}>PTS · DELTA</Text>
              </View>

              <View style={styles.timingList}>
                {leaderboard.map((item, index) => {
                  const isUserTeam = item.team_id === userTeamId;
                  const isLeader = item.rank === 1;
                  const isLast = index === leaderboard.length - 1;

                  return (
                    <Animated.View
                      key={item.team_id}
                      layout={shouldReduceMotion ? undefined : LinearTransition.duration(300)}
                      style={[
                        styles.timingItemCard,
                        isLeader && styles.leaderRowCard,
                        isUserTeam && styles.userTeamRowCard,
                      ]}
                    >
                      <View style={styles.timingRowInner}>
                        {/* Circular Rank Marker (01 in Racing Red, 02/03 in carbon) */}
                        <View
                          style={[
                            styles.rankBadgeCircle,
                            isLeader && styles.rankBadgeLeader,
                            isUserTeam && !isLeader && styles.rankBadgeUser,
                          ]}
                        >
                          <Text
                            style={[
                              styles.rankBadgeText,
                              (isLeader || isUserTeam) && styles.rankBadgeTextActive,
                            ]}
                          >
                            {String(item.rank).padStart(2, '0')}
                          </Text>
                        </View>

                        {/* Team Details + Stopwatch Score */}
                        <View style={styles.teamInfoCol}>
                          <View style={styles.teamTopMeta}>
                            {item.team_track ? (
                              <Text style={styles.trackText} numberOfLines={1}>
                                {item.team_track}
                              </Text>
                            ) : null}
                            {isUserTeam && <Badge label="YOU" variant="accent" />}
                          </View>

                          <View style={styles.teamTitleRow}>
                            <Text
                              style={[
                                styles.teamNameText,
                                isUserTeam && styles.userTeamAccentText,
                              ]}
                              numberOfLines={1}
                            >
                              {item.team_name}
                            </Text>
                            <DeltaBadge delta={item.delta} />
                          </View>

                          <View style={styles.stopwatchRow}>
                            <StopwatchIcon
                              size={13}
                              color={isLeader || isUserTeam ? colors.accent : colors.muted}
                            />
                            <Text
                              style={[
                                styles.scoreTimingText,
                                (isLeader || isUserTeam) && styles.scoreTimingHighlight,
                              ]}
                            >
                              {item.total.toFixed(1)} pts
                            </Text>
                          </View>
                        </View>
                      </View>

                      {!isLast && (
                        <CrimsonDivider intensity={isLeader || isUserTeam ? 'strong' : 'subtle'} />
                      )}
                    </Animated.View>
                  );
                })}
              </View>
            </View>

            {/* Footer Caption */}
            {latestPublishedAt && (
              <Text style={styles.footerCaption}>
                Synced {formatTime24(latestPublishedAt)} · Live race timing classification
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
    alignItems: 'flex-start',
    marginBottom: spacing[14],
  },
  headerTitles: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[8],
    marginBottom: 4,
  },
  curvedTabsWrapper: {
    marginBottom: spacing[20],
  },
  roundsRow: {
    flexDirection: 'row',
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
    fontFamily: fontFamilies.racing,
    fontSize: 19,
    lineHeight: 26,
    color: colors.white,
    marginBottom: spacing[14],
  },
  heroScoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: radius.small,
    padding: spacing[14],
  },
  heroMetaLabel: {
    ...typography.caption,
    fontSize: 10,
    color: colors.darkText,
    letterSpacing: 1,
    marginBottom: spacing[4],
  },
  heroRankValue: {
    fontFamily: fontFamilies.racing,
    fontSize: 26,
    lineHeight: 32,
    color: colors.white,
  },
  heroScoreBox: {
    alignItems: 'flex-end',
  },
  heroScoreValue: {
    fontFamily: fontFamilies.racing,
    fontSize: 22,
    lineHeight: 28,
    color: colors.white,
  },
  heroPtsSuffix: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: colors.muted,
  },
  section: {
    marginBottom: spacing[16],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[10],
  },
  timingHint: {
    fontFamily: fontFamilies.medium,
    fontSize: 10,
    color: colors.muted,
    letterSpacing: 0.8,
  },
  timingList: {
    gap: spacing[8],
  },
  timingItemCard: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  leaderRowCard: {
    backgroundColor: '#1B1115',
    borderColor: 'rgba(255, 24, 1, 0.25)',
  },
  userTeamRowCard: {
    backgroundColor: 'rgba(255, 24, 1, 0.10)',
    borderColor: colors.accentBorder,
  },
  timingRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[14],
    gap: spacing[14],
  },
  rankBadgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeLeader: {
    backgroundColor: colors.accent,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  rankBadgeUser: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(255, 24, 1, 0.2)',
  },
  rankBadgeText: {
    fontFamily: fontFamilies.racing,
    fontSize: 14,
    color: colors.muted,
  },
  rankBadgeTextActive: {
    color: colors.white,
  },
  teamInfoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  teamTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
    marginBottom: 2,
  },
  trackText: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 11,
  },
  teamTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[8],
  },
  teamNameText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 15,
    color: colors.white,
    flex: 1,
  },
  userTeamAccentText: {
    color: '#FF5C4D',
  },
  stopwatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  scoreTimingText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.darkText,
    fontVariant: ['tabular-nums'],
  },
  scoreTimingHighlight: {
    color: colors.white,
    fontFamily: fontFamilies.semiBold,
  },
  footerCaption: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[12],
    marginBottom: spacing[16],
  },
  mb20: {
    marginBottom: spacing[20],
  },
});
