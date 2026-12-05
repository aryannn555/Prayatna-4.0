import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Switch,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography, layout, fontFamilies } from '@/theme';
import { CrimsonDivider } from './CrimsonDivider';
import {
  UserIcon,
  LogOutIcon,
  BellIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  CheckCircleIcon,
  CircleIcon,
  AlertCircleIcon,
  ChevronRightIcon,
} from './icons';
import { Badge } from './Badge';
import { Button } from './Button';
import {
  isPushNotificationsEnabled,
  setPushNotificationsEnabled,
} from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import { checkPasswordRules } from '@/features/auth/utils/passwordRules';

export interface SeatingInfo {
  labNo: string;
  floor: string;
  block: string;
}

export interface ProfileSheetProps {
  visible: boolean;
  onClose: () => void;
  onSignOut: () => Promise<void> | void;
  userId?: string;
  name?: string | null;
  email?: string | null;
  teamName?: string | null;
  teamTrack?: string | null;
  seating?: SeatingInfo | null;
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
  teamTrack,
  seating,
  busName,
  role = 'participant',
  loading = false,
}: ProfileSheetProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [togglingPush, setTogglingPush] = useState(false);

  // Password Change state
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      void isPushNotificationsEnabled().then(setPushEnabled);
    }
  }, [visible]);

  const handleClose = () => {
    setShowPasswordChange(false);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
    setPasswordSuccess(null);
    onClose();
  };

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
    handleClose();
  };

  const rules = checkPasswordRules(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmitPassword = rules.allValid && passwordsMatch && !updatingPassword;

  const handleUpdatePassword = async () => {
    if (!canSubmitPassword) {
      setPasswordError('Please satisfy all password criteria before updating.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setUpdatingPassword(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    try {
      const { error: authErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (authErr) throw new Error(authErr.message);

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPasswordSuccess('Password successfully updated!');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setShowPasswordChange(false);
        setPasswordSuccess(null);
      }, 2000);
    } catch (err: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg =
        err instanceof Error ? err.message : 'Failed to update password. Please try again.';
      setPasswordError(msg);
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={handleClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetWrapper}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.sheetContainer}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Pull Handle */}
            <View style={styles.handle} />
            <CrimsonDivider intensity="strong" style={{ marginBottom: spacing[12] }} />

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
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

              {/* Team & Seating Allocation Card */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeaderTitle}>TEAM & LAB SEATING</Text>
                {loading ? (
                  <ActivityIndicator color={colors.accent} size="small" />
                ) : (
                  <>
                    <View style={styles.detailRow}>
                      <Text style={typography.caption}>Assigned Team</Text>
                      <View style={styles.teamBadgeRow}>
                        <Text style={typography.bodyMedium}>
                          {teamName || 'Not Assigned'}
                        </Text>
                        {teamTrack && <Badge label={teamTrack} variant="neutral" />}
                      </View>
                    </View>

                    <View style={styles.divider} />

                    {/* Structured Lab Seating Grid */}
                    {seating ? (
                    <View style={styles.seatingRow}>
                      <View style={styles.seatingCell}>
                        <Text style={styles.seatingCellLabel}>LAB NO.</Text>
                        <Text style={styles.seatingCellValue} numberOfLines={1} adjustsFontSizeToFit>
                          {seating.labNo}
                        </Text>
                      </View>
                      <View style={styles.verticalDivider} />
                      <View style={styles.seatingCell}>
                        <Text style={styles.seatingCellLabel}>FLOOR</Text>
                        <Text style={styles.seatingCellValue} numberOfLines={1} adjustsFontSizeToFit>
                          {seating.floor}
                        </Text>
                      </View>
                      <View style={styles.verticalDivider} />
                      <View style={styles.seatingCell}>
                        <Text style={styles.seatingCellLabel}>BLOCK</Text>
                        <Text style={styles.seatingCellValue} numberOfLines={1} adjustsFontSizeToFit>
                          {seating.block}
                        </Text>
                      </View>
                    </View>
                    ) : (
                      <View style={styles.detailRow}>
                        <Text style={typography.caption}>Seating Allocation</Text>
                        <Text style={[typography.caption, { color: colors.muted }]}>
                          Pending setup by coordinators
                        </Text>
                      </View>
                    )}

                    <View style={styles.divider} />

                    <View style={styles.detailRow}>
                      <Text style={typography.caption}>Campus Shuttle</Text>
                      <Text style={typography.bodyMedium}>
                        {busName || 'Self Commute'}
                      </Text>
                    </View>
                  </>
                )}
              </View>

              {/* Preferences & Notifications Card */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeaderTitle}>PREFERENCES</Text>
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
                    thumbColor={colors.white}
                    accessibilityLabel="Toggle push notifications"
                  />
                </View>
              </View>

              {/* Password & Security Section */}
              <View style={styles.sectionCard}>
                <TouchableOpacity
                  style={styles.securityHeaderRow}
                  onPress={() => {
                    setShowPasswordChange((prev) => !prev);
                    setPasswordError(null);
                    setPasswordSuccess(null);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.securityTitleRow}>
                    <LockIcon size={16} color={colors.accent} />
                    <Text style={styles.sectionHeaderTitle}>CHANGE PASSWORD</Text>
                  </View>
                  <View
                    style={{
                      transform: [{ rotate: showPasswordChange ? '90deg' : '0deg' }],
                    }}
                  >
                    <ChevronRightIcon size={16} color={colors.muted} />
                  </View>
                </TouchableOpacity>

                {showPasswordChange && (
                  <View style={styles.passwordForm}>
                    {passwordSuccess && (
                      <View style={styles.successBox}>
                        <CheckCircleIcon size={16} color={colors.success} />
                        <Text style={styles.successText}>{passwordSuccess}</Text>
                      </View>
                    )}

                    {passwordError && (
                      <View style={styles.errorBox}>
                        <AlertCircleIcon size={16} color={colors.danger} />
                        <Text style={styles.errorText}>{passwordError}</Text>
                      </View>
                    )}

                    {/* New Password Input */}
                    <View style={styles.inputGroup}>
                      <Text style={typography.captionMedium}>New password</Text>
                      <View style={styles.inputWrapper}>
                        <TextInput
                          style={styles.input}
                          placeholder="Min. 8 characters"
                          placeholderTextColor={colors.muted}
                          value={newPassword}
                          onChangeText={(t) => {
                            setNewPassword(t);
                            if (passwordError) setPasswordError(null);
                          }}
                          secureTextEntry={!showNewPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          editable={!updatingPassword}
                        />
                        <TouchableOpacity
                          style={styles.eyeBtn}
                          onPress={() => setShowNewPassword((p) => !p)}
                        >
                          {showNewPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Confirm Password Input */}
                    <View style={styles.inputGroup}>
                      <Text style={typography.captionMedium}>Confirm new password</Text>
                      <View style={styles.inputWrapper}>
                        <TextInput
                          style={styles.input}
                          placeholder="Re-enter password"
                          placeholderTextColor={colors.muted}
                          value={confirmPassword}
                          onChangeText={(t) => {
                            setConfirmPassword(t);
                            if (passwordError) setPasswordError(null);
                          }}
                          secureTextEntry={!showConfirmPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          editable={!updatingPassword}
                        />
                        <TouchableOpacity
                          style={styles.eyeBtn}
                          onPress={() => setShowConfirmPassword((p) => !p)}
                        >
                          {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Rules Checklist */}
                    <View style={styles.rulesList}>
                      <View style={styles.ruleItem}>
                        {rules.minLength ? <CheckCircleIcon size={14} /> : <CircleIcon size={14} />}
                        <Text style={[styles.ruleText, rules.minLength && styles.ruleTextActive]}>
                          At least 8 characters
                        </Text>
                      </View>
                      <View style={styles.ruleItem}>
                        {rules.hasLetter ? <CheckCircleIcon size={14} /> : <CircleIcon size={14} />}
                        <Text style={[styles.ruleText, rules.hasLetter && styles.ruleTextActive]}>
                          Contains a letter
                        </Text>
                      </View>
                      <View style={styles.ruleItem}>
                        {rules.hasNumber ? <CheckCircleIcon size={14} /> : <CircleIcon size={14} />}
                        <Text style={[styles.ruleText, rules.hasNumber && styles.ruleTextActive]}>
                          Contains a number
                        </Text>
                      </View>
                      <View style={styles.ruleItem}>
                        {passwordsMatch ? <CheckCircleIcon size={14} /> : <CircleIcon size={14} />}
                        <Text style={[styles.ruleText, passwordsMatch && styles.ruleTextActive]}>
                          Passwords match
                        </Text>
                      </View>
                    </View>

                    <Button
                      title="Update Password"
                      onPress={handleUpdatePassword}
                      loading={updatingPassword}
                      disabled={!canSubmitPassword}
                      variant="primary"
                      style={styles.updatePasswordBtn}
                    />
                  </View>
                )}
              </View>

              {/* Sign Out Button */}
              <Button
                title="Sign Out"
                onPress={handleSignOut}
                loading={signingOut}
                variant="danger"
                icon={<LogOutIcon size={18} color={colors.white} />}
                style={styles.signOutButton}
              />
            </ScrollView>
          </TouchableOpacity>
        </KeyboardAvoidingView>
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
  sheetWrapper: {
    maxHeight: '90%',
  },
  sheetContainer: {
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
  scrollContent: {
    paddingBottom: spacing[16],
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
    marginBottom: spacing[16],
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
  sectionCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.small,
    padding: spacing[16],
    marginBottom: spacing[12],
    borderWidth: 1,
    borderColor: colors.line,
  },
  sectionHeaderTitle: {
    ...typography.eyebrow,
    color: colors.ink,
    fontSize: 11,
    marginBottom: spacing[8],
    letterSpacing: 0.8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing[10],
  },
  seatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: radius.small,
    paddingVertical: spacing[10],
    paddingHorizontal: spacing[12],
    borderWidth: 1,
    borderColor: colors.line,
  },
  seatingCell: {
    flex: 1,
    alignItems: 'center',
  },
  seatingCellLabel: {
    fontSize: 9,
    fontFamily: typography.caption.fontFamily,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  seatingCellValue: {
    fontSize: 12,
    fontFamily: fontFamilies.racing,
    color: colors.white,
  },
  verticalDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.line,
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
  securityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  securityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  passwordForm: {
    marginTop: spacing[12],
    paddingTop: spacing[12],
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: spacing[10],
  },
  inputGroup: {
    gap: spacing[4],
  },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    height: 40,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.small,
    paddingHorizontal: spacing[12],
    paddingRight: 40,
    fontSize: 14,
    color: colors.ink,
  },
  eyeBtn: {
    position: 'absolute',
    right: 10,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rulesList: {
    backgroundColor: colors.card,
    padding: spacing[10],
    borderRadius: radius.small,
    borderWidth: 1,
    borderColor: colors.line,
    gap: spacing[8],
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  ruleText: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 12,
  },
  ruleTextActive: {
    color: colors.success,
    fontWeight: '600',
  },
  updatePasswordBtn: {
    marginTop: spacing[4],
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    borderWidth: 1,
    padding: spacing[8],
    borderRadius: radius.small,
  },
  successText: {
    ...typography.captionMedium,
    color: colors.success,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
    borderWidth: 1,
    padding: spacing[8],
    borderRadius: radius.small,
  },
  errorText: {
    ...typography.captionMedium,
    color: colors.danger,
    flex: 1,
  },
  signOutButton: {
    marginTop: spacing[4],
    width: '100%',
  },
});
