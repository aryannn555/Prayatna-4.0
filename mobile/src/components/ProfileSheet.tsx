import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { colors, radius, spacing, typography, layout } from '@/theme';
import { UserIcon, LogOutIcon, BellIcon } from './icons';
import { Badge } from './Badge';
import { Button } from './Button';
import {
  isPushNotificationsEnabled,
  setPushNotificationsEnabled,
} from '@/lib/notifications';

export interface ProfileSheetProps {
  visible: boolean;
  onClose: () => void;
  onSignOut: () => Promise<void> | void;
  userId?: string;
  name?: string | null;
  email?: string | null;
  teamName?: string | null;
  busName?: string | null;
  role?: string | null;
  loading?: boolean;
}

export function ProfileSheet({
  visible,
  onClose,
  onSignOut,
  userId,
  name,
  email,
  teamName,
  busName,
  role = 'participant',
  loading = false,
}: ProfileSheetProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [togglingPush, setTogglingPush] = useState(false);

  useEffect(() => {
    if (visible) {
      void isPushNotificationsEnabled().then(setPushEnabled);
    }
  }, [visible]);

  const handleTogglePush = async (value: boolean) => {
    if (!userId || togglingPush) return;
    setTogglingPush(true);
    const active = await setPushNotificationsEnabled(userId, value);
    setPushEnabled(active);
    setTogglingPush(false);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await onSignOut();
    setSigningOut(false);
    onClose();
  };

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
          style={styles.sheetContainer}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Pull Handle */}
          <View style={styles.handle} />

          {/* Header with Avatar */}
          <View style={styles.header}>
            <View style={styles.avatar}>
              <UserIcon size={24} color={colors.accent} />
            </View>
            <View style={styles.headerInfo}>
              <View style={styles.nameRow}>
                <Text style={typography.cardTitle} numberOfLines={1}>
                  {name || 'Participant'}
                </Text>
                <Badge
                  label={role ? role.toUpperCase() : 'PARTICIPANT'}
                  variant="accent"
                />
              </View>
              <Text style={typography.caption} numberOfLines={1}>
                {email || ''}
              </Text>
            </View>
          </View>

          {/* Details Card */}
          <View style={styles.detailsCard}>
            {loading ? (
              <ActivityIndicator color={colors.accent} size="small" />
            ) : (
              <>
                <View style={styles.detailRow}>
                  <Text style={typography.caption}>Assigned Team</Text>
                  <Text style={typography.bodyMedium}>
                    {teamName || 'Not Assigned'}
                  </Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.detailRow}>
                  <Text style={typography.caption}>Campus Shuttle</Text>
                  <Text style={typography.bodyMedium}>
                    {busName || 'Self Commute'}
                  </Text>
                </View>
                <View style={styles.divider} />
                {/* Push Notifications Row */}
                <View style={styles.detailRow}>
                  <View style={styles.pushSettingInfo}>
                    <View style={styles.pushIconLabel}>
                      <BellIcon size={16} color={colors.accent} />
                      <Text style={typography.caption}>Push Notifications</Text>
                    </View>
                    <Text style={styles.pushSubtitle}>
                      {pushEnabled ? 'Alerts active' : 'Alerts paused'}
                    </Text>
                  </View>
                  <Switch
                    value={pushEnabled}
                    onValueChange={handleTogglePush}
                    disabled={togglingPush || !userId}
                    trackColor={{ false: colors.line, true: colors.accent }}
                    thumbColor={colors.card}
                    accessibilityLabel="Toggle push notifications"
                  />
                </View>
              </>
            )}
          </View>

          {/* Sign Out Button */}
          <Button
            title="Sign Out"
            onPress={handleSignOut}
            loading={signingOut}
            variant="danger"
            icon={<LogOutIcon size={18} color={colors.card} />}
            style={styles.signOutButton}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 16, 32, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    borderWidth: 1,
    borderColor: colors.line,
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    marginBottom: spacing[20],
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  detailsCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.small,
    padding: spacing[16],
    marginBottom: spacing[20],
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing[12],
  },
  pushSettingInfo: {
    gap: 2,
  },
  pushIconLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  pushSubtitle: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 11,
    marginLeft: spacing[24],
  },
  signOutButton: {
    width: '100%',
  },
});
