import React, { useId } from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
  RefreshControl,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import { colors, layout } from '@/theme';

export function CrimsonAtmosphere({ height = 340 }: { height?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `crimson-halo-${uid}`;

  return (
    <View style={[styles.haloContainer, { height }]} pointerEvents="none">
      <Svg width="100%" height={height} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient
            id={gradId}
            cx="32%"
            cy="0%"
            rx="88%"
            ry="90%"
            fx="32%"
            fy="0%"
          >
            <Stop offset="0%" stopColor="#9E0D0D" stopOpacity="0.65" />
            <Stop offset="45%" stopColor="#5C070C" stopOpacity="0.28" />
            <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
}

export interface ScreenProps {
  children: React.ReactNode;
  scrollable?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void | Promise<unknown>;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
  hasTabBar?: boolean;
}

export function Screen({
  children,
  scrollable = true,
  refreshing = false,
  onRefresh,
  style,
  contentContainerStyle,
  testID,
  hasTabBar = true,
}: ScreenProps) {
  const bottomPadding = hasTabBar ? layout.tabBarHeight + layout.screenPadding : layout.screenPadding;

  if (!scrollable) {
    return (
      <View
        style={[
          styles.container,
          { paddingTop: layout.topInset, paddingBottom: bottomPadding },
          style,
        ]}
        testID={testID}
      >
        <CrimsonAtmosphere />
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <CrimsonAtmosphere />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: layout.topInset, paddingBottom: bottomPadding },
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        testID={testID}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void onRefresh();
              }}
              tintColor={colors.accent}
              colors={[colors.accent]}
              progressBackgroundColor={colors.cardElevated}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  haloContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
  },
  scrollView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    flexGrow: 1,
  },
});
