import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { colors, radius, spacing } from '@/theme';
import { CrimsonDivider } from './CrimsonDivider';

export interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'dark' | 'tinted';
  hero?: boolean;
  redUnderline?: boolean;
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
  redUnderline = true,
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

  const innerContent = (
    <>
      {children}
      {redUnderline && (
        <View style={styles.bottomEdgeFade} pointerEvents="none">
          <CrimsonDivider intensity={variant === 'tinted' || variant === 'dark' ? 'strong' : 'subtle'} />
        </View>
      )}
    </>
  );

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
        {innerContent}
      </TouchableOpacity>
    );
  }

  return (
    <View
      style={combinedStyles}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    >
      {innerContent}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    padding: spacing[16],
    overflow: 'hidden',
    position: 'relative',
  },
  defaultCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  darkCard: {
    backgroundColor: '#191117',
    borderWidth: 1,
    borderColor: 'rgba(255, 24, 1, 0.28)',
  },
  tintedCard: {
    backgroundColor: 'rgba(255, 24, 1, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 24, 1, 0.28)',
  },
  bottomEdgeFade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
});
