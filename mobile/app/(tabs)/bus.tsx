import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import {
  Screen,
  Chip,
  CurvedTabs,
  SkeletonCard,
  EmptyState,
  ErrorState,
} from '@/components';
import { useSession } from '@/features/auth';
import { useNow } from '@/features/schedule';
import { useServerClockOffset } from '@/features/problems/api/useProblemStatements';
import { getEstimatedServerTime } from '@/features/problems/utils/countdownCalculations';
import {
  useBuses,
  useBusStops,
  useUserBusProfile,
  useBusAnnouncements,
  RouteMap,
  YourBusCard,
  StopListCard,
  BusDelayBanner,
} from '@/features/bus';

export default function BusScreen() {
  const router = useRouter();
  const { user, mustChangePassword } = useSession();

  // Navigation guard
  useEffect(() => {
    if (mustChangePassword) {
      router.replace('/(auth)/change-password');
    }
  }, [mustChangePassword, router]);

  // Server-synced time
  const { data: serverOffset = 0 } = useServerClockOffset();
  const now = useNow(30_000); // Ticks every 30 seconds for departed status updates
  const serverTime = useMemo(
    () => getEstimatedServerTime(now, serverOffset),
    [now, serverOffset]
  );

  // Queries
  const {
    data: buses = [],
    isLoading: busesLoading,
    isError: busesError,
    refetch: refetchBuses,
    isRefetching: busesRefetching,
  } = useBuses();

  const {
    data: userBus,
    isLoading: userBusLoading,
    refetch: refetchUserBus,
  } = useUserBusProfile(user?.id);

  // Selected bus state
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);

  // Active bus ID resolved with priority: user selected > user assigned bus > first available bus
  const activeBusId = useMemo(() => {
    if (selectedBusId) return selectedBusId;
    if (userBus?.busId && buses.some((b) => b.id === userBus.busId)) {
      return userBus.busId;
    }
    return buses[0]?.id ?? null;
  }, [selectedBusId, userBus?.busId, buses]);

  const {
    data: stops = [],
    isLoading: stopsLoading,
    isError: stopsError,
    refetch: refetchStops,
  } = useBusStops(activeBusId);

  const {
    data: delayAnnouncement,
    refetch: refetchAnnouncements,
  } = useBusAnnouncements(activeBusId);

  const handleRefresh = async () => {
    await Promise.all([
      refetchBuses(),
      refetchUserBus(),
      refetchStops(),
      refetchAnnouncements(),
    ]);
  };

  // Initial loading state
  const isInitialLoading =
    (busesLoading || userBusLoading) && buses.length === 0;

  if (isInitialLoading) {
    return (
      <Screen scrollable>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>PADDOCK SHUTTLE</Text>
          <View style={styles.titleRow}>
            <Text style={styles.screenTitle}>Shuttle</Text>
            <Text style={typography.screenSubtitleLight}>Circuit</Text>
          </View>
        </View>
        <SkeletonCard />
        <SkeletonCard />
      </Screen>
    );
  }

  // Error state
  if (busesError || stopsError) {
    return (
      <Screen scrollable onRefresh={handleRefresh}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>PADDOCK SHUTTLE</Text>
          <View style={styles.titleRow}>
            <Text style={styles.screenTitle}>Shuttle</Text>
            <Text style={typography.screenSubtitleLight}>Circuit</Text>
          </View>
        </View>
        <ErrorState
          title="Could not load bus routes"
          message="Please check your connection and pull to refresh."
          onRetry={handleRefresh}
        />
      </Screen>
    );
  }

  // Empty state when no buses configured
  if (buses.length === 0) {
    return (
      <Screen scrollable onRefresh={handleRefresh}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>PADDOCK SHUTTLE</Text>
          <View style={styles.titleRow}>
            <Text style={styles.screenTitle}>Shuttle</Text>
            <Text style={typography.screenSubtitleLight}>Circuit</Text>
          </View>
        </View>
        <EmptyState
          title="Bus details will be shared soon"
          description="Routes, stops, and schedules are being finalized by organizers."
        />
      </Screen>
    );
  }

  return (
    <Screen
      scrollable
      refreshing={busesRefetching}
      onRefresh={handleRefresh}
      testID="bus-screen"
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.eyebrow}>PADDOCK SHUTTLE</Text>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Shuttle</Text>
          <Text style={typography.screenSubtitleLight}>Circuit</Text>
        </View>
      </View>

      {/* Bus Selector (Curved Tabs when <= 3 routes, scrollable chips otherwise) */}
      <View style={styles.chipsSection}>
        {buses.length <= 3 && activeBusId ? (
          <CurvedTabs
            tabs={buses.map((b) => ({ key: b.id, label: b.name }))}
            activeKey={activeBusId}
            onSelect={(id) => setSelectedBusId(id)}
          />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsContainer}
          >
            {buses.map((bus) => (
              <Chip
                key={bus.id}
                label={bus.name}
                active={bus.id === activeBusId}
                onPress={() => setSelectedBusId(bus.id)}
                testID={`bus-chip-${bus.id}`}
              />
            ))}
          </ScrollView>
        )}
      </View>

      {/* Delay Alert Banner (if announcement within last 3 hours exists) */}
      <BusDelayBanner announcement={delayAnnouncement ?? null} />

      {/* Interactive Equirectangular Route Map ("Circuit" Vector Style) */}
      {stops.length > 0 ? (
        <RouteMap stops={stops} testID="route-map" />
      ) : stopsLoading ? (
        <SkeletonCard />
      ) : null}

      {/* 'Your Bus' Tinted Card */}
      {activeBusId ? (
        <YourBusCard
          currentBusId={activeBusId}
          userBus={userBus}
          totalStops={stops.length}
          testID="your-bus-card"
        />
      ) : null}

      {/* Stop List with Live Departed Timings & Open in Maps */}
      {stops.length > 0 ? (
        <StopListCard
          stops={stops}
          userBoardingStopId={userBus?.boardingStopId ?? null}
          serverTime={serverTime}
          testID="stop-list-card"
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing[12],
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
  chipsSection: {
    marginBottom: spacing[16],
  },
  chipsContainer: {
    flexDirection: 'row',
    gap: spacing[8],
  },
});
