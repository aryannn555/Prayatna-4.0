import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { colors, radius, spacing } from '@/theme';

export interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'dark' | 'tinted';
  hero?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  testID?: string;
  accessibilityRole?: 'button' | 'none' | 'image';
  accessibilityLabel?: string;
}

export function Card({
  children,
  variant = 'default',
  hero = false,
  style,
  onPress,
  testID,
  accessibilityRole,
  accessibilityLabel,
}: CardProps) {
  const cardRadius = hero ? radius.hero : radius.card;

  const variantStyles = {
    default: styles.defaultCard,
    dark: styles.darkCard,
    tinted: styles.tintedCard,
  }[variant];

  const combinedStyles: StyleProp<ViewStyle> = [
    styles.base,
    { borderRadius: cardRadius },
    variantStyles,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        style={combinedStyles}
        onPress={onPress}
        activeOpacity={0.8}
        testID={testID}
        accessibilityRole={accessibilityRole ?? 'button'}
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View
      style={combinedStyles}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    padding: spacing[16],
    overflow: 'hidden',
  },
  defaultCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  darkCard: {
    backgroundColor: colors.dark,
    borderWidth: 1,
    borderColor: colors.darkTrack,
  },
  tintedCard: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
});
