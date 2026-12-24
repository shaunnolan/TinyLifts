import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppSettings,
  normalizeAppSettings,
} from '../settings/settings';

export const SETTINGS_STORAGE_KEY = 'tiny-lifts/settings/v1';

export async function loadSettings(): Promise<AppSettings | null> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return normalizeAppSettings(JSON.parse(raw));
  } catch {
    return null;
  }
}

let writeQueue: Promise<void> = Promise.resolve();

/** Writes are serialized so rapid setting changes cannot land out of order. */
export function saveSettings(settings: AppSettings): Promise<void> {
  const payload = JSON.stringify(normalizeAppSettings(settings));
  writeQueue = writeQueue
    .then(() => AsyncStorage.setItem(SETTINGS_STORAGE_KEY, payload))
    .catch(() => {
      // Preferences are a convenience; never block the app flow.
    });
  return writeQueue;
}

/** Test/helper hook that resolves once every queued settings write has landed. */
export function flushSettingsPersistence(): Promise<void> {
  return writeQueue;
}

export async function clearSettingsStorage(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore storage failures during reset.
  }
}
