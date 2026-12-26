import { fmtKg } from './weight';

export type ProgressionBatteryMode = 'full' | 'half' | 'low';
export type ReducedProgressionBatteryMode = 'half' | 'low';

const REST_MISSED_REP_DETAIL_TAIL =
  ' reps logged. Same weight next time.';
const VAULT_MISSED_REP_AFFIRMATION_PREFIX = 'Gravity won a rep today — ';
const VAULT_MISSED_REP_LOGGED_SUFFIX = ' logged.';
const VAULT_MISSED_REP_AFFIRMATION_RECOVERY =
  ' Same weight next time; bank it and recover.';
const DELOAD_ROUNDING_NOTE = 'rounded down to the nearest loadable weight';
const DELOAD_NOTICE_EXPLANATION =
  `After 3 consecutive full shortfalls, the next target drops 10% — ${DELOAD_ROUNDING_NOTE}.`;
const MAINTENANCE_CUE =
  'Maintenance today — weight holds, no stall penalty.';

export const PROGRESSION_COPY = {
  shortSetMessage:
    "Gravity won that rep today — set logged. Rest up, we'll hit it again next time.",
  restMissedRepHeadline:
    'Gravity won that rep — set logged. Rest up for the next one.',
  deloadMessage: DELOAD_NOTICE_EXPLANATION,
  deloadNoticeExplanation: DELOAD_NOTICE_EXPLANATION,
  deloadRoundingNote: DELOAD_ROUNDING_NOTE,
  maintenanceCue: MAINTENANCE_CUE,
  restMissedRepDetailTail: REST_MISSED_REP_DETAIL_TAIL,
  vaultMissedRepAffirmationPrefix: VAULT_MISSED_REP_AFFIRMATION_PREFIX,
  vaultMissedRepLoggedSuffix: VAULT_MISSED_REP_LOGGED_SUFFIX,
  vaultMissedRepAffirmationRecovery: VAULT_MISSED_REP_AFFIRMATION_RECOVERY,
  formatDeloadNotice(newWeightKg: number): string {
    return `${DELOAD_NOTICE_EXPLANATION} New target: ${fmtKg(newWeightKg)} kg.`;
  },
  formatRestMissedRepDetail(reps: number, targetReps: number): string {
    return `${reps} of ${targetReps}${REST_MISSED_REP_DETAIL_TAIL}`;
  },
  formatVaultMissedRepAffirmation(
    reps: number,
    targetReps: number
  ): string {
    return `${VAULT_MISSED_REP_AFFIRMATION_PREFIX}${reps} of ${targetReps}${VAULT_MISSED_REP_LOGGED_SUFFIX}${VAULT_MISSED_REP_AFFIRMATION_RECOVERY}`;
  },
} as const;

export const SHORT_SET_MESSAGE = PROGRESSION_COPY.shortSetMessage;
export const REST_MISSED_REP_HEADLINE =
  PROGRESSION_COPY.restMissedRepHeadline;
export const DELOAD_MESSAGE = PROGRESSION_COPY.deloadMessage;

export const DELOAD_NOTICE_COPY = {
  caption: 'Next session',
  explanation: DELOAD_NOTICE_EXPLANATION,
  roundingNote: DELOAD_ROUNDING_NOTE,
  newTargetPrefix: 'New target:',
} as const;

/**
 * Plain, matter-of-fact deload note showing the new target load and the
 * inventory-rounded wording required by issue #63.
 */
export function formatDeloadNotice(newWeightKg: number): string {
  return `${DELOAD_NOTICE_COPY.explanation} ${DELOAD_NOTICE_COPY.newTargetPrefix} ${fmtKg(
    newWeightKg
  )} kg.`;
}

/** e.g. "Squat: 70 kg → 62.5 kg — rounded down to the nearest loadable weight." */
export function formatDeloadNoticeLine(
  liftName: string,
  previousWeightKg: number,
  newWeightKg: number
): string {
  return `${liftName}: ${fmtKg(previousWeightKg)} kg → ${fmtKg(
    newWeightKg
  )} kg — ${DELOAD_NOTICE_COPY.roundingNote}.`;
}

export const MAINTENANCE_CUE_COPY: Record<
  ProgressionBatteryMode,
  string | null
> = {
  full: null,
  half: MAINTENANCE_CUE,
  low: MAINTENANCE_CUE,
};

export function isMaintenanceBatteryMode(
  batteryMode: ProgressionBatteryMode
): batteryMode is ReducedProgressionBatteryMode {
  return batteryMode === 'half' || batteryMode === 'low';
}

/** Calm maintenance cue for half/low battery; returns null on full battery. */
export function getMaintenanceCue(
  batteryMode: ProgressionBatteryMode
): string | null {
  return isMaintenanceBatteryMode(batteryMode)
    ? MAINTENANCE_CUE_COPY[batteryMode]
    : null;
}

const REDUCED_HALF_BODY =
  'Half Battery plan done. Bank it now, or keep going with the full workout.';
const REDUCED_LOW_BODY =
  'Low Battery plan done. Bank it now, or keep going with the full workout.';

export const REDUCED_SESSION_CHOICE_COPY = {
  title: 'Reduced session complete.',
  halfBody: REDUCED_HALF_BODY,
  lowBody: REDUCED_LOW_BODY,
  finishCta: 'Finish & bank',
  keepGoingCta: 'Keep going',
  finishAccessibilityLabel: 'Finish workout and bank session',
  keepGoingAccessibilityLabel: 'Keep going with the full workout',
} as const;

export function formatReducedSessionChoiceBody(
  batteryMode: ReducedProgressionBatteryMode
): string {
  return batteryMode === 'low'
    ? REDUCED_SESSION_CHOICE_COPY.lowBody
    : REDUCED_SESSION_CHOICE_COPY.halfBody;
}

export function getReducedSessionChoiceCopy(
  batteryMode: ReducedProgressionBatteryMode
) {
  return {
    title: REDUCED_SESSION_CHOICE_COPY.title,
    body: formatReducedSessionChoiceBody(batteryMode),
    finishLabel: REDUCED_SESSION_CHOICE_COPY.finishCta,
    finishAccessibilityLabel:
      REDUCED_SESSION_CHOICE_COPY.finishAccessibilityLabel,
    keepGoingLabel: REDUCED_SESSION_CHOICE_COPY.keepGoingCta,
    keepGoingAccessibilityLabel:
      REDUCED_SESSION_CHOICE_COPY.keepGoingAccessibilityLabel,
  };
}

export const PROGRESSION_POLICY = {
  bannedShameTerms: ['failed', 'missed', 'stalled'],
  restMissedRepHeadlineBannedPhrases: ['next time'],
  vaultAffirmationBannedPhrases: ['rest up'],
  /** Retired fixed-2.5 kg deload rounding phrase from pre-#63 specs. */
  retiredDeloadRoundingPhrase: 'nearest 2.5 kg',
  retiredDeloadRoundingPattern: /nearest\s*2\.5\s*kg/i,
  /** Inventory-rounded deload notice must keep this wording. */
  deloadRoundingPhrase: 'rounded down to the nearest loadable weight',
  /** Running stall counters (1/3, 2/3) are hidden from all UI copy. */
  hiddenStallCounterPattern: /\b(?:[12]\s*\/\s*3|try\s+[12]\s+of\s+3)\b/i,
} as const;
