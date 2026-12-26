export const UNDO_COPY = {
  undoLabel: 'Undo',
  /** Quiet inline link shown on the Pre-work Set Breather after the final warm-up. */
  warmupLink: 'Logged warm-up · Undo',
} as const;

/**
 * Quiet inline Undo link for a just-logged work set (Screen 3 rest and
 * Screen 4 station shift): `Logged {reps} rep(s) · Undo`.
 */
export function formatUndoWorkSetLink(reps: number): string {
  const safeReps = Number.isFinite(reps) ? Math.max(0, Math.round(reps)) : 0;
  return `Logged ${safeReps} ${safeReps === 1 ? 'rep' : 'reps'} · Undo`;
}

/** Returns the shared Undo link label for whichever set kind was logged. */
export function formatUndoLinkForSet(set: {
  role: 'warmup' | 'work';
  reps: number;
}): string {
  return set.role === 'warmup'
    ? UNDO_COPY.warmupLink
    : formatUndoWorkSetLink(set.reps);
}

/** Calm Pause workout sheet copy shown on Android back during active phases. */
export const PAUSE_WORKOUT_COPY = {
  title: 'Pause workout?',
  keepLifting: 'Keep lifting',
  saveAndLeave: 'Save & leave',
  discardWorkout: 'Discard workout',
  discardConfirmTitle: 'Discard this workout?',
  discardConfirmAction: 'Discard',
  discardConfirmKeepLifting: 'Keep lifting',
} as const;

/** Quiet neutral Launch card copy for a stale (>= 24h) unfinished session. */
export const UNFINISHED_WORKOUT_COPY = {
  title: 'Unfinished workout',
  body: 'Pick up where you left off, or start fresh.',
  resume: 'Resume',
  discard: 'Discard',
} as const;

export const RECOVERY_COPY_POLICY = {
  /** Never render an exact elapsed day/week/month count in recovery UI copy. */
  exactDayCountPattern: /\b\d+\+?\s*[- ]?\s*(?:days?|weeks?|months?)\b/i,
  /** Calm, anti-shame tone terms that must never appear in recovery copy. */
  bannedToneTerms: [
    'failed',
    'failure',
    'missed',
    'stalled',
    'overdue',
    'broken',
    'streak',
    'lazy',
    'shame',
    'guilt',
    'guilty',
    'punishment',
    'punished',
  ],
  /** Uppercase status labels that must stay out of recovery UI copy. */
  bannedStatusLabels: ['FAILED', 'MISSED', 'STALLED'],
} as const;

export function allRecoveryCopy(): string[] {
  return [
    formatUndoWorkSetLink(1),
    formatUndoWorkSetLink(5),
    UNDO_COPY.warmupLink,
    ...Object.values(PAUSE_WORKOUT_COPY),
    ...Object.values(UNFINISHED_WORKOUT_COPY),
  ];
}
