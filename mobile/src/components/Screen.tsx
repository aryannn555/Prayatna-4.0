import React from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
  RefreshControl,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { colors, layout } from '@/theme';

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
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, style]}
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
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    flexGrow: 1,
  },
});
