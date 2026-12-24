import { useEffect } from 'react';
import { View, StyleSheet, AppState } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Michroma_400Regular } from '@expo-google-fonts/michroma';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient, asyncStoragePersister } from '@/lib/queryClient';
import { useSession } from '@/features/auth';
import { colors } from '@/theme';
import { NotificationBanner, GlobalErrorBoundary } from '@/components';
import { initMobileSentry, tagSentryContext } from '@/lib/sentry';
import {
  initNotificationChannels,
  registerPushToken,
  isPushNotificationsEnabled,
} from '@/lib/notifications';
import { useNotificationDeepLinking } from '@/lib/useNotificationDeepLinking';

// Initialize Sentry for crash monitoring & telemetry
initMobileSentry();

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, mustChangePassword, isLoading: sessionLoading } = useSession();
  const segments = useSegments() as unknown as string[];
  const router = useRouter();

  // Setup deep linking handler for foreground, background, and cold start taps
  useNotificationDeepLinking();

  // Check for OTA updates on launch and when app returns to foreground
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    let checking = false;
    async function checkAndApplyOta() {
      if (checking) return;
      checking = true;
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch {
        // Ignore offline or transient OTA check errors
      } finally {
        checking = false;
      }
    }

    void checkAndApplyOta();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void checkAndApplyOta();
      }
    });

    return () => {
      sub.remove();
    };
  }, []);

  // Refresh push token on every app start if user is logged in and notifications enabled
  useEffect(() => {
    const rawUserId = session?.user?.id;
    if (!rawUserId || mustChangePassword) return;
    const targetUserId: string = rawUserId;

    let mounted = true;
    async function refreshPush() {
      await initNotificationChannels();
      const enabled = await isPushNotificationsEnabled();
      if (mounted && enabled) {
        await registerPushToken(targetUserId);
      }
    }

    void refreshPush();
    return () => {
      mounted = false;
    };
  }, [session?.user?.id, mustChangePassword]);

  // Tag Sentry with current screen route and role
  useEffect(() => {
    const role = session?.user?.app_metadata?.role as string | undefined;
    const currentScreen = segments.join('/') || 'home';
    tagSentryContext({ role: role || 'anonymous', screen: currentScreen });
  }, [segments, session]);

  useEffect(() => {
    if (sessionLoading) return;

    // Dev-only styleguide route bypasses auth guards
    if (segments[0] === 'styleguide') return;

    const inAuthGroup = segments[0] === '(auth)';
    const subRoute = segments[1];

    if (!session) {
      const isAuthFlowScreen =
        subRoute === 'login' ||
        subRoute === 'forgot-password' ||
        subRoute === 'reset';

      if (!isAuthFlowScreen) {
        router.replace('/(auth)/login');
      }
    } else if (mustChangePassword) {
      if (subRoute !== 'change-password') {
        router.replace('/(auth)/change-password');
      }
    } else if (inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [session, mustChangePassword, sessionLoading, segments, router]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <NotificationBanner />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="styleguide" />
        <Stack.Screen name="announcements" />
        <Stack.Screen name="passes" />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Michroma_400Regular,
  });

  const { isLoading: sessionLoading } = useSession();

  useEffect(() => {
    if (fontsLoaded && !sessionLoading) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, sessionLoading]);

  if (!fontsLoaded || sessionLoading) {
    return null;
  }

  return (
    <GlobalErrorBoundary>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{ persister: asyncStoragePersister }}
      >
        <RootNavigator />
      </PersistQueryClientProvider>
    </GlobalErrorBoundary>
  );
}
