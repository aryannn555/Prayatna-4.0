import React from 'react';
import {
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, layout, radius, spacing, typography } from '@/theme';
import { Badge, Button, ShareIcon, XIcon } from '@/components';
import type { ProblemStatement } from '../api/useProblemStatements';

export interface ProblemDetailSheetProps {
  statement: ProblemStatement | null;
  visible: boolean;
  onClose: () => void;
  testID?: string;
}

export function ProblemDetailSheet({
  statement,
  visible,
  onClose,
  testID,
}: ProblemDetailSheetProps) {
  if (!statement) {
    return null;
  }

  const handleShare = async () => {
    try {
      await Share.share({
        title: `[${statement.code}] ${statement.title}`,
        message: `[${statement.code}] ${statement.title}\nTrack: ${
          statement.track ?? 'General'
        }\n\n${statement.description}\n\n— Prayatna 4.0`,
      });
    } catch (err) {
      console.warn('Share error:', err);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      testID={testID}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={styles.dismissOverlay}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel="Dismiss sheet"
        />
        <View style={styles.sheetContainer}>
          <View style={styles.dragHandle} />

          {/* Top Bar: Badges and Close button */}
          <View style={styles.topBar}>
            <View style={styles.badgeRow}>
              <Badge label={statement.code} variant="accent" />
              {statement.track ? (
                <Badge label={statement.track} variant="neutral" />
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close details"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <XIcon size={20} color={colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Scrollable Content */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>{statement.title}</Text>

            <View style={styles.separator} />

            <Text style={styles.sectionHeading}>DESCRIPTION</Text>
            <Text style={styles.description}>{statement.description}</Text>
          </ScrollView>

          {/* Bottom Actions */}
          <View style={styles.actionsContainer}>
            <Button
              title="Share Problem"
              onPress={handleShare}
              variant="primary"
              icon={<ShareIcon size={18} color={colors.card} />}
              testID="share-problem-button"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 16, 32, 0.45)',
    justifyContent: 'flex-end',
  },
  dismissOverlay: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    paddingTop: spacing[12],
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing[24],
    maxHeight: '85%',
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    alignSelf: 'center',
    marginBottom: spacing[12],
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[16],
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  closeButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: layout.minTouchTarget / 2,
    backgroundColor: colors.bg,
  },
  scrollView: {
    maxHeight: 380,
  },
  scrollContent: {
    paddingBottom: spacing[16],
  },
  title: {
    ...typography.h2,
    color: colors.ink,
    marginBottom: spacing[12],
  },
  separator: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing[12],
  },
  sectionHeading: {
    ...typography.eyebrow,
    color: colors.muted,
    marginBottom: spacing[8],
  },
  description: {
    ...typography.body,
    color: colors.ink,
    lineHeight: 22,
  },
  actionsContainer: {
    paddingTop: spacing[16],
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
});
