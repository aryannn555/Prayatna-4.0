import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography, layout } from '@/theme';
import {
  Button,
  EyeIcon,
  EyeOffIcon,
  CheckCircleIcon,
  CircleIcon,
  AlertCircleIcon,
  CrimsonAtmosphere,
  CrimsonDivider,
} from '@/components';
import { supabase } from '@/lib/supabase';
import { checkPasswordRules } from '@/features/auth/utils/passwordRules';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const rules = checkPasswordRules(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit = rules.allValid && passwordsMatch && !loading;

  const handleReset = async () => {
    if (!canSubmit) {
      setErrorMessage('Please satisfy all password criteria.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new Error(error.message);
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } catch (err: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg = err instanceof Error ? err.message : 'Failed to update password.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <CrimsonAtmosphere height={280} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={typography.eyebrow}>RECOVERY VERIFIED</Text>
          <Text style={[typography.screenTitle, { marginTop: spacing[4] }]}>Reset Password</Text>
          <Text style={[typography.body, { color: colors.muted, marginTop: spacing[4] }]}>
            Choose a strong, memorable password for your account.
          </Text>
          <CrimsonDivider intensity="strong" style={{ marginTop: spacing[14] }} />
        </View>

        {errorMessage && (
          <View style={styles.errorBox}>
            <AlertCircleIcon size={18} color={colors.danger} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        <View style={styles.form}>
          <View style={styles.fieldGroup}>
            <Text style={typography.captionMedium}>New password</Text>
            <View style={styles.passwordInputWrapper}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Enter new password"
                placeholderTextColor={colors.muted}
                value={newPassword}
                onChangeText={(t) => {
                  setNewPassword(t);
                  if (errorMessage) setErrorMessage(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword((p) => !p)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={typography.captionMedium}>Confirm new password</Text>
            <View style={styles.passwordInputWrapper}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Confirm new password"
                placeholderTextColor={colors.muted}
                value={confirmPassword}
                onChangeText={(t) => {
                  setConfirmPassword(t);
                  if (errorMessage) setErrorMessage(null);
                }}
                secureTextEntry={!showConfirm}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowConfirm((p) => !p)}
                accessibilityRole="button"
                accessibilityLabel={showConfirm ? 'Hide password' : 'Show password'}
              >
                {showConfirm ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </TouchableOpacity>
            </View>
          </View>

          {/* Rules list */}
          <View style={styles.checklistCard}>
            <View style={styles.checklistItem}>
              {rules.minLength ? <CheckCircleIcon /> : <CircleIcon />}
              <Text
                style={[
                  styles.checklistLabel,
                  rules.minLength && styles.checklistLabelActive,
                ]}
              >
                At least 8 characters
              </Text>
            </View>
            <View style={styles.checklistItem}>
              {rules.hasLetter ? <CheckCircleIcon /> : <CircleIcon />}
              <Text
                style={[
                  styles.checklistLabel,
                  rules.hasLetter && styles.checklistLabelActive,
                ]}
              >
                Contains a letter
              </Text>
            </View>
            <View style={styles.checklistItem}>
              {rules.hasNumber ? <CheckCircleIcon /> : <CircleIcon />}
              <Text
                style={[
                  styles.checklistLabel,
                  rules.hasNumber && styles.checklistLabelActive,
                ]}
              >
                Contains a number
              </Text>
            </View>
            <View style={styles.checklistItem}>
              {passwordsMatch ? <CheckCircleIcon /> : <CircleIcon />}
              <Text
                style={[
                  styles.checklistLabel,
                  passwordsMatch && styles.checklistLabelActive,
                ]}
              >
                Passwords match
              </Text>
            </View>
          </View>

          <Button
            title="Save Password & Enter App"
            onPress={handleReset}
            loading={loading}
            disabled={!canSubmit}
            variant="primary"
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.topInset + spacing[24],
    paddingBottom: spacing[24],
    justifyContent: 'center',
  },
  header: {
    marginBottom: spacing[24],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.small,
    padding: spacing[12],
    marginBottom: spacing[16],
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    flex: 1,
  },
  form: {
    gap: spacing[16],
  },
  fieldGroup: {
    gap: spacing[8],
  },
  input: {
    height: layout.minTouchTarget,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.small,
    paddingHorizontal: spacing[14],
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: colors.ink,
  },
  passwordInputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 48,
  },
  eyeButton: {
    position: 'absolute',
    right: 0,
    height: layout.minTouchTarget,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: spacing[16],
    gap: spacing[10],
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[10],
  },
  checklistLabel: {
    ...typography.caption,
    color: colors.muted,
  },
  checklistLabelActive: {
    color: colors.ink,
    fontFamily: 'Inter_500Medium',
  },
});
