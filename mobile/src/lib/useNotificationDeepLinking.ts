import { useEffect, useCallback } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';

export type NotificationData = {
  type?: 'announcement' | 'schedule' | 'problem_reveal' | 'bus_delay' | string;
  announcementId?: string;
  eventId?: string;
  busId?: string;
  [key: string]: unknown;
};

/**
 * Handles deep navigation when a notification is tapped in foreground,
 * background, or killed states.
 */
export function useNotificationDeepLinking() {
  const router = useRouter();

  const handleDeepLink = useCallback(
    (data?: NotificationData) => {
      if (!data?.type) return;

      switch (data.type) {
        case 'announcement':
          router.push('/announcements');
          break;
        case 'schedule':
        case 'event':
          router.push('/(tabs)/schedule');
          break;
        case 'problem_reveal':
        case 'problem':
          router.push('/(tabs)/problems');
          break;
        case 'bus_delay':
        case 'bus':
          router.push('/(tabs)/bus');
          break;
        default:
          break;
      }
    },
    [router]
  );

  useEffect(() => {
    // 1. Check if app was opened from a cold start (killed state) by tapping a notification
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response?.notification?.request?.content?.data) {
        handleDeepLink(response.notification.request.content.data as NotificationData);
      }
    });

    // 2. Listen for notification interaction when app was backgrounded or active
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        if (response?.notification?.request?.content?.data) {
          handleDeepLink(response.notification.request.content.data as NotificationData);
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, [handleDeepLink]);

  return { handleDeepLink };
}
