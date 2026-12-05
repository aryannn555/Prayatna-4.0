import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import Animated, { SlideInUp, SlideOutUp } from 'react-native-reanimated';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography } from '@/theme';
import { Badge } from './Badge';
import { XIcon, BellIcon } from './icons';
import {
  useNotificationDeepLinking,
  type NotificationData,
} from '@/lib/useNotificationDeepLinking';

interface BannerState {
  title: string;
  body: string;
  data: NotificationData;
}

export function NotificationBanner() {
  const [banner, setBanner] = useState<BannerState | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { handleDeepLink } = useNotificationDeepLinking();

  useEffect(() => {
    // Listen for incoming notifications when app is in the foreground
    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const content = notification.request.content;
        const title = content.title ?? 'Prayatna Announcement';
        const body = content.body ?? '';
        const data = (content.data ?? {}) as NotificationData;

        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        setBanner({ title, body, data });

        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }

        // Auto dismiss after 5 seconds
        timeoutRef.current = setTimeout(() => {
          setBanner(null);
        }, 5000);
      }
    );

    return () => {
      subscription.remove();
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  if (!banner) {
    return null;
  }

  const handleBannerPress = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    const currentBanner = banner;
    setBanner(null);
    handleDeepLink(currentBanner.data);
  };

  const handleDismiss = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setBanner(null);
  };

  const getBadgeVariant = (type?: string) => {
    switch (type) {
      case 'announcement':
        return 'accent';
      case 'schedule':
      case 'event':
        return 'neutral';
      case 'problem_reveal':
      case 'problem':
        return 'success';
      case 'bus_delay':
      case 'bus':
        return 'warning';
      default:
        return 'accent';
    }
  };

  const getBadgeLabel = (type?: string) => {
    switch (type) {
      case 'announcement':
        return 'ANNOUNCEMENT';
      case 'schedule':
      case 'event':
        return 'SCHEDULE';
      case 'problem_reveal':
      case 'problem':
        return 'PROBLEMS';
      case 'bus_delay':
      case 'bus':
        return 'BUS ROUTE';
      default:
        return 'UPDATE';
    }
  };

  return (
    <Animated.View
      entering={SlideInUp.duration(300)}
      exiting={SlideOutUp.duration(250)}
      style={styles.bannerWrapper}
      testID="in-app-notification-banner"
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handleBannerPress}
        style={styles.card}
      >
        <View style={styles.topRow}>
          <View style={styles.badgeRow}>
            <View style={styles.iconCircle}>
              <BellIcon size={14} color={colors.accent} />
            </View>
            <Badge
              label={getBadgeLabel(banner.data.type)}
              variant={getBadgeVariant(banner.data.type) as 'accent' | 'neutral' | 'success' | 'warning'}
            />
          </View>
          <TouchableOpacity
            onPress={handleDismiss}
            style={styles.closeButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Dismiss banner"
          >
            <XIcon size={16} color={colors.muted} />
          </TouchableOpacity>
        </View>

        <Text style={styles.title} numberOfLines={1}>
          {banner.title}
        </Text>
        {banner.body ? (
          <Text style={styles.body} numberOfLines={2}>
            {banner.body}
          </Text>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bannerWrapper: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 52 : 36,
    left: spacing[16],
    right: spacing[16],
    zIndex: 9999,
  },
  card: {
    backgroundColor: colors.cardElevated,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: spacing[12],
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[4],
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  iconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.bg,
  },
  title: {
    ...typography.cardTitle,
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  body: {
    ...typography.body,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
});
