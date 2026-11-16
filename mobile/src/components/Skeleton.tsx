import React, { useEffect } from 'react';
import { View, StyleSheet, type ViewStyle, type StyleProp, type DimensionValue } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { colors, radius, spacing } from '@/theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Skeleton({
  width = '100%',
  height = 16,
  borderRadius = radius.small,
  style,
  testID,
}: SkeletonProps) {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.8, {
        duration: 800,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius,
        },
        animatedStyle,
        style,
      ]}
      testID={testID}
    />
  );
}

export interface SkeletonCardProps {
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SkeletonCard({ style, testID }: SkeletonCardProps) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      <View style={styles.headerRow}>
        <Skeleton width="40%" height={18} borderRadius={radius.small} />
        <Skeleton width={60} height={20} borderRadius={radius.pill} />
      </View>
      <Skeleton width="90%" height={14} style={styles.bodyLine} />
      <Skeleton width="65%" height={14} style={styles.bodyLine} />
      <View style={styles.footerRow}>
        <Skeleton width={80} height={12} />
        <Skeleton width={100} height={12} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.line,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: spacing[16],
    marginBottom: spacing[12],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[12],
  },
  bodyLine: {
    marginBottom: spacing[8],
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[8],
  },
});
