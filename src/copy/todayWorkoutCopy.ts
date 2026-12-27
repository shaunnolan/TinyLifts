import { formatWeightKg } from './weight';

export const TODAY_WORKOUT_COPY = {
  linkLabel: "See today's workout →",
  linkAccessibilityLabel: "See today's workout",
  title: "Today's workout",
  close: 'Close',
  closeGlyph: '×',
  closeAccessibilityLabel: 'Close',
  adjustedSuffix: ' adjusted for today.',
  halfUnchangedException: 'Stays 1 × 5',
  emptyBarException: 'Empty bar',
  readOnlyNote:
    'Read-only. Warm-ups scale automatically; adjust weights from any active work set.',
} as const;

export const TODAY_WORKOUT_POLICY = {
  retiredArtifacts: [
    'View full overview',
    'Squat first • Bench next • Row last',
    'From 5 × 5 baseline',
    'From 5x5 baseline',
  ],
  bannedToneTerms: ['failed', 'missed', 'stalled', 'overdue', 'streak'],
  hiddenStallCounterPattern: /\b(?:\d\/\d|Try \d of \d)\b/i,
} as const;

/** Displays the program name with a true multiplication sign (5×5). */
export function formatTodayWorkoutProgramName(programName: string): string {
  return programName.replace(/(\d+)\s*[x×]\s*(\d+)/gi, '$1×$2');
}

export function formatTodayWorkoutProgramContext(
  programName: string,
  batteryMode: 'low' | 'half' | 'full'
): string {
  const displayName = formatTodayWorkoutProgramName(programName);
  return batteryMode === 'full'
    ? displayName
    : `${displayName}${TODAY_WORKOUT_COPY.adjustedSuffix}`;
}

/** e.g. `5 × 5 @ 70 kg`, `3 × 5 @ 50 kg`, `1 × 5 @ 85 kg`. */
export function formatTodayWorkoutTargetLine(
  prescribedSets: number,
  targetReps: number,
  effectiveWeightKg: number
): string {
  return `${prescribedSets} × ${targetReps} @ ${formatWeightKg(
    effectiveWeightKg
  )} kg`;
}

export function allTodayWorkoutCopy(): string[] {
  return [
    TODAY_WORKOUT_COPY.linkLabel,
    TODAY_WORKOUT_COPY.linkAccessibilityLabel,
    TODAY_WORKOUT_COPY.title,
    TODAY_WORKOUT_COPY.close,
    TODAY_WORKOUT_COPY.closeAccessibilityLabel,
    TODAY_WORKOUT_COPY.halfUnchangedException,
    TODAY_WORKOUT_COPY.emptyBarException,
    TODAY_WORKOUT_COPY.readOnlyNote,
    formatTodayWorkoutProgramContext('StrongLifts 5x5', 'full'),
    formatTodayWorkoutProgramContext('StrongLifts 5x5', 'half'),
    formatTodayWorkoutProgramContext('StrongLifts 5x5', 'low'),
    formatTodayWorkoutTargetLine(5, 5, 70),
    formatTodayWorkoutTargetLine(1, 5, 85),
  ];
}
