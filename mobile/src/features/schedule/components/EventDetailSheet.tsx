import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography, layout } from '@/theme';
import { Badge, Button, PinIcon, CalendarIcon } from '@/components';
import { formatTimeRange } from '@/lib/time';
import type { EventRow } from '../api/useEvents';

export interface EventDetailSheetProps {
  visible: boolean;
  event: EventRow | null;
  onClose: () => void;
  isNow?: boolean;
}

export function EventDetailSheet({
  visible,
  event,
  onClose,
  isNow = false,
}: EventDetailSheetProps) {
  if (!event) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.sheet}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View style={styles.badgeRow}>
              {isNow && <Badge label="NOW" variant="accent" />}
              <Badge
                label={event.kind.toUpperCase()}
                variant={event.kind === 'hacking' ? 'success' : event.kind === 'judging' ? 'warning' : 'neutral'}
              />
              <Text style={styles.dayLabel}>Day {event.day}</Text>
            </View>
          </View>

          <Text style={[typography.screenTitle, styles.title]}>
            {event.title}
          </Text>

          <View style={styles.metaCard}>
            <View style={styles.metaRow}>
              <CalendarIcon size={18} color={colors.accent} />
              <Text style={[typography.bodyMedium, styles.metaText]}>
                {formatTimeRange(event.starts_at, event.ends_at)}
              </Text>
            </View>

            {event.location && (
              <View style={styles.metaRow}>
                <PinIcon size={18} color={colors.accent} />
                <Text style={[typography.body, styles.metaText]}>
                  {event.location}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.noticeBox}>
            <Text style={typography.captionMedium}>SCHEDULE NOTICE</Text>
            <Text style={[typography.caption, { color: colors.muted, marginTop: spacing[4] }]}>
              Schedule timings are synced live in Asia/Kolkata timezone. Please be present at the venue 10 minutes prior to session commencement.
            </Text>
          </View>

          <Button
            title="Close"
            variant="secondary"
            onPress={onClose}
            style={styles.closeBtn}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 7, 11, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.cardElevated,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 24, 1, 0.25)',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[12],
    paddingBottom: spacing[24],
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: colors.line,
    borderRadius: radius.pill,
    alignSelf: 'center',
    marginBottom: spacing[16],
  },
  headerRow: {
    marginBottom: spacing[8],
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  dayLabel: {
    ...typography.captionMedium,
    color: colors.muted,
  },
  title: {
    color: colors.ink,
    marginBottom: spacing[16],
  },
  metaCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.small,
    padding: spacing[14],
    gap: spacing[10],
    marginBottom: spacing[16],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  metaText: {
    color: colors.ink,
    flex: 1,
  },
  noticeBox: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.small,
    padding: spacing[12],
    marginBottom: spacing[20],
  },
  closeBtn: {
    width: '100%',
  },
});
