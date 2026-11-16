import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  type LayoutChangeEvent,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import {
  Screen,
  Chip,
  Badge,
  Card,
  SkeletonCard,
  EmptyState,
  ErrorState,
  PinIcon,
  CalendarIcon,
} from '@/components';
import { useEvents, useNow, type EventRow } from '@/features/schedule';
import { formatTime24, formatTimeRange } from '@/lib/time';
import { EventDetailSheet } from '@/features/schedule/components/EventDetailSheet';

export default function ScheduleScreen() {
  const { data: events, isLoading, isError, refetch, isRefetching } = useEvents();
  const now = useNow(30_000);
  const nowMs = now.getTime();

  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const eventPositions = useRef<Record<string, number>>({});

  // Compute available days from data
  const availableDays = useMemo(() => {
    if (!events || events.length === 0) return [1];
    const daysSet = new Set<number>();
    events.forEach((e) => daysSet.add(e.day));
    return Array.from(daysSet).sort((a, b) => a - b);
  }, [events]);

  // Determine initial day based on active or upcoming event without effect setState
  const [activeTabDay, setActiveTabDay] = useState<number | null>(null);

  const defaultDay = useMemo(() => {
    if (!events || events.length === 0) return 1;
    const activeOrUpcoming = events.find((e) => new Date(e.ends_at).getTime() >= nowMs);
    return activeOrUpcoming?.day ?? (events[0]?.day || 1);
  }, [events, nowMs]);

  const selectedDay = activeTabDay ?? defaultDay;

  // Filter events for selected day
  const filteredEvents = useMemo(() => {
    if (!events) return [];
    return events.filter((e) => e.day === selectedDay);
  }, [events, selectedDay]);

  // Find active event id
  const currentEventId = useMemo(() => {
    if (!events) return null;
    const active = events.find((e) => {
      const s = new Date(e.starts_at).getTime();
      const end = new Date(e.ends_at).getTime();
      return nowMs >= s && nowMs <= end;
    });
    return active?.id ?? null;
  }, [events, nowMs]);

  // Auto-scroll to active event
  useEffect(() => {
    if (currentEventId && eventPositions.current[currentEventId] !== undefined) {
      const y = Math.max(0, eventPositions.current[currentEventId] - 80);
      scrollRef.current?.scrollTo({ y, animated: true });
    }
  }, [currentEventId, filteredEvents]);

  // Modal detail sheet
  const [selectedEvent, setSelectedEvent] = useState<EventRow | null>(null);

  return (
    <Screen
      refreshing={isRefetching}
      onRefresh={refetch}
      testID="schedule-screen"
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={typography.eyebrow}>EVENT TIMELINE</Text>
        <Text style={typography.screenTitle}>Schedule</Text>
      </View>

      {/* Day Selector Chips */}
      {availableDays.length > 1 && (
        <View style={styles.chipsRow}>
          {availableDays.map((d) => (
            <Chip
              key={d}
              label={`Day ${d}`}
              active={selectedDay === d}
              onPress={() => setActiveTabDay(d)}
              icon={<CalendarIcon size={16} color={selectedDay === d ? colors.card : colors.ink} />}
            />
          ))}
        </View>
      )}

      {/* Loading Skeletons */}
      {isLoading && (
        <View style={styles.loadingContainer}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      )}

      {/* Error State */}
      {isError && (
        <ErrorState
          title="Could not load schedule"
          message="Failed to fetch event timeline. Please check your connection."
          onRetry={refetch}
        />
      )}

      {/* Empty State */}
      {!isLoading && !isError && filteredEvents.length === 0 && (
        <EmptyState
          title="Schedule Not Published Yet"
          description="The organizers haven't published the agenda for this day yet. Check back soon!"
          icon={<CalendarIcon size={32} color={colors.muted} />}
          actionTitle="Refresh Schedule"
          onAction={() => void refetch()}
        />
      )}

      {/* Vertical Timeline */}
      {!isLoading && !isError && filteredEvents.length > 0 && (
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.timelineContent}
        >
          {filteredEvents.map((item, index) => {
            const startMs = new Date(item.starts_at).getTime();
            const endMs = new Date(item.ends_at).getTime();
            const isPast = nowMs > endMs;
            const isNow = nowMs >= startMs && nowMs <= endMs;
            const isLast = index === filteredEvents.length - 1;

            return (
              <View
                key={item.id}
                style={styles.timelineRow}
                onLayout={(e: LayoutChangeEvent) => {
                  eventPositions.current[item.id] = e.nativeEvent.layout.y;
                }}
              >
                {/* Left Column: Time & Timeline Indicator */}
                <View style={styles.timeColumn}>
                  <Text
                    style={[
                      styles.timeText,
                      isPast && styles.textMuted,
                      isNow && styles.timeTextNow,
                    ]}
                  >
                    {formatTime24(item.starts_at)}
                  </Text>
                  <Text
                    style={[
                      styles.timeSubText,
                      isPast && styles.textMuted,
                    ]}
                  >
                    {formatTime24(item.ends_at)}
                  </Text>
                </View>

                {/* Vertical Axis Dot and Line */}
                <View style={styles.axisContainer}>
                  <View
                    style={[
                      styles.axisDot,
                      isPast && styles.dotPast,
                      isNow && styles.dotNow,
                    ]}
                  >
                    {isNow && <View style={styles.dotNowInner} />}
                  </View>
                  {!isLast && (
                    <View
                      style={[
                        styles.axisLine,
                        isPast && styles.linePast,
                      ]}
                    />
                  )}
                </View>

                {/* Right Column: Event Card */}
                <View style={styles.eventCardWrapper}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setSelectedEvent(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`View details for ${item.title}`}
                  >
                    <Card
                      style={[
                        styles.card,
                        isNow && styles.cardNow,
                        isPast && styles.cardPast,
                      ]}
                    >
                      <View style={styles.cardHeader}>
                        <View style={styles.badgeGroup}>
                          {isNow && <Badge label="NOW" variant="accent" />}
                          <Badge
                            label={item.kind.toUpperCase()}
                            variant={item.kind === 'hacking' ? 'success' : item.kind === 'judging' ? 'warning' : 'neutral'}
                          />
                        </View>
                      </View>

                      <Text
                        style={[
                          typography.cardTitle,
                          styles.cardTitle,
                          isPast && styles.textMuted,
                          isNow && styles.cardTitleNow,
                        ]}
                      >
                        {item.title}
                      </Text>

                      <View style={styles.cardFooter}>
                        <Text style={[typography.caption, isPast && styles.textMuted]}>
                          {formatTimeRange(item.starts_at, item.ends_at)}
                        </Text>
                        {item.location && (
                          <View style={styles.locationTag}>
                            <PinIcon
                              size={12}
                              color={isPast ? colors.muted : isNow ? colors.accent : colors.muted}
                            />
                            <Text
                              style={[
                                styles.locationText,
                                isPast && styles.textMuted,
                                isNow && styles.locationTextNow,
                              ]}
                              numberOfLines={1}
                            >
                              {item.location}
                            </Text>
                          </View>
                        )}
                      </View>
                    </Card>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Event Details Bottom Sheet */}
      <EventDetailSheet
        visible={selectedEvent !== null}
        event={selectedEvent}
        isNow={selectedEvent?.id === currentEventId}
        onClose={() => setSelectedEvent(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing[16],
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing[8],
    marginBottom: spacing[20],
  },
  loadingContainer: {
    gap: spacing[12],
  },
  timelineContent: {
    paddingBottom: spacing[24],
  },
  timelineRow: {
    flexDirection: 'row',
    minHeight: 84,
  },
  timeColumn: {
    width: 48,
    alignItems: 'flex-end',
    paddingTop: 2,
    marginRight: spacing[10],
  },
  timeText: {
    ...typography.captionMedium,
    color: colors.ink,
    fontSize: 13,
  },
  timeTextNow: {
    color: colors.accent,
    fontFamily: 'Inter_700Bold',
  },
  timeSubText: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  axisContainer: {
    width: 20,
    alignItems: 'center',
  },
  axisDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.muted,
    zIndex: 2,
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotPast: {
    borderColor: colors.line,
    backgroundColor: colors.line,
  },
  dotNow: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
    width: 16,
    height: 16,
    borderRadius: 8,
    marginTop: 2,
  },
  dotNowInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  axisLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.line,
    marginVertical: 2,
  },
  linePast: {
    backgroundColor: colors.line,
  },
  eventCardWrapper: {
    flex: 1,
    paddingLeft: spacing[12],
    paddingBottom: spacing[16],
  },
  card: {
    padding: spacing[14],
  },
  cardNow: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: colors.card,
  },
  cardPast: {
    opacity: 0.65,
    backgroundColor: colors.bg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[4],
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: spacing[8],
  },
  cardTitle: {
    color: colors.ink,
    marginBottom: spacing[4],
  },
  cardTitleNow: {
    color: colors.accent,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[4],
  },
  locationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    maxWidth: 130,
  },
  locationText: {
    ...typography.caption,
    color: colors.muted,
  },
  locationTextNow: {
    color: colors.accent,
  },
  textMuted: {
    color: colors.muted,
  },
});
