import React from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography, layout } from '@/theme';
import { BellIcon } from './icons';
import { Button } from './Button';
import { registerPushToken, markNotificationPromptDismissed } from '@/lib/notifications';

export interface NotificationPromptModalProps {
  visible: boolean;
  userId: string;
  onClose: () => void;
}

export function NotificationPromptModal({
  visible,
  userId,
  onClose,
}: NotificationPromptModalProps) {
  const [loading, setLoading] = React.useState(false);

  const handleEnable = async () => {
    setLoading(true);
    await registerPushToken(userId);
    await markNotificationPromptDismissed();
    setLoading(false);
    onClose();
  };

  const handleDismiss = async () => {
    await markNotificationPromptDismissed();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <BellIcon size={28} color={colors.accent} />
          </View>

          <Text style={typography.screenTitle}>Stay Updated</Text>
          <Text style={styles.description}>
            Prayatna is a fast-paced hackathon. Enable push notifications so you don&apos;t miss:
          </Text>

          <View style={styles.benefitList}>
            <Text style={styles.benefitItem}>• Live round announcements & problem releases</Text>
            <Text style={styles.benefitItem}>• Mentor review calls & judging schedule</Text>
            <Text style={styles.benefitItem}>• Campus shuttle departure alerts</Text>
          </View>

          <View style={styles.buttonGroup}>
            <Button
              title="Enable Notifications"
              onPress={handleEnable}
              loading={loading}
              variant="primary"
            />
            <Button
              title="Maybe Later"
              onPress={handleDismiss}
              variant="ghost"
              disabled={loading}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 7, 10, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: layout.screenPadding,
  },
  card: {
    width: '100%',
    backgroundColor: colors.cardElevated,
    borderRadius: radius.hero,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: spacing[24],
    alignItems: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[16],
  },
  description: {
    ...typography.body,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[8],
    marginBottom: spacing[16],
  },
  benefitList: {
    width: '100%',
    backgroundColor: colors.bg,
    borderRadius: radius.small,
    padding: spacing[14],
    gap: spacing[8],
    marginBottom: spacing[20],
  },
  benefitItem: {
    ...typography.captionMedium,
    color: colors.ink,
  },
  buttonGroup: {
    width: '100%',
    gap: spacing[8],
  },
});
