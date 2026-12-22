import {
  BATTERY_META,
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  LiftId,
  LIFT_NAMES,
  nextWorkoutId,
  PROGRAMS,
  ProgramId,
  WorkoutId,
} from '../program/programEngine';
import {
  CARRYOVER_COPY,
  EFFORT_COPY,
  HERO_SUMMARY_COPY,
  VAULT_COPY,
} from '../copy/ledgerCopy';
import {
  formatNextUpLabel,
  sentenceCaseLiftName as sentenceCaseLiftNameFromCopy,
} from '../copy/format';
import {
  DEFAULT_BAR_WEIGHT_KG,
  formatWeightKg,
  roundPlateWeight,
} from '../solver/plateSolver';

export type EffortLevel = 'easy' | 'solid' | 'grind';

export const EFFORT_OPTIONS: ReadonlyArray<{
  id: EffortLevel;
  label: string;
}> = [
  { id: 'easy', label: EFFORT_COPY.easy },
  { id: 'solid', label: EFFORT_COPY.solid },
  { id: 'grind', label: EFFORT_COPY.grind },
];

/** No effort chip is pre-selected; effort is only stored when tapped. */
export const DEFAULT_EFFORT_LEVEL: EffortLevel | null = null;

export function effortLabel(effort: EffortLevel): string {
  return EFFORT_OPTIONS.find((option) => option.id === effort)?.label ?? effort;
}

export function formatCarryoverSummary(
  effort: EffortLevel | null,
  note: string
): string {
  const trimmed = note.trim();
  if (!effort && !trimmed) {
    return '';
  }
  if (!effort) {
    return `${CARRYOVER_COPY.prefix} ${CARRYOVER_COPY.quote}${trimmed}${CARRYOVER_COPY.quote}`;
  }
  return trimmed
    ? `${CARRYOVER_COPY.prefix} ${effortLabel(effort)}${CARRYOVER_COPY.effortSeparator}${CARRYOVER_COPY.quote}${trimmed}${CARRYOVER_COPY.quote}`
    : `${CARRYOVER_COPY.prefix} ${effortLabel(effort)}`;
}

export interface BankedSessionLog {
  id: string;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  completedSets: CompletedSetRecord[];
  addedKg: number;
  effort: EffortLevel | null;
  note: string;
  safeBonus: boolean;
  nextUpWorkoutId: WorkoutId;
  nextUpLabel: string;
  bankedAt: string;
}

export interface LifetimeBankLedger {
  lifetimeBankKg: number;
  sessionsBanked: number;
  lastSession: BankedSessionLog | null;
  sessionHistory: BankedSessionLog[];
  feedbackMuted: boolean;
}

export const EMPTY_LIFETIME_LEDGER: LifetimeBankLedger = {
  lifetimeBankKg: 0,
  sessionsBanked: 0,
  lastSession: null,
  sessionHistory: [],
  feedbackMuted: false,
};

export const MAX_SESSION_HISTORY = 50;

/**
 * Effective load for a completed set. Warm-up sets use the empty bar weight;
 * work sets use the session's target weight.
 */
export function effectiveSetWeightKg(
  set: Pick<CompletedSetRecord, 'role'>,
  targetWeightKg: number,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): number {
  if (set.role === 'warmup') {
    return barWeightKg;
  }
  return targetWeightKg;
}

/**
 * Additive lifetime ledger formula: sum of (reps × effective weight) across
 * every actually completed set. Warm-up reps count at bar weight; work reps
 * count at the session target weight.
 */
export function computeBankedKg(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): number {
  const total = completedSets.reduce((sum, set) => {
    const weightKg = effectiveSetWeightKg(set, targetWeightKg, barWeightKg);
    return sum + set.reps * weightKg;
  }, 0);
  return roundPlateWeight(total);
}

export interface NextUpSummary {
  workoutId: WorkoutId;
  liftName: string;
  weightKg: number;
  reps: number;
  label: string;
}

/** e.g. "Bench Press" -> "Bench press". */
export function sentenceCaseLiftName(liftId: LiftId): string {
  return sentenceCaseLiftNameFromCopy(liftId);
}

/**
 * Forward Momentum Bridge: banking any session advances to the next scheduled
 * workout, so the bridge previews that upcoming workout and its first lift.
 */
export function buildNextUp(
  programId: ProgramId,
  workoutId: WorkoutId,
  _completedSets?: readonly CompletedSetRecord[],
  _battery?: BatteryLevel
): NextUpSummary {
  const nextId = nextWorkoutId(workoutId);
  const nextWorkout = PROGRAMS[programId].workouts[nextId];
  const firstExercise = nextWorkout[0];
  const liftId = firstExercise?.liftId ?? 'squat';
  const liftName = sentenceCaseLiftName(liftId);
  const reps = firstExercise?.reps ?? 5;
  const weightKg = DEFAULT_BAR_WEIGHT_KG;

  return {
    workoutId: nextId,
    liftName,
    weightKg,
    reps,
    label: formatNextUpLabel({
      workoutId: nextId,
      liftName,
      reps,
      weightKg,
    }),
  };
}

export function sessionPrimaryLiftName(
  programId: ProgramId,
  workoutId: WorkoutId,
  battery: BatteryLevel,
  completedSets: readonly CompletedSetRecord[]
): string {
  const plan = generateSessionPlan(programId, workoutId, battery);
  const firstCompleted = completedSets[0];
  if (firstCompleted) {
    return sentenceCaseLiftName(firstCompleted.liftId);
  }
  return plan.exercises[0]?.name ?? LIFT_NAMES.squat;
}

export function formatVaultSessionLabel(
  liftName: string,
  battery: BatteryLevel
): string {
  return `${liftName}${VAULT_COPY.sessionSeparator}${
    BATTERY_META[battery].label
  } ${VAULT_COPY.sessionSuffix}`;
}

export function formatVaultDetails(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): string {
  const workSets = completedSets.filter((set) => set.role === 'work').length;
  const warmupSets = completedSets.filter(
    (set) => set.role === 'warmup'
  ).length;
  const parts: string[] = [];

  if (workSets > 0) {
    parts.push(
      `${workSets} ${
        workSets === 1 ? VAULT_COPY.topSetSingular : VAULT_COPY.topSetPlural
      } ${VAULT_COPY.topSetOf} ${formatWeightKg(
        targetWeightKg
      )} ${VAULT_COPY.weightUnit}`
    );
  }
  if (warmupSets > 0) {
    parts.push(
      `${formatWeightKg(barWeightKg)} ${VAULT_COPY.weightUnit} ${
        VAULT_COPY.warmupLabel
      }`
    );
  }
  if (parts.length === 0) {
    parts.push(
      `${completedSets.length} ${
        completedSets.length === 1
          ? VAULT_COPY.loggedSetSingular
          : VAULT_COPY.loggedSetPlural
      }`
    );
  }
  return parts.join(VAULT_COPY.detailSeparator);
}

export function totalCompletedReps(
  completedSets: readonly CompletedSetRecord[]
): number {
  return completedSets.reduce((sum, set) => sum + set.reps, 0);
}

/**
 * Concise sets × reps @ weight summary, e.g.:
 * - "Squat • 1 × 5 @ 20 kg" (single lift / single weight)
 * - "Squat • 2 × 5 @ 20/70 kg" (warm-up + work weight)
 * - "Squat 6 × 5 @ 20 kg • Bench press 5 × 5 @ 20 kg" (multi-lift)
 */
export function formatHeroSessionSummary(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): string {
  if (completedSets.length === 0) {
    return HERO_SUMMARY_COPY.empty;
  }

  const setsByLift = new Map<LiftId, CompletedSetRecord[]>();
  for (const set of completedSets) {
    const existing = setsByLift.get(set.liftId);
    if (existing) {
      existing.push(set);
    } else {
      setsByLift.set(set.liftId, [set]);
    }
  }

  const segments = [...setsByLift.entries()].map(([liftId, sets]) => {
    const repsValues = Array.from(new Set(sets.map((set) => set.reps)));
    const weights: number[] = [];
    for (const set of sets) {
      const weightKg = effectiveSetWeightKg(set, targetWeightKg);
      if (!weights.some((existing) => Math.abs(existing - weightKg) < 1e-9)) {
        weights.push(weightKg);
      }
    }
    const weightLabel = `${weights
      .map((weight) => formatWeightKg(weight))
      .join(HERO_SUMMARY_COPY.weightJoin)} ${HERO_SUMMARY_COPY.weightUnit}`;
    const stats =
      repsValues.length === 1
        ? `${sets.length}${HERO_SUMMARY_COPY.timesSeparator}${repsValues[0]}${HERO_SUMMARY_COPY.atSeparator}${weightLabel}`
        : (() => {
            const totalReps = sets.reduce((sum, set) => sum + set.reps, 0);
            return `${sets.length} ${HERO_SUMMARY_COPY.setsWord}${HERO_SUMMARY_COPY.setsSeparator}${totalReps} ${
              totalReps === 1
                ? HERO_SUMMARY_COPY.repSingular
                : HERO_SUMMARY_COPY.repPlural
            }${HERO_SUMMARY_COPY.atSeparator}${weightLabel}`;
          })();
    return { name: sentenceCaseLiftName(liftId), stats };
  });

  if (segments.length === 1) {
    return `${segments[0].name}${HERO_SUMMARY_COPY.liftSeparator}${segments[0].stats}`;
  }
  return segments
    .map((segment) => `${segment.name} ${segment.stats}`)
    .join(HERO_SUMMARY_COPY.multiLiftSeparator);
}

export { formatSessionCount } from '../copy/format';
