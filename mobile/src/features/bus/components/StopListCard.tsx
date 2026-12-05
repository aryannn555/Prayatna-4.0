import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography, layout } from '@/theme';
import { Card, Badge, NavigationIcon } from '@/components';
import { hasStopDeparted, type BusStop } from '../api/useBuses';

export interface StopListCardProps {
  stops: BusStop[];
  userBoardingStopId: string | null;
  serverTime: Date;
  testID?: string;
}

export function StopListCard({
  stops,
  userBoardingStopId,
  serverTime,
  testID,
}: StopListCardProps) {
  const handleOpenMaps = async (stop: BusStop) => {
    if (stop.latitude === null || stop.longitude === null) return;

    void Haptics.selectionAsync();

    const lat = stop.latitude;
    const lng = stop.longitude;
    const label = encodeURIComponent(stop.name);

    const primaryUrl = Platform.select({
      ios: `maps:0,0?q=${label}&ll=${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${label})`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    });

    try {
      const supported = await Linking.canOpenURL(primaryUrl);
      if (supported) {
        await Linking.openURL(primaryUrl);
      } else {
        await Linking.openURL(
          `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
        );
      }
    } catch {
      await Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
      );
    }
  };

  return (
    <Card variant="default" style={styles.card} testID={testID}>
      <View style={styles.headerRow}>
        <Text style={styles.eyebrow}>ROUTE STOPS</Text>
        <Text style={styles.stopCount}>{stops.length} stops</Text>
      </View>

      <View style={styles.stopsList}>
        {stops.map((stop, index) => {
          const isUserBoarding = stop.id === userBoardingStopId;
          const isDeparted = hasStopDeparted(stop.departs_at, serverTime);
          const isLast = index === stops.length - 1;
          const formattedTime = stop.departs_at ? stop.departs_at.slice(0, 5) : '--:--';

          return (
            <View
              key={stop.id}
              style={[
                styles.stopRow,
                isUserBoarding && styles.userStopRow,
                !isLast && styles.rowBorder,
              ]}
              testID={`stop-row-${stop.id}`}
            >
              {/* Time Column */}
              <View style={styles.timeColumn}>
                <Text
                  style={[
                    styles.timeText,
                    isDeparted && styles.mutedText,
                    isUserBoarding && styles.accentTimeText,
                  ]}
                >
                  {formattedTime}
                </Text>
                {isDeparted ? (
                  <Text style={styles.departedLabel}>Departed</Text>
                ) : null}
              </View>

              {/* Dot & Timeline track */}
              <View style={styles.trackColumn}>
                <View
                  style={[
                    styles.trackDot,
                    isUserBoarding && styles.userTrackDot,
                    isDeparted && styles.departedTrackDot,
                  ]}
                />
              </View>

              {/* Stop Name & Badges */}
              <View style={styles.nameColumn}>
                <View style={styles.nameHeader}>
                  <Text
                    style={[
                      styles.stopName,
                      isDeparted && styles.mutedText,
                      isUserBoarding && styles.userStopName,
                    ]}
                    numberOfLines={1}
                  >
                    {stop.name}
                  </Text>
                  {isUserBoarding ? (
                    <Badge label="Your stop" variant="accent" />
                  ) : null}
                </View>
                <Text style={styles.stopSeq}>Stop {stop.seq}</Text>
              </View>

              {/* Open in Maps Action */}
              {stop.latitude !== null && stop.longitude !== null ? (
                <TouchableOpacity
                  style={styles.mapsButton}
                  onPress={() => void handleOpenMaps(stop)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${stop.name} in Maps`}
                  testID={`open-maps-${stop.id}`}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <NavigationIcon size={18} color={colors.accent} />
                </TouchableOpacity>
              ) : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 0,
    overflow: 'hidden',
    marginBottom: spacing[24],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing[16],
    paddingTop: spacing[16],
    paddingBottom: spacing[8],
  },
  eyebrow: {
    ...typography.eyebrow,
    color: colors.muted,
  },
  stopCount: {
    ...typography.caption,
    color: colors.muted,
  },
  stopsList: {
    paddingBottom: spacing[8],
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[16],
  },
  userStopRow: {
    backgroundColor: colors.accentSoft,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  timeColumn: {
    width: 62,
    alignItems: 'flex-start',
  },
  timeText: {
    ...typography.cardTitle,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  accentTimeText: {
    color: colors.accent,
    fontWeight: '700',
  },
  departedLabel: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 10,
    marginTop: 2,
  },
  trackColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    marginRight: spacing[10],
  },
  trackDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  userTrackDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.white,
  },
  departedTrackDot: {
    backgroundColor: colors.line,
  },
  nameColumn: {
    flex: 1,
    marginRight: spacing[8],
  },
  nameHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  stopName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.ink,
    flexShrink: 1,
  },
  userStopName: {
    color: colors.accent,
    fontWeight: '700',
  },
  stopSeq: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  mutedText: {
    color: colors.muted,
  },
  mapsButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.small,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
