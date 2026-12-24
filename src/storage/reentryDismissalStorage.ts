import AsyncStorage from '@react-native-async-storage/async-storage';

export const REENTRY_DISMISSAL_STORAGE_KEY =
  'tiny-lifts/reentry-dismissal/v1';

/**
 * Persisted payload shape:
 *   { "dismissedReentryForSessionId": "session-2" }
 *
 * The stored id is the `lastSession.id` the user dismissed the Shame-Free
 * Re-entry Card for. A cleared dismissal removes the key entirely. On read we
 * also tolerate legacy/plain-string payloads so corrupt or older data can
 * never crash launch.
 */
export interface PersistedReentryDismissal {
  dismissedReentryForSessionId: string | null;
}

function normalizeSessionId(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Defensively normalize a parsed dismissal payload: accepts the canonical
 * object shape or a bare session id string.
 */
export function normalizeReentryDismissal(raw: unknown): string | null {
  if (typeof raw === 'string') {
    return normalizeSessionId(raw);
  }
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    return normalizeSessionId(record.dismissedReentryForSessionId);
  }
  return null;
}

function parseStoredReentryDismissal(raw: string): string | null {
  try {
    return normalizeReentryDismissal(JSON.parse(raw));
  } catch {
    const trimmed = raw.trim();
    // Tolerate legacy plain-string session ids, but reject corrupt or
    // truncated JSON-looking payloads.
    if (trimmed.length === 0 || /^[[{"]/.test(trimmed)) {
      return null;
    }
    return normalizeSessionId(trimmed);
  }
}

export async function loadReentryDismissal(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(REENTRY_DISMISSAL_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return parseStoredReentryDismissal(raw);
  } catch {
    return null;
  }
}

let writeQueue: Promise<void> = Promise.resolve();

/**
 * Persist the dismissed re-entry session id. Passing null clears the stored
 * dismissal by removing the key. Writes are serialized so quick dismiss/clear
 * taps cannot land out of order, and failures are swallowed.
 */
export function saveReentryDismissal(sessionId: string | null): Promise<void> {
  const normalized = normalizeSessionId(sessionId);
  const payload =
    normalized === null
      ? null
      : JSON.stringify({
          dismissedReentryForSessionId: normalized,
        } as PersistedReentryDismissal);
  writeQueue = writeQueue
    .then(() =>
      payload === null
        ? AsyncStorage.removeItem(REENTRY_DISMISSAL_STORAGE_KEY)
        : AsyncStorage.setItem(REENTRY_DISMISSAL_STORAGE_KEY, payload)
    )
    .catch(() => {
      // Persistence is a convenience, never a gate on the workout flow.
    });
  return writeQueue;
}

/** Resolves once every queued dismissal write has settled. */
export function flushReentryDismissalPersistence(): Promise<void> {
  return writeQueue;
}

export async function clearReentryDismissalStorage(): Promise<void> {
  try {
    await AsyncStorage.removeItem(REENTRY_DISMISSAL_STORAGE_KEY);
  } catch {
    // Ignore cleanup failures during reset.
  }
}
