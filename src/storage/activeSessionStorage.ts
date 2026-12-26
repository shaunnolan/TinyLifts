import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  normalizeActiveSessionSnapshot,
  PersistedActiveSession,
} from '../session/activeSession';

export const ACTIVE_SESSION_STORAGE_KEY = 'tiny-lifts/active-session/v1';

export async function loadActiveSession(): Promise<PersistedActiveSession | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return normalizeActiveSessionSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

let writeQueue: Promise<void> = Promise.resolve();

/**
 * Saves the in-progress session snapshot immediately. Writes are serialized so
 * quick set/undo/timer transitions always land in order, and failures are
 * swallowed so persistence never interrupts a workout.
 */
export function saveActiveSession(
  snapshot: PersistedActiveSession
): Promise<void> {
  const payload = JSON.stringify(snapshot);
  writeQueue = writeQueue
    .then(() =>
      AsyncStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, payload)
    )
    .catch(() => {
      // Persistence is a convenience, never a gate on the workout flow.
    });
  return writeQueue;
}

/** Removes the persisted active session (Discard, Screen 5 commit, reset). */
export function clearActiveSession(): Promise<void> {
  writeQueue = writeQueue
    .then(() => AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY))
    .catch(() => {
      // Missing storage is already the desired state.
    });
  return writeQueue;
}

/** Resolves once every queued active-session write/clear has settled. */
export function flushActiveSessionPersistence(): Promise<void> {
  return writeQueue;
}

export async function clearActiveSessionStorage(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    // Ignore cleanup failures during reset.
  }
}
