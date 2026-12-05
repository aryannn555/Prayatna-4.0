import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

export type BadgeVariant = 'success' | 'warning' | 'neutral' | 'accent' | 'danger';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Badge({
  label,
  variant = 'neutral',
  style,
  testID,
}: BadgeProps) {
  const containerStyle = {
    success: styles.successContainer,
    warning: styles.warningContainer,
    accent: styles.accentContainer,
    neutral: styles.neutralContainer,
    danger: styles.dangerContainer,
  }[variant];

  const textStyle = {
    success: styles.successText,
    warning: styles.warningText,
    accent: styles.accentText,
    neutral: styles.neutralText,
    danger: styles.dangerText,
  }[variant];

  return (
    <View style={[styles.base, containerStyle, style]} testID={testID}>
      <Text style={[styles.text, textStyle]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing[8],
    paddingVertical: spacing[4],
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...typography.captionMedium,
    fontSize: 10,
    lineHeight: 14,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  successContainer: {
    backgroundColor: colors.successSoft,
  },
  successText: {
    color: colors.success,
  },
  warningContainer: {
    backgroundColor: colors.warningSoft,
  },
  warningText: {
    color: colors.warning,
  },
  accentContainer: {
    backgroundColor: colors.accentSoft,
  },
  accentText: {
    color: '#FF5C4D',
  },
  neutralContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  neutralText: {
    color: colors.darkText,
  },
  dangerContainer: {
    backgroundColor: colors.dangerSoft,
  },
  dangerText: {
    color: colors.danger,
  },
});
