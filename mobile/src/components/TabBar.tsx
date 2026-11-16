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
import { colors, layout, fontFamilies } from '@/theme';
import {
  HomeIcon,
  CalendarIcon,
  BarsIcon,
  DocumentIcon,
  PinIcon,
} from './icons';

export interface TabConfig {
  key: string;
  name: string;
  label: string;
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
    icon: (p) => <BarsIcon size={p.size} color={p.color} />,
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
    label: 'Bus',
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
      // Primary mechanism in Expo Router / React Navigation 7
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
      // Fallback via Expo Router navigate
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

  // If state.routes is provided by React Navigation, use it to ensure keys and order align
  const routesToRender =
    state?.routes && state.routes.length > 0
      ? state.routes
      : TABS_CONFIG.map((t) => ({ key: t.key, name: t.name }));

  return (
    <View
      style={[
        styles.container,
        {
          height: layout.tabBarHeight + Math.max(insets.bottom - 8, 0),
          paddingBottom: Math.max(insets.bottom, 8),
        },
        style,
      ]}
      testID={testID}
      accessibilityRole="tablist"
    >
      <View style={styles.tabsRow}>
        {routesToRender.map((route) => {
          const tabMeta =
            TABS_CONFIG.find((t) => t.name === route.name) ?? {
              key: route.key,
              name: route.name,
              label: route.name,
              icon: (p: { color: string; size: number }) => (
                <HomeIcon size={p.size} color={p.color} />
              ),
            };

          const isFocused = currentRouteName === route.name;
          const activeColor = colors.accent;
          const inactiveColor = colors.muted;
          const color = isFocused ? activeColor : inactiveColor;

          return (
            <TouchableOpacity
              key={route.key}
              style={styles.tabButton}
              onPress={() => handleTabPress(route.key, route.name, isFocused)}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={`${tabMeta.label} tab`}
            >
              <View style={styles.iconWrapper}>
                {tabMeta.icon({ color, size: 22 })}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color,
                    fontFamily: isFocused
                      ? fontFamilies.semiBold
                      : fontFamilies.medium,
                  },
                ]}
              >
                {tabMeta.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    justifyContent: 'center',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    elevation: 10,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 56,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: layout.minTouchTarget,
    paddingVertical: 4,
  },
  iconWrapper: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
});
