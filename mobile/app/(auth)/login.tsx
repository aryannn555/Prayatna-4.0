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
import { colors, radius, spacing, typography, layout, fontFamilies } from '@/theme';
import { Button, EyeIcon, EyeOffIcon, AlertCircleIcon, CrimsonAtmosphere, CrimsonDivider } from '@/components';
import { supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email and password.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        const msg = error.message.toLowerCase();
        if (msg.includes('invalid login credentials') || msg.includes('invalid grant')) {
          setErrorMessage('Incorrect email or password. Please check your details and try again.');
        } else if (msg.includes('network') || msg.includes('fetch')) {
          setErrorMessage('Network connection error. Please check your connection and try again.');
        } else if (msg.includes('too many') || msg.includes('rate limit')) {
          setErrorMessage('Too many sign in attempts. Please wait a few minutes before trying again.');
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      if (data.user) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        // Root layout route guard will automatically handle must_change_password or redirect to tabs!
      }
    } catch {
      setErrorMessage('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <CrimsonAtmosphere height={300} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitle}>Prayatna</Text>
            <Text style={styles.brandYear}>4.0</Text>
          </View>
          <Text style={[typography.screenTitle, { marginTop: spacing[10] }]}>Driver Sign In</Text>
          <Text style={[typography.body, { color: colors.muted, marginTop: spacing[4] }]}>
            Enter your registered email and credentials to access your team garage & live timing.
          </Text>
          <CrimsonDivider intensity="strong" style={{ marginTop: spacing[16] }} />
        </View>

        {errorMessage && (
          <View style={styles.errorBox}>
            <AlertCircleIcon size={18} color={colors.danger} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        <View style={styles.form}>
          {/* Email Field */}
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

          {/* Password Field */}
          <View style={styles.fieldGroup}>
            <View style={styles.passwordLabelRow}>
              <Text style={typography.captionMedium}>Password</Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/forgot-password')}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={[typography.caption, { color: colors.accent }]}>
                  Forgot password?
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.passwordInputWrapper}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Enter your password"
                placeholderTextColor={colors.muted}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (errorMessage) setErrorMessage(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                autoComplete="password"
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </TouchableOpacity>
            </View>
          </View>

          <Button
            title="Sign in"
            onPress={handleLogin}
            loading={loading}
            variant="primary"
            style={styles.submitButton}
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
  brandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[8],
  },
  brandTitle: {
    fontFamily: fontFamilies.racing,
    fontSize: 22,
    lineHeight: 28,
    color: colors.white,
  },
  brandYear: {
    fontFamily: fontFamilies.regular,
    fontSize: 22,
    lineHeight: 28,
    color: colors.darkText,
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
  passwordLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  submitButton: {
    marginTop: spacing[8],
  },
});
