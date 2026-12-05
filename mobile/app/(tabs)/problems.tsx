import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography, layout, fontFamilies } from '@/theme';
import {
  Screen,
  Card,
  Badge,
  Chip,
  CurvedTabs,
  SkeletonCard,
  EmptyState,
  ErrorState,
  LockIcon,
  SearchIcon,
  ChevronRightIcon,
} from '@/components';
import { useSession } from '@/features/auth';
import { useNow } from '@/features/schedule';
import { useIsOffline } from '@/lib/useIsOffline';
import { formatTime24 } from '@/lib/time';
import {
  useProblemStatements,
  useNextReveal,
  useServerClockOffset,
  useZeroRevealPoller,
  scheduleRevealNotification,
  type ProblemStatement,
} from '@/features/problems/api/useProblemStatements';
import {
  getEstimatedServerTime,
  calculateSecondsRemaining,
  splitCountdown,
} from '@/features/problems/utils/countdownCalculations';
import { ProblemDetailSheet } from '@/features/problems/components/ProblemDetailSheet';

export default function ProblemsScreen() {
  const router = useRouter();
  const { mustChangePassword } = useSession();
  const isOffline = useIsOffline();

  // Navigation guard
  useEffect(() => {
    if (mustChangePassword) {
      router.replace('/(auth)/change-password');
    }
  }, [mustChangePassword, router]);

  // Data fetching
  const { data: serverOffset = 0 } = useServerClockOffset();
  const now = useNow(1_000); // 1-second interval for live countdown
  const {
    data: nextReveal,
    isLoading: nextRevealLoading,
    refetch: refetchNextReveal,
  } = useNextReveal();

  const {
    data: statements = [],
    isLoading: statementsLoading,
    isError: statementsError,
    refetch: refetchStatements,
    isRefetching: statementsRefetching,
  } = useProblemStatements();

  // Selected statement for bottom sheet
  const [selectedStatement, setSelectedStatement] = useState<ProblemStatement | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<string>('all');

  // Server-synchronized time calculation
  const estimatedServerTime = useMemo(
    () => getEstimatedServerTime(now, serverOffset),
    [now, serverOffset]
  );

  const nextRevealAt = nextReveal?.nextRevealAt ?? null;

  // Calculate countdown seconds
  const secondsRemaining = useMemo(() => {
    if (!nextRevealAt) return 0;
    return calculateSecondsRemaining(nextRevealAt, estimatedServerTime);
  }, [nextRevealAt, estimatedServerTime]);

  const countdown = useMemo(
    () => splitCountdown(secondsRemaining),
    [secondsRemaining]
  );

  const isLocked = statements.length === 0 && Boolean(nextRevealAt) && secondsRemaining > 0;
  const isAtZero = statements.length === 0 && Boolean(nextRevealAt) && secondsRemaining <= 0;

  // Poll aggressively for 30s once zero is reached to handle propagation lag
  useZeroRevealPoller(isAtZero, statements.length > 0);

  // Schedule notification when nextRevealAt is known
  useEffect(() => {
    if (nextRevealAt) {
      void scheduleRevealNotification(nextRevealAt);
    }
  }, [nextRevealAt]);

  // Haptic feedback trigger on reveal zero
  const hasCelebratedRef = useRef(false);
  useEffect(() => {
    if (isAtZero && !hasCelebratedRef.current) {
      hasCelebratedRef.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (!isAtZero && statements.length === 0) {
      hasCelebratedRef.current = false;
    }
  }, [isAtZero, statements.length]);

  // Extract distinct tracks
  const tracks = useMemo(() => {
    const set = new Set<string>();
    for (const item of statements) {
      if (item.track) {
        set.add(item.track);
      }
    }
    return Array.from(set).sort();
  }, [statements]);

  // Filtered problem statements
  const filteredStatements = useMemo(() => {
    return statements.filter((item) => {
      // Track filter
      if (selectedTrack !== 'all' && item.track !== selectedTrack) {
        return false;
      }
      // Search query filter
      if (searchQuery.trim().length > 0) {
        const query = searchQuery.toLowerCase().trim();
        const inTitle = item.title.toLowerCase().includes(query);
        const inCode = item.code.toLowerCase().includes(query);
        const inDesc = item.description.toLowerCase().includes(query);
        const inTrack = (item.track ?? '').toLowerCase().includes(query);
        return inTitle || inCode || inDesc || inTrack;
      }
      return true;
    });
  }, [statements, selectedTrack, searchQuery]);

  const handleRefresh = async () => {
    await Promise.all([refetchStatements(), refetchNextReveal()]);
  };

  // Error state
  if (statementsError) {
    return (
      <Screen scrollable refreshing={statementsRefetching} onRefresh={handleRefresh}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>TECHNICAL REGULATIONS</Text>
          <View style={styles.titleRow}>
            <Text style={styles.screenTitle}>Problems</Text>
            <Text style={typography.screenSubtitleLight}>SPEC</Text>
          </View>
        </View>
        <ErrorState
          title="Could not load problem statements"
          message="Please check your connection and pull to refresh."
          onRetry={handleRefresh}
        />
      </Screen>
    );
  }

  // Initial loading state before either statements or nextReveal arrive
  const isInitialLoading = statementsLoading && nextRevealLoading && statements.length === 0;
  if (isInitialLoading) {
    return (
      <Screen scrollable>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>TECHNICAL REGULATIONS</Text>
          <View style={styles.titleRow}>
            <Text style={styles.screenTitle}>Problems</Text>
            <Text style={typography.screenSubtitleLight}>SPEC</Text>
          </View>
        </View>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </Screen>
    );
  }

  return (
    <Screen
      scrollable
      refreshing={statementsRefetching}
      onRefresh={handleRefresh}
      testID="problems-screen"
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>TECHNICAL REGULATIONS</Text>
            <View style={styles.titleRow}>
              <Text style={styles.screenTitle}>Problems</Text>
              <Text style={typography.screenSubtitleLight}>SPEC</Text>
            </View>
          </View>
          {isOffline ? (
            <Badge label="Saved offline" variant="neutral" testID="offline-badge" />
          ) : null}
        </View>
      </View>

      {/* LOCKED COUNTDOWN STATE */}
      {isLocked ? (
        <Animated.View entering={FadeIn.duration(400)} style={styles.lockedContainer}>
          <Card variant="dark" hero style={styles.heroDarkCard} testID="locked-hero-card">
            <View style={styles.lockIconCircle}>
              <LockIcon size={24} color={colors.darkFill} testID="lock-icon" />
            </View>

            <Text style={styles.unlockTitle}>
              {nextRevealAt
                ? `Statements unlock at ${formatTime24(nextRevealAt)}`
                : 'Statements unlock soon'}
            </Text>

            <Text style={styles.unlockHelper}>
              Problem statements will be revealed simultaneously across all tracks. Stay tuned!
            </Text>

            {/* 3 Countdown Tiles */}
            <View style={styles.tilesRow}>
              <View style={styles.countdownTile} testID="countdown-tile-hours">
                <Text style={styles.tileNumber}>{countdown.formattedHours}</Text>
                <Text style={styles.tileLabel}>HOURS</Text>
              </View>

              <View style={styles.countdownTile} testID="countdown-tile-minutes">
                <Text style={styles.tileNumber}>{countdown.formattedMinutes}</Text>
                <Text style={styles.tileLabel}>MINUTES</Text>
              </View>

              <View style={styles.countdownTile} testID="countdown-tile-seconds">
                <Text style={styles.tileNumber}>{countdown.formattedSeconds}</Text>
                <Text style={styles.tileLabel}>SECONDS</Text>
              </View>
            </View>
          </Card>

          {/* Skeleton Preview Section */}
          <View style={styles.previewSection}>
            <Text style={styles.sectionLabel}>WHAT YOU WILL SEE</Text>
            <SkeletonCard />
            <SkeletonCard />
            <Text style={styles.offlineCaption}>
              Saved on your phone after unlock, so they work offline
            </Text>
          </View>
        </Animated.View>
      ) : isAtZero ? (
        /* CELEBRATORY ZERO SYNC STATE */
        <Animated.View entering={FadeIn.duration(400)} style={styles.zeroSyncContainer}>
          <Card variant="tinted" hero style={styles.zeroSyncCard}>
            <Text style={styles.zeroSyncTitle}>Unlocking Statements...</Text>
            <Text style={styles.zeroSyncSubtitle}>
              Hang tight! Loading the official challenges from organizers.
            </Text>
          </Card>
          <View style={styles.previewSection}>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        </Animated.View>
      ) : statements.length === 0 ? (
        /* EMPTY STATE (No upcoming reveal and no statements) */
        <EmptyState
          title="No problem statements yet"
          description="Organizers have not published problem statements yet. Check back soon!"
        />
      ) : (
        /* UNLOCKED PROBLEM STATEMENTS LIST */
        <Animated.View entering={FadeIn.duration(400)} style={styles.unlockedContainer}>
          {/* Search bar and track filters if count > 6 */}
          {statements.length > 6 ? (
            <View style={styles.filterSection}>
              <View style={styles.searchContainer}>
                <SearchIcon size={18} color={colors.muted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search statements..."
                  placeholderTextColor={colors.muted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCapitalize="none"
                  autoCorrect={false}
                  clearButtonMode="while-editing"
                  testID="problem-search-input"
                />
              </View>

              {tracks.length > 0 && tracks.length <= 2 ? (
                <CurvedTabs
                  tabs={[
                    { key: 'all', label: 'All Tracks' },
                    ...tracks.map((track) => ({ key: track, label: track })),
                  ]}
                  activeKey={selectedTrack}
                  onSelect={(key) => setSelectedTrack(key)}
                />
              ) : tracks.length > 2 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsContainer}
                >
                  <Chip
                    label="All Tracks"
                    active={selectedTrack === 'all'}
                    onPress={() => setSelectedTrack('all')}
                    testID="track-chip-all"
                  />
                  {tracks.map((track) => (
                    <Chip
                      key={track}
                      label={track}
                      active={selectedTrack === track}
                      onPress={() => setSelectedTrack(track)}
                      testID={`track-chip-${track}`}
                    />
                  ))}
                </ScrollView>
              ) : null}
            </View>
          ) : null}

          {/* Filtered empty state */}
          {filteredStatements.length === 0 ? (
            <EmptyState
              title="No statements found"
              description="No problem statements match your search or filter."
            />
          ) : (
            filteredStatements.map((item) => (
              <Animated.View
                key={item.id}
                layout={LinearTransition.duration(300)}
                style={styles.statementCardWrapper}
              >
                <Card
                  onPress={() => setSelectedStatement(item)}
                  style={styles.statementCard}
                  testID={`problem-card-${item.code}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Problem ${item.code}: ${item.title}`}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.badgeGroup}>
                      <Badge label={item.code} variant="accent" />
                      {item.track ? (
                        <Badge label={item.track} variant="neutral" />
                      ) : null}
                    </View>
                    <ChevronRightIcon size={18} color={colors.muted} />
                  </View>

                  <Text style={styles.statementTitle}>{item.title}</Text>
                  <Text style={styles.statementPreview} numberOfLines={2}>
                    {item.description}
                  </Text>
                </Card>
              </Animated.View>
            ))
          )}

          {/* Persisted offline reminder caption */}
          <Text style={styles.bottomOfflineCaption}>
            Saved on your phone for offline reference during hacking.
          </Text>
        </Animated.View>
      )}

      {/* Detail Bottom Sheet */}
      <ProblemDetailSheet
        statement={selectedStatement}
        visible={selectedStatement !== null}
        onClose={() => setSelectedStatement(null)}
        testID="problem-detail-sheet"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing[20],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[8],
    marginTop: 2,
  },
  eyebrow: {
    ...typography.eyebrow,
    color: colors.accent,
    marginBottom: spacing[4],
  },
  screenTitle: {
    ...typography.screenTitle,
    color: colors.white,
  },
  lockedContainer: {
    gap: spacing[24],
  },
  heroDarkCard: {
    alignItems: 'center',
    paddingVertical: spacing[24],
    paddingHorizontal: spacing[16],
  },
  lockIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[16],
  },
  unlockTitle: {
    ...typography.cardTitle,
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing[8],
  },
  unlockHelper: {
    ...typography.caption,
    color: colors.darkText,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: spacing[12],
    marginBottom: spacing[20],
  },
  tilesRow: {
    flexDirection: 'row',
    width: '100%',
    gap: spacing[10],
    justifyContent: 'space-between',
  },
  countdownTile: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255, 24, 1, 0.25)',
    borderRadius: radius.small,
    paddingVertical: spacing[12],
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileNumber: {
    fontFamily: fontFamilies.racing,
    fontSize: 22,
    lineHeight: 28,
    color: colors.white,
  },
  tileLabel: {
    ...typography.caption,
    color: colors.darkText,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.7,
    marginTop: spacing[4],
  },
  previewSection: {
    marginTop: spacing[8],
  },
  sectionLabel: {
    ...typography.eyebrow,
    color: colors.muted,
    marginBottom: spacing[12],
  },
  offlineCaption: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[8],
  },
  zeroSyncContainer: {
    gap: spacing[20],
  },
  zeroSyncCard: {
    alignItems: 'center',
    paddingVertical: spacing[20],
    paddingHorizontal: spacing[16],
  },
  zeroSyncTitle: {
    ...typography.cardTitle,
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: spacing[8],
  },
  zeroSyncSubtitle: {
    ...typography.body,
    color: colors.darkText,
    textAlign: 'center',
  },
  unlockedContainer: {
    paddingBottom: spacing[16],
  },
  filterSection: {
    marginBottom: spacing[16],
    gap: spacing[12],
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.small,
    height: layout.minTouchTarget,
    paddingHorizontal: spacing[12],
    gap: spacing[8],
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.ink,
    height: '100%',
  },
  chipsContainer: {
    flexDirection: 'row',
    gap: spacing[8],
    paddingVertical: spacing[4],
  },
  statementCardWrapper: {
    marginBottom: spacing[12],
  },
  statementCard: {
    padding: spacing[16],
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[10],
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: spacing[8],
    alignItems: 'center',
  },
  statementTitle: {
    ...typography.cardTitle,
    color: colors.ink,
    marginBottom: spacing[8],
  },
  statementPreview: {
    ...typography.body,
    color: colors.muted,
    lineHeight: 20,
  },
  bottomOfflineCaption: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[16],
  },
});
