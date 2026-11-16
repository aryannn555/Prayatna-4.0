import React from 'react';
import {
  View,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { colors } from '@/theme';

export interface ProgressBarProps {
  progress: number; // 0 to 1 or 0 to 100
  variant?: 'default' | 'dark';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function ProgressBar({
  progress,
  variant = 'default',
  style,
  testID,
}: ProgressBarProps) {
  // Normalize progress to a 0 - 100 percentage
  const clamped = Math.min(Math.max(progress > 1 ? progress : progress * 100, 0), 100);

  const isDark = variant === 'dark';
  const trackColor = isDark ? colors.darkTrack : colors.line;
  const fillColor = isDark ? colors.darkFill : colors.accent;

  return (
    <View
      style={[styles.track, { backgroundColor: trackColor }, style]}
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${clamped}%`,
            backgroundColor: fillColor,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
