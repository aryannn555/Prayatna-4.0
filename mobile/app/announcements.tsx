import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography } from '@/theme';
import {
  Screen,
  Card,
  Badge,
  SkeletonCard,
  EmptyState,
  ErrorState,
  BellIcon,
  ChevronRightIcon,
} from '@/components';
import { useAnnouncements, useUnreadAnnouncements } from '@/features/announcements/api/useAnnouncements';
import { formatTimeAgo, formatTime24, formatDateKolkata } from '@/lib/time';

export default function AnnouncementsScreen() {
  const router = useRouter();
  const { data: announcements, isLoading, isError, refetch, isRefetching } = useAnnouncements();
  const { markAsRead } = useUnreadAnnouncements(announcements);

  useEffect(() => {
    void markAsRead();
  }, [markAsRead]);

  return (
    <Screen
      hasTabBar={false}
      refreshing={isRefetching}
      onRefresh={refetch}
      testID="announcements-screen"
    >
      {/* Header with Back Navigation */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <View style={styles.rotatedChevron}>
            <ChevronRightIcon size={20} color={colors.white} />
          </View>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={typography.eyebrow}>RACE CONTROL RADIO</Text>
          <View style={styles.titleRow}>
            <Text style={typography.screenTitle}>Updates</Text>
            <Text style={typography.screenSubtitleLight}>Feed</Text>
          </View>
        </View>
      </View>

      {/* Loading Skeletons */}
      {isLoading && (
        <View style={styles.list}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      )}

      {/* Error State */}
      {isError && (
        <ErrorState
          title="Could not load announcements"
          message="Failed to fetch announcements. Check your network connection and retry."
          onRetry={refetch}
        />
      )}

      {/* Empty State */}
      {!isLoading && !isError && (!announcements || announcements.length === 0) && (
        <EmptyState
          title="No Announcements Yet"
          description="Official updates, schedule shifts, and critical notices from the organizers will appear here in real time."
          icon={<BellIcon size={32} color={colors.muted} />}
          actionTitle="Refresh"
          onAction={() => void refetch()}
        />
      )}

      {/* Announcements List */}
      {!isLoading && !isError && announcements && announcements.length > 0 && (
        <View style={styles.list}>
          {announcements.map((item) => (
            <Card
              key={item.id}
              variant={item.pinned ? 'tinted' : 'default'}
              style={styles.card}
            >
              <View style={styles.cardHeader}>
                <View style={styles.badgeRow}>
                  {item.pinned && (
                    <Badge label="PINNED" variant="accent" />
                  )}
                  <Text style={styles.timeText}>
                    {formatTimeAgo(item.created_at)} · {formatDateKolkata(item.created_at)} {formatTime24(item.created_at)}
                  </Text>
                </View>
              </View>

              <Text style={[typography.cardTitle, styles.title]}>
                {item.title}
              </Text>
              <Text style={[typography.body, styles.body]}>
                {item.body}
              </Text>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    marginBottom: spacing[20],
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotatedChevron: {
    transform: [{ rotate: '180deg' }],
  },
  headerTitles: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[8],
    marginTop: 2,
  },
  list: {
    gap: spacing[12],
    paddingBottom: spacing[24],
  },
  card: {
    padding: spacing[16],
  },
  cardHeader: {
    marginBottom: spacing[8],
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  timeText: {
    ...typography.caption,
    color: colors.muted,
  },
  title: {
    color: colors.white,
    marginBottom: spacing[4],
  },
  body: {
    color: colors.darkText,
    lineHeight: 22,
  },
});
