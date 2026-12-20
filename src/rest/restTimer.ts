export const REST_DURATION_MS = 3 * 60 * 1000;
export const SINGLE_CUE_THRESHOLD_MS = 30 * 1000;
export const REST_SNACK_INTERVAL_MS = 20 * 1000;
export const REST_EXTEND_STEP_MS = 30 * 1000;
export const REST_MAX_DURATION_MS = 7 * 60 * 1000;
export const SINGLE_CUE_REARM_THRESHOLD_MS = 60 * 1000;

export const REST_SNACKS = [
  'Mobility snack: 3 deep bodyweight hip hinges',
  'Bar check: Are collars locked?',
  'Focus: Where are your eyes looking on rep 1?',
] as const;

export const SINGLE_CUE_HEADLINE = 'Time to step up';
export const SINGLE_CUE_BODY =
  "Get positioned and lift whenever you're ready — don't wait on the timer.";
export const SINGLE_CUE_SUBTEXT =
  'Put down phone, set grip, find footing, and lift when braced.';

export type RestStage = 'snacks' | 'single-cue' | 'complete';

/**
 * Remaining rest time derived from a saved wall-clock end timestamp so that
 * backgrounding or locking the screen never lets the countdown drift.
 */
export function getRestRemainingMs(
  restEndsAt: number,
  now: number
): number {
  return Math.max(0, restEndsAt - now);
}

export function getRestElapsedMs(
  remainingMs: number,
  durationMs: number = REST_DURATION_MS
): number {
  if (durationMs <= 0) {
    return 0;
  }
  return Math.min(durationMs, Math.max(0, durationMs - remainingMs));
}

/** Format remaining milliseconds as a tabular `MM:SS` countdown. */
export function formatRestTime(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0'
  )}`;
}

/** Rest Snacks rotate every 20 seconds of elapsed rest. */
export function getRestSnackIndex(elapsedMs: number): number {
  const snackCount: number = REST_SNACKS.length;
  if (snackCount === 0) {
    return 0;
  }
  const safeElapsed = Math.max(0, elapsedMs);
  return Math.floor(safeElapsed / REST_SNACK_INTERVAL_MS) % snackCount;
}

export function getRestSnack(elapsedMs: number): string {
  return REST_SNACKS[getRestSnackIndex(elapsedMs)];
}

/** Rest Snacks are active from 03:00 through 00:31, then yield to the cue. */
export function isRestSnackVisible(remainingMs: number): boolean {
  return remainingMs > SINGLE_CUE_THRESHOLD_MS;
}

/**
 * The Single-Cue is due once when remaining time is inside the final 30
 * seconds. It is never due at exactly 0:00 so the expiry stays silent.
 */
export function isSingleCueDue(remainingMs: number): boolean {
  return remainingMs > 0 && remainingMs <= SINGLE_CUE_THRESHOLD_MS;
}

export function getRestStage(remainingMs: number): RestStage {
  if (remainingMs <= 0) {
    return 'complete';
  }
  if (remainingMs <= SINGLE_CUE_THRESHOLD_MS) {
    return 'single-cue';
  }
  return 'snacks';
}

/** Shrinking progress bar value in the range 0..1. */
export function getRestProgress(
  remainingMs: number,
  durationMs: number = REST_DURATION_MS
): number {
  if (durationMs <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, remainingMs / durationMs));
}

/** Whether the active rest interval can still be extended without hitting 7:00. */
export function canExtendRest(remainingMs: number): boolean {
  return remainingMs > 0 && remainingMs < REST_MAX_DURATION_MS;
}

export interface RestExtension {
  restEndsAt: number;
  addedMs: number;
  remainingMs: number;
}

/**
 * Adds the extension step to a rest interval while clamping its remaining
 * time to the 7:00 soft ceiling. Timestamps stay wall-clock based.
 */
export function resolveRestExtension(
  restEndsAt: number,
  now: number,
  stepMs: number = REST_EXTEND_STEP_MS,
  maxRemainingMs: number = REST_MAX_DURATION_MS
): RestExtension {
  const remainingMs = getRestRemainingMs(restEndsAt, now);
  if (remainingMs <= 0) {
    return { restEndsAt, addedMs: 0, remainingMs };
  }
  const addedMs = Math.max(
    0,
    Math.min(stepMs, maxRemainingMs - remainingMs)
  );
  return {
    restEndsAt: restEndsAt + addedMs,
    addedMs,
    remainingMs: remainingMs + addedMs,
  };
}

/**
 * After an extension, only re-arm the single cue when it already played and
 * the new remaining time is pushed strictly above 1:00. Small bumps inside
 * the final minute leave the cue spent.
 */
export function shouldKeepRestCuePlayed(
  restCuePlayed: boolean,
  extendedRemainingMs: number
): boolean {
  return restCuePlayed && extendedRemainingMs <= SINGLE_CUE_REARM_THRESHOLD_MS;
}
