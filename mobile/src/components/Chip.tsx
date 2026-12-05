import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, layout, typography } from '@/theme';

export interface ChipProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

export function Chip({
  label,
  active = false,
  onPress,
  icon,
  style,
  testID,
  accessibilityLabel,
}: ChipProps) {
  const handlePress = () => {
    if (onPress) {
      void Haptics.selectionAsync();
      onPress();
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.base,
        active ? styles.activeContainer : styles.inactiveContainer,
        style,
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon}
      <Text style={[styles.text, active ? styles.activeText : styles.inactiveText]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    height: layout.minTouchTarget,
    borderRadius: radius.pill,
    paddingHorizontal: spacing[16],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[8],
  },
  activeContainer: {
    backgroundColor: colors.accent,
  },
  inactiveContainer: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  text: {
    ...typography.captionMedium,
    fontSize: 13,
  },
  activeText: {
    color: colors.white,
  },
  inactiveText: {
    color: colors.muted,
  },
});
