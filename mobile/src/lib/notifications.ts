import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const NOTIF_PROMPT_KEY = 'PRAYATNA_NOTIF_PROMPT_DISMISSED';
const PUSH_ENABLED_KEY = 'PRAYATNA_PUSH_ENABLED';

// Configure notification presentation when app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Creates high-importance Android notification channel for announcements.
 */
export async function initNotificationChannels(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('Announcements', {
        name: 'Announcements',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF1801',
        enableVibrate: true,
        showBadge: true,
      });
    } catch (err) {
      console.warn('Could not initialize Android notification channel:', err);
    }
  }
}

export async function hasDismissedNotificationPrompt(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(NOTIF_PROMPT_KEY);
    return val === 'true';
  } catch {
    return false;
  }
}

export async function markNotificationPromptDismissed(): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIF_PROMPT_KEY, 'true');
  } catch {
    // Ignore storage failure
  }
}

export async function isPushNotificationsEnabled(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(PUSH_ENABLED_KEY);
    return val !== 'false'; // Enabled by default if permission granted
  } catch {
    return true;
  }
}

/**
 * Registers the device Expo push token and upserts into Supabase push_tokens.
 * Reads EAS projectId from app configuration.
 */
export async function registerPushToken(userId: string): Promise<string | null> {
  try {
    await initNotificationChannels();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'false');
      return null;
    }

    // Resolve EAS projectId from Expo config
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId ??
      process.env.EXPO_PUBLIC_PROJECT_ID;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const token = tokenData.data;

    const platform =
      Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';

    // Store in Supabase push_tokens
    await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        token,
        platform,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,token' }
    );

    await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'true');
    return token;
  } catch (error) {
    console.warn('Push notification registration warning:', error);
    return null;
  }
}

/**
 * Removes push token registration from Supabase and updates local preference.
 */
export async function unregisterPushToken(userId: string): Promise<void> {
  try {
    await supabase.from('push_tokens').delete().eq('user_id', userId);
    await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'false');
  } catch (error) {
    console.warn('Unregister push token warning:', error);
  }
}

/**
 * Toggles push notifications on or off for the user profile.
 */
export async function setPushNotificationsEnabled(
  userId: string,
  enabled: boolean
): Promise<boolean> {
  if (enabled) {
    const token = await registerPushToken(userId);
    return token !== null;
  } else {
    await unregisterPushToken(userId);
    return false;
  }
}
