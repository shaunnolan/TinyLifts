import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  NotificationPreferences,
  normalizeNotificationPreferences,
} from '../notifications/notificationPreferences';

export const NOTIFICATION_PREFERENCES_STORAGE_KEY =
  'tiny-lifts/notification-preferences/v1';

export async function loadNotificationPreferences(): Promise<NotificationPreferences | null> {
  try {
    const raw = await AsyncStorage.getItem(NOTIFICATION_PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return normalizeNotificationPreferences(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveNotificationPreferences(
  preferences: NotificationPreferences
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      NOTIFICATION_PREFERENCES_STORAGE_KEY,
      JSON.stringify(normalizeNotificationPreferences(preferences))
    );
  } catch {
    // Reminder preferences are a convenience; never block the app flow.
  }
}

export async function clearNotificationPreferences(): Promise<void> {
  try {
    await AsyncStorage.removeItem(NOTIFICATION_PREFERENCES_STORAGE_KEY);
  } catch {
    // Ignore storage failures during reset.
  }
}
