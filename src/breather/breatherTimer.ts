export const BREATHER_DURATION_MS = 60 * 1000;
export const BREATHER_MIN_DURATION_MS = 45 * 1000;
export const BREATHER_MAX_DURATION_MS = 60 * 1000;

export const BREATHER_COPY =
  'Catch your breath and load up for Work set 1.';
export const BREATHER_SKIP_LABEL = 'Skip to set';

/**
 * Remaining breather time derived from a saved wall-clock end timestamp so
 * backgrounding or locking the screen never lets the countdown drift.
 */
export function getBreatherRemainingMs(
  breatherEndsAt: number,
  now: number
): number {
  return Math.max(0, breatherEndsAt - now);
}

/** Format remaining milliseconds as a compact tabular `1:00` countdown. */
export function formatBreatherTime(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function isBreatherComplete(remainingMs: number): boolean {
  return remainingMs <= 0;
}
