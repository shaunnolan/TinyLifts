import AsyncStorage from '@react-native-async-storage/async-storage';
import { ACTIVE_SESSION_STORAGE_KEY } from './activeSessionStorage';
import { BREATHER_PREFERENCE_STORAGE_KEY } from './breatherPreferenceStorage';
import { LIFETIME_LEDGER_STORAGE_KEY } from './ledgerStorage';
import { NOTIFICATION_PREFERENCES_STORAGE_KEY } from './notificationPreferenceStorage';
import { PROGRESSION_STORAGE_KEY } from './progressionStorage';
import { REENTRY_DISMISSAL_STORAGE_KEY } from './reentryDismissalStorage';
import { SETTINGS_STORAGE_KEY } from './settingsStorage';
import { STATION_ENVIRONMENT_STORAGE_KEY } from './stationPreferenceStorage';

/**
 * Central registry of every AsyncStorage key owned by Tiny Lifts. Reset local
 * data removes exactly these keys via `multiRemove` so unrelated keys on the
 * device are never touched.
 */
export const APP_OWNED_STORAGE_KEYS = [
  SETTINGS_STORAGE_KEY,
  PROGRESSION_STORAGE_KEY,
  LIFETIME_LEDGER_STORAGE_KEY,
  ACTIVE_SESSION_STORAGE_KEY,
  STATION_ENVIRONMENT_STORAGE_KEY,
  BREATHER_PREFERENCE_STORAGE_KEY,
  NOTIFICATION_PREFERENCES_STORAGE_KEY,
  REENTRY_DISMISSAL_STORAGE_KEY,
] as const;

/** Alias kept for callers that prefer the shorter registry name. */
export const APP_STORAGE_KEYS = APP_OWNED_STORAGE_KEYS;

export async function clearAllAppOwnedStorage(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([...APP_OWNED_STORAGE_KEYS]);
  } catch {
    // Best-effort cleanup: a storage failure must never block resetting the
    // in-memory app state or the workout flow.
  }
}
