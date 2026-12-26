import { SINGLE_CUE_THRESHOLD_MS } from './restTimer';

/** The T-minus 30s single cue is scheduled this far before the rest end. */
export const REST_CUE_LEAD_TIME_MS = SINGLE_CUE_THRESHOLD_MS;

export type RestCueSchedulePhase =
  | 'launch'
  | 'active'
  | 'breather'
  | 'rest'
  | 'stationShift'
  | 'banked';

export interface RestCueScheduleInput {
  phase: RestCueSchedulePhase;
  restEndsAt: number | null | undefined;
  restCuePlayed: boolean;
  restCueScheduledFor?: number | null;
  now: number;
  /**
   * False when the active rest follows a warm-up (legacy final-warm-up rest
   * fallback) rather than a completed work set. Defaults to true so callers
   * that only model Screen 3 work-set rest keep working.
   */
  isWorkSetRest?: boolean;
}

/** Wall-clock timestamp when the T-minus 30s cue should fire. */
export function getRestCueTargetAt(restEndsAt: number): number {
  return restEndsAt - REST_CUE_LEAD_TIME_MS;
}

/** Remaining time derived strictly from the saved end timestamp. */
export function getRestCueRemainingMs(
  restEndsAt: number,
  now: number
): number {
  return Math.max(0, restEndsAt - now);
}

/**
 * The local T-minus 30s cue is scheduled only for an active Screen 3
 * work-set rest whose remaining time is strictly greater than 30s, has not
 * already fired for this rest interval, and is not already scheduled for the
 * same end timestamp. Breather, exercise transition rest card, active set,
 * station shift, and 0:00 never schedule a cue.
 */
export function shouldScheduleRestCue(input: RestCueScheduleInput): boolean {
  if (input.phase !== 'rest') {
    return false;
  }
  if (input.isWorkSetRest === false) {
    return false;
  }
  const { restEndsAt, now } = input;
  if (typeof restEndsAt !== 'number' || !Number.isFinite(restEndsAt)) {
    return false;
  }
  if (!Number.isFinite(now)) {
    return false;
  }
  if (input.restCuePlayed) {
    return false;
  }
  const remainingMs = restEndsAt - now;
  if (remainingMs <= SINGLE_CUE_THRESHOLD_MS) {
    return false;
  }
  const targetAt = getRestCueTargetAt(restEndsAt);
  if (input.restCueScheduledFor === targetAt) {
    return false;
  }
  return true;
}

/** Whole-second delay for the notification trigger, clamped to at least 1s. */
export function getRestCueDelaySeconds(targetAt: number, now: number): number {
  return Math.max(1, Math.ceil((targetAt - now) / 1000));
}
