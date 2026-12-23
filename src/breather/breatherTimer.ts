export {
  BREATHER_COPY,
  BREATHER_CTA_LABEL,
  BREATHER_SKIP_LABEL,
} from '../copy/restCopy';

export const BREATHER_DURATION_MS = 60 * 1000;
export const BREATHER_MIN_DURATION_MS = 45 * 1000;
export const BREATHER_MAX_DURATION_MS = 60 * 1000;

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

/** Format remaining milliseconds as a zero-padded tabular `MM:SS` countdown. */
export function formatBreatherTime(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0'
  )}`;
}

/** Shrinking linear progress value in the range 0..1. */
export function getBreatherProgress(
  remainingMs: number,
  durationMs: number = BREATHER_DURATION_MS
): number {
  if (durationMs <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, remainingMs / durationMs));
}

export function isBreatherComplete(remainingMs: number): boolean {
  return remainingMs <= 0;
}
