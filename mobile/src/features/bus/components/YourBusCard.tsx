import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { Card, Badge, PinIcon } from '@/components';
import type { UserBusProfile } from '../api/useBuses';

export interface YourBusCardProps {
  currentBusId: string;
  userBus: UserBusProfile | undefined;
  testID?: string;
}

export function YourBusCard({ currentBusId, userBus, testID }: YourBusCardProps) {
  if (!userBus?.busId) {
    return (
      <Card variant="default" style={styles.card} testID={testID}>
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>YOUR BUS ASSIGNMENT</Text>
          <Badge label="Not assigned" variant="neutral" />
        </View>
        <Text style={styles.subtext}>
          No bus route assigned to your profile. Contact organizers if you need bus transit.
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
          {userBus.busName ?? 'Bus assigned'}
        </Text>
        <Text style={styles.subtext}>
          You are assigned to {userBus.busName ?? 'another bus'}. Select its tab above to view your boarding details.
        </Text>
      </Card>
    );
  }

  return (
    <Card variant="tinted" style={styles.card} testID={testID}>
      <View style={styles.headerRow}>
        <View style={styles.titleWithIcon}>
          <PinIcon size={16} color={colors.accent} />
          <Text style={styles.tintedEyebrow}>YOUR BUS</Text>
        </View>
        <Badge label="Assigned" variant="accent" />
      </View>

      <Text style={styles.busTitle}>{userBus.busName ?? 'Bus Route'}</Text>

      <View style={styles.detailsRow}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>BOARDING STOP</Text>
          <Text style={styles.detailValue} numberOfLines={1}>
            {userBus.boardingStopName ?? 'Start of Route'}
          </Text>
        </View>

        {userBus.departsAt ? (
          <View style={styles.detailItemRight}>
            <Text style={styles.detailLabel}>DEPARTURE</Text>
            <Text style={styles.detailValue}>
              {userBus.departsAt.slice(0, 5)}
            </Text>
          </View>
        ) : null}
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
    color: colors.accent,
  },
  busTitle: {
    ...typography.cardTitle,
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: spacing[8],
  },
  subtext: {
    ...typography.body,
    color: colors.muted,
    lineHeight: 20,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[4],
    paddingTop: spacing[8],
    borderTopWidth: 1,
    borderTopColor: colors.accentBorder,
  },
  detailItem: {
    flex: 1,
  },
  detailItemRight: {
    alignItems: 'flex-end',
  },
  detailLabel: {
    ...typography.eyebrow,
    color: colors.muted,
    fontSize: 10,
    marginBottom: spacing[4],
  },
  detailValue: {
    ...typography.cardTitle,
    color: colors.ink,
    fontSize: 14,
  },
});
