import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  normalizeProgressionState,
  PersistedProgressionState,
} from '../program/progression';

export const PROGRESSION_STORAGE_KEY = 'tiny-lifts/progression/v1';

export async function loadProgressionState(): Promise<PersistedProgressionState | null> {
  try {
    const raw = await AsyncStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return normalizeProgressionState(JSON.parse(raw));
  } catch {
    return null;
  }
}

let writeQueue: Promise<void> = Promise.resolve();

export function saveProgressionState(
  state: PersistedProgressionState
): Promise<void> {
  const payload = JSON.stringify(state);
  writeQueue = writeQueue
    .then(() => AsyncStorage.setItem(PROGRESSION_STORAGE_KEY, payload))
    .catch(() => {
      // Local persistence should never interrupt an active workout.
    });
  return writeQueue;
}

export function flushProgressionPersistence(): Promise<void> {
  return writeQueue;
}

export async function clearProgressionStorage(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PROGRESSION_STORAGE_KEY);
  } catch {
    // Ignore cleanup failures.
  }
}
