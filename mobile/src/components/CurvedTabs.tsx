import React, { useState, useId } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  type LayoutChangeEvent,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { colors, spacing } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { LockIcon } from './icons';

export interface CurvedTabItem {
  key: string;
  label: string;
  disabled?: boolean;
  locked?: boolean;
}

export interface CurvedTabsProps {
  tabs: CurvedTabItem[];
  activeKey: string;
  onChange?: (key: string) => void;
  onSelect?: (key: string) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const TAB_BAR_HEIGHT = 44;
const Y_BOTTOM = 41;
const Y_TOP = 6;
const CURVE_RADIUS = 13;

/**
 * Connected curved red-line tab strip inspired by the "Italy 2022" reference UI.
 * Draws a continuous horizontal crimson path that arches cleanly over the active tab.
 */
export function CurvedTabs({
  tabs,
  activeKey,
  onChange,
  onSelect,
  style,
  testID,
}: CurvedTabsProps) {
  const [width, setWidth] = useState(320);
  const gradId = useId().replace(/:/g, '_');

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - width) > 1) {
      setWidth(w);
    }
  };

  if (tabs.length === 0) return null;

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.key === activeKey)
  );
  const count = tabs.length;
  const segW = width / count;
  const startX = activeIndex * segW;
  const endX = startX + segW;
  const r = Math.min(CURVE_RADIUS, segW * 0.25);

  let pathD = '';
  if (count === 1) {
    pathD = `M 0 ${Y_TOP + r} Q 0 ${Y_TOP} ${r} ${Y_TOP} L ${width - r} ${Y_TOP} Q ${width} ${Y_TOP} ${width} ${Y_TOP + r}`;
  } else if (activeIndex === 0) {
    pathD = [
      `M 0 ${Y_TOP + r}`,
      `Q 0 ${Y_TOP} ${r} ${Y_TOP}`,
      `L ${endX - r} ${Y_TOP}`,
      `Q ${endX} ${Y_TOP} ${endX} ${Y_TOP + r}`,
      `L ${endX} ${Y_BOTTOM - r}`,
      `Q ${endX} ${Y_BOTTOM} ${endX + r} ${Y_BOTTOM}`,
      `L ${width} ${Y_BOTTOM}`,
    ].join(' ');
  } else if (activeIndex === count - 1) {
    pathD = [
      `M 0 ${Y_BOTTOM}`,
      `L ${startX - r} ${Y_BOTTOM}`,
      `Q ${startX} ${Y_BOTTOM} ${startX} ${Y_BOTTOM - r}`,
      `L ${startX} ${Y_TOP + r}`,
      `Q ${startX} ${Y_TOP} ${startX + r} ${Y_TOP}`,
      `L ${width - r} ${Y_TOP}`,
      `Q ${width} ${Y_TOP} ${width} ${Y_TOP + r}`,
    ].join(' ');
  } else {
    pathD = [
      `M 0 ${Y_BOTTOM}`,
      `L ${startX - r} ${Y_BOTTOM}`,
      `Q ${startX} ${Y_BOTTOM} ${startX} ${Y_BOTTOM - r}`,
      `L ${startX} ${Y_TOP + r}`,
      `Q ${startX} ${Y_TOP} ${startX + r} ${Y_TOP}`,
      `L ${endX - r} ${Y_TOP}`,
      `Q ${endX} ${Y_TOP} ${endX} ${Y_TOP + r}`,
      `L ${endX} ${Y_BOTTOM - r}`,
      `Q ${endX} ${Y_BOTTOM} ${endX + r} ${Y_BOTTOM}`,
      `L ${width} ${Y_BOTTOM}`,
    ].join(' ');
  }

  // Subtle translucent fill inside the active tab contour
  const activeFillD = [
    `M ${startX} ${Y_BOTTOM}`,
    `L ${startX} ${Y_TOP + r}`,
    `Q ${startX} ${Y_TOP} ${startX + r} ${Y_TOP}`,
    `L ${endX - r} ${Y_TOP}`,
    `Q ${endX} ${Y_TOP} ${endX} ${Y_TOP + r}`,
    `L ${endX} ${Y_BOTTOM}`,
    'Z',
  ].join(' ');

  return (
    <View
      style={[styles.container, style]}
      onLayout={handleLayout}
      testID={testID}
      accessibilityRole="tablist"
    >
      <Svg
        width={width}
        height={TAB_BAR_HEIGHT}
        style={styles.svgOverlay}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#FF1801" stopOpacity={0.14} />
            <Stop offset="100%" stopColor="#FF1801" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={activeFillD} fill={`url(#${gradId})`} />
        <Path
          d={pathD}
          fill="none"
          stroke={colors.accent}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </Svg>

      <View style={styles.row}>
        {tabs.map((tab) => {
          const isActive = tab.key === activeKey;
          const isDisabled = Boolean(tab.disabled);

          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabButton, isDisabled && styles.disabledTab]}
              onPress={() => {
                if (isDisabled) return;
                void Haptics.selectionAsync();
                onSelect?.(tab.key);
                onChange?.(tab.key);
              }}
              activeOpacity={isDisabled ? 1 : 0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive, disabled: isDisabled }}
              testID={`curved-tab-${tab.key}`}
            >
              <View style={styles.labelInner}>
                {tab.locked ? (
                  <LockIcon
                    size={12}
                    color={isActive ? colors.white : colors.muted}
                  />
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.label,
                    isActive ? styles.labelActive : styles.labelInactive,
                  ]}
                >
                  {tab.label}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: TAB_BAR_HEIGHT,
    width: '100%',
    position: 'relative',
    marginBottom: spacing[16],
  },
  svgOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  row: {
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    alignItems: 'center',
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[8],
  },
  disabledTab: {
    opacity: 0.45,
  },
  labelInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  label: {
    fontSize: 13,
    lineHeight: 16,
  },
  labelActive: {
    color: colors.white,
    fontFamily: fontFamilies.semiBold,
  },
  labelInactive: {
    color: colors.muted,
    fontFamily: fontFamilies.medium,
  },
});
