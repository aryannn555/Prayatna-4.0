import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';
import { AlertCircleIcon } from '@/components';
import { formatTimeAgo } from '@/lib/time';
import type { BusAnnouncement } from '../api/useBuses';

export interface BusDelayBannerProps {
  announcement: BusAnnouncement | null;
  testID?: string;
}

export function BusDelayBanner({ announcement, testID }: BusDelayBannerProps) {
  if (!announcement) {
    return null;
  }

  const timeAgo = formatTimeAgo(announcement.created_at);

  return (
    <View style={styles.bannerContainer} testID={testID}>
      <View style={styles.topRow}>
        <View style={styles.iconAndTitle}>
          <AlertCircleIcon size={18} color={colors.warning} />
          <Text style={styles.title} numberOfLines={1}>
            {announcement.title}
          </Text>
        </View>
        <Text style={styles.timeAgo}>{timeAgo}</Text>
      </View>
      <Text style={styles.body}>{announcement.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    borderRadius: radius.card,
    padding: spacing[12],
    marginBottom: spacing[16],
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[4],
  },
  iconAndTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  title: {
    ...typography.cardTitle,
    color: colors.warning,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  timeAgo: {
    ...typography.caption,
    color: colors.warning,
    fontSize: 11,
    marginLeft: spacing[8],
  },
  body: {
    ...typography.body,
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
  },
});
