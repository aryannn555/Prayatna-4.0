import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { colors, fontFamilies, radius, layout } from '@/theme';
import {
  HomeIcon,
  CalendarIcon,
  FlagIcon,
  DocumentIcon,
  PinIcon,
} from './icons';

export interface TabConfig {
  key: string;
  name: string;
  label: string;
  isCenterFab?: boolean;
  icon: (props: { color: string; size: number }) => React.ReactNode;
}

export const TABS_CONFIG: TabConfig[] = [
  {
    key: 'index',
    name: 'index',
    label: 'Home',
    icon: (p) => <HomeIcon size={p.size} color={p.color} />,
  },
  {
    key: 'schedule',
    name: 'schedule',
    label: 'Schedule',
    icon: (p) => <CalendarIcon size={p.size} color={p.color} />,
  },
  {
    key: 'leaderboard',
    name: 'leaderboard',
    label: 'Ranks',
    isCenterFab: true,
    icon: (p) => <FlagIcon size={p.size} color={p.color} />,
  },
  {
    key: 'problems',
    name: 'problems',
    label: 'Problems',
    icon: (p) => <DocumentIcon size={p.size} color={p.color} />,
  },
  {
    key: 'bus',
    name: 'bus',
    label: 'Shuttle',
    icon: (p) => <PinIcon size={p.size} color={p.color} />,
  },
];

export interface TabBarNavigationProps {
  state?: {
    index: number;
    routes: { key: string; name: string }[];
  };
  descriptors?: any;
  emitter?: any;
  navigateToTab?: (routeKey: string) => void;
  navigation?: any;
  insets?: any;
}

export interface TabBarProps extends TabBarNavigationProps {
  activeTabKey?: string;
  onSelectTab?: (key: string) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  [key: string]: any;
}

export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  navigation,
  activeTabKey,
  onSelectTab,
  style,
  testID,
}: TabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const currentRouteName =
    state && state.routes[state.index]
      ? state.routes[state.index].name
      : activeTabKey ?? 'index';

  const handleTabPress = (routeKey: string, routeName: string, isFocused: boolean) => {
    void Haptics.selectionAsync();

    if (isFocused) return;

    // 1. Emit tabPress event
    let defaultPrevented = false;
    if (emitter) {
      const event = emitter.emit({
        type: 'tabPress',
        target: routeKey,
        canPreventDefault: true,
      });
      defaultPrevented = Boolean(event?.defaultPrevented);
    } else if (navigation?.emit) {
      const event = navigation.emit({
        type: 'tabPress',
        target: routeKey,
        canPreventDefault: true,
      });
      defaultPrevented = Boolean(event?.defaultPrevented);
    }

    if (defaultPrevented) return;

    // 2. Perform navigation
    if (navigateToTab) {
      navigateToTab(routeKey);
    } else if (descriptors?.[routeKey]?.navigation?.navigate) {
      descriptors[routeKey].navigation.navigate(routeName);
    } else if (navigation?.navigate) {
      try {
        navigation.navigate({ name: routeName, merge: true });
      } catch {
        navigation.navigate(routeName);
      }
    } else {
      const targetPath = routeName === 'index' ? '/(tabs)' : `/(tabs)/${routeName}`;
      try {
        router.navigate(targetPath as any);
      } catch {
        // Fallback ignored
      }
    }

    if (onSelectTab) {
      onSelectTab(routeName);
    }
  };

  const routesToRender =
    state?.routes && state.routes.length > 0
      ? state.routes
      : TABS_CONFIG.map((t) => ({ key: t.key, name: t.name }));

  const bottomOffset = Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrapper,
        { bottom: bottomOffset },
        style,
      ]}
      testID={testID}
      accessibilityRole="tablist"
    >
      <View style={styles.pillDock} pointerEvents="box-none">
        <View style={styles.tabsRow} pointerEvents="box-none">
          {routesToRender.map((route) => {
            const tabMeta =
              TABS_CONFIG.find((t) => t.name === route.name) ?? {
                key: route.key,
                name: route.name,
                label: route.name,
                isCenterFab: false,
                icon: (p: { color: string; size: number }) => (
                  <HomeIcon size={p.size} color={p.color} />
                ),
              };

            const isFocused = currentRouteName === route.name;

            // Center Raised Red Flag FAB (Ranks / Leaderboard)
            if (tabMeta.isCenterFab) {
              return (
                <View key={route.key} style={styles.centerSlot} pointerEvents="box-none">
                  <TouchableOpacity
                    style={[
                      styles.centerFab,
                      isFocused && styles.centerFabActive,
                    ]}
                    onPress={() => handleTabPress(route.key, route.name, isFocused)}
                    activeOpacity={0.85}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isFocused }}
                    accessibilityLabel={`${tabMeta.label} tab`}
                  >
                    <FlagIcon size={24} color={colors.white} />
                  </TouchableOpacity>
                  <Text
                    style={[
                      styles.centerLabel,
                      {
                        color: isFocused ? colors.white : colors.muted,
                        fontFamily: isFocused ? fontFamilies.semiBold : fontFamilies.medium,
                      },
                    ]}
                  >
                    {tabMeta.label}
                  </Text>
                </View>
              );
            }

            const iconColor = isFocused ? colors.white : colors.muted;

            return (
              <TouchableOpacity
                key={route.key}
                style={styles.tabButton}
                onPress={() => handleTabPress(route.key, route.name, isFocused)}
                activeOpacity={0.75}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={`${tabMeta.label} tab`}
              >
                <View style={styles.iconWrapper}>
                  {tabMeta.icon({ color: iconColor, size: 20 })}
                </View>
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: iconColor,
                      fontFamily: isFocused ? fontFamilies.semiBold : fontFamilies.medium,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {tabMeta.label}
                </Text>
                {isFocused && <View style={styles.activeDot} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 100,
    elevation: 12,
    overflow: 'visible',
  },
  pillDock: {
    height: 64,
    backgroundColor: colors.dock,
    borderRadius: radius.dock,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    overflow: 'visible',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 14,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 64,
    paddingHorizontal: 6,
    overflow: 'visible',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: layout.minTouchTarget,
    paddingVertical: 4,
    position: 'relative',
  },
  iconWrapper: {
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: 13,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    marginTop: 2,
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 64,
    paddingBottom: 6,
    overflow: 'visible',
  },
  centerFab: {
    position: 'absolute',
    top: -26,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 24, 1, 0.28)',
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
    elevation: 18,
  },
  centerFabActive: {
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  centerLabel: {
    fontSize: 10,
    lineHeight: 13,
  },
});
