import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography, fontFamilies } from '@/theme';
import { Card, Badge, PinIcon } from '@/components';
import type { UserBusProfile } from '../api/useBuses';

export interface YourBusCardProps {
  currentBusId: string;
  userBus: UserBusProfile | undefined;
  totalStops?: number;
  testID?: string;
}

/**
 * Displays Shuttle Telemetry stats matching the Circuit screen's wide 2x2 readout layout.
 */
export function YourBusCard({ currentBusId, userBus, totalStops, testID }: YourBusCardProps) {
  if (!userBus?.busId) {
    return (
      <Card variant="default" style={styles.card} testID={testID}>
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>PADDOCK SHUTTLE ASSIGNMENT</Text>
          <Badge label="Not assigned" variant="neutral" />
        </View>
        <Text style={styles.subtext}>
          No shuttle route assigned to your profile. Contact Race Control if you need bus transit.
        </Text>
      </Card>
    );
  }

  const isAssignedToThisBus = userBus.busId === currentBusId;

  if (!isAssignedToThisBus) {
    return (
      <Card variant="default" style={styles.card} testID={testID}>
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>YOUR ASSIGNED ROUTE</Text>
          <Badge label="Other Route" variant="neutral" />
        </View>
        <Text style={styles.busTitle}>
          {userBus.busName ?? 'Shuttle assigned'}
        </Text>
        <Text style={styles.subtext}>
          You are assigned to {userBus.busName ?? 'another route'}. Switch tabs above to view your boarding stop.
        </Text>
      </Card>
    );
  }

  return (
    <Card variant="tinted" style={styles.card} testID={testID}>
      <View style={styles.headerRow}>
        <View style={styles.titleWithIcon}>
          <PinIcon size={15} color={colors.accent} />
          <Text style={styles.tintedEyebrow}>YOUR ASSIGNED SHUTTLE</Text>
        </View>
        <Badge label="Assigned" variant="accent" />
      </View>

      <Text style={styles.busTitle}>{userBus.busName ?? 'Shuttle Route'}</Text>

      {/* 2-Column Circuit Telemetry Stats Grid */}
      <View style={styles.statsGrid}>
        <View style={styles.statBlock}>
          <Text style={styles.statLabel}>BOARDING STOP</Text>
          <Text style={styles.statValueText} numberOfLines={1}>
            {userBus.boardingStopName ?? 'Start of Route'}
          </Text>
        </View>

        <View style={styles.statBlockRight}>
          <Text style={styles.statLabel}>DEPARTURE</Text>
          <Text style={styles.statValueRacing}>
            {userBus.departsAt ? userBus.departsAt.slice(0, 5) : '--:--'}
          </Text>
        </View>

        {typeof totalStops === 'number' && totalStops > 0 && (
          <View style={styles.statBlock}>
            <Text style={styles.statLabel}>CIRCUIT STOPS</Text>
            <Text style={styles.statValueRacing}>
              {String(totalStops).padStart(2, '0')}
            </Text>
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing[16],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[8],
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
  },
  eyebrow: {
    ...typography.eyebrow,
    color: colors.muted,
  },
  tintedEyebrow: {
    ...typography.eyebrow,
    color: '#FF5C4D',
  },
  busTitle: {
    fontFamily: fontFamilies.racing,
    color: colors.white,
    fontSize: 18,
    lineHeight: 24,
    marginBottom: spacing[10],
  },
  subtext: {
    ...typography.body,
    color: colors.darkText,
    lineHeight: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[12],
    paddingTop: spacing[10],
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  statBlock: {
    flex: 1,
    minWidth: '45%',
  },
  statBlockRight: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'flex-end',
  },
  statLabel: {
    fontFamily: fontFamilies.semiBold,
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  statValueText: {
    fontFamily: fontFamilies.semiBold,
    color: colors.white,
    fontSize: 14,
  },
  statValueRacing: {
    fontFamily: fontFamilies.racing,
    color: colors.white,
    fontSize: 16,
  },
});
