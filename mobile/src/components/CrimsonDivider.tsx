import React, { useId } from 'react';
import { View, StyleSheet, type ViewStyle, type StyleProp } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';

export interface CrimsonDividerProps {
  style?: StyleProp<ViewStyle>;
  height?: number;
  opacity?: number;
  intensity?: 'subtle' | 'strong';
}

/**
 * Horizontal 1px divider that fades cleanly from F1 racing red to transparent,
 * matching the signature row and pill underline motif.
 */
export function CrimsonDivider({
  style,
  height = 1,
  opacity = 0.85,
  intensity = 'subtle',
}: CrimsonDividerProps) {
  const gradId = useId().replace(/:/g, '_');
  const startOpacity = intensity === 'strong' ? 0.85 : 0.55;
  const midOpacity = intensity === 'strong' ? 0.35 : 0.18;

  return (
    <View style={[styles.container, { height, opacity }, style]} pointerEvents="none">
      <Svg
        width="100%"
        height={height}
        viewBox="0 0 100 1"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FF1801" stopOpacity={startOpacity} />
            <Stop offset="0.5" stopColor="#E10600" stopOpacity={midOpacity} />
            <Stop offset="1" stopColor="#E10600" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={1} fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
  },
});
