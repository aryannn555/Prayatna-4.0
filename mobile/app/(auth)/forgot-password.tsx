import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography, layout } from '@/theme';
import { Button, CheckCircleIcon, AlertCircleIcon, CrimsonAtmosphere, CrimsonDivider } from '@/components';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleResetRequest = async () => {
    if (!email.trim()) {
      setErrorMessage('Please enter your registered email address.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: 'prayatna://reset',
      });

      if (error) {
        throw new Error(error.message);
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsSubmitted(true);
    } catch (err: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg = err instanceof Error ? err.message : 'Failed to send reset link.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  if (isSubmitted) {
    return (
      <View style={styles.confirmationContainer}>
        <View style={styles.iconCircle}>
          <CheckCircleIcon size={36} color={colors.success} />
        </View>
        <Text style={typography.screenTitle}>Check your inbox</Text>
        <Text style={[typography.body, styles.confirmDescription]}>
          We sent a password reset link to <Text style={{ fontFamily: 'Inter_600SemiBold', color: colors.ink }}>{email}</Text>. Click the link on this device to reset your password.
        </Text>
        <Button
          title="Back to Sign in"
          onPress={() => router.replace('/(auth)/login')}
          variant="secondary"
          style={styles.confirmButton}
        />
      </View>
    );
  }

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
          <Text style={typography.eyebrow}>ACCOUNT RECOVERY</Text>
          <Text style={[typography.screenTitle, { marginTop: spacing[4] }]}>Reset Password</Text>
          <Text style={[typography.body, { color: colors.muted, marginTop: spacing[4] }]}>
            Enter your email and we will send you a recovery link to restore access.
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
            <Text style={typography.captionMedium}>Email address</Text>
            <TextInput
              style={styles.input}
              placeholder="participant@domain.com"
              placeholderTextColor={colors.muted}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (errorMessage) setErrorMessage(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              editable={!loading}
            />
          </View>

          <Button
            title="Send Reset Link"
            onPress={handleResetRequest}
            loading={loading}
            variant="primary"
          />

          <Button
            title="Cancel & Back to Sign in"
            onPress={() => router.back()}
            variant="ghost"
            disabled={loading}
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
  confirmationContainer: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: layout.screenPadding,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[20],
  },
  confirmDescription: {
    textAlign: 'center',
    color: colors.muted,
    marginTop: spacing[8],
    marginBottom: spacing[24],
    maxWidth: 300,
  },
  confirmButton: {
    width: '100%',
    maxWidth: 280,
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
});
