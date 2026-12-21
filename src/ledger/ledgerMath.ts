import {
  BATTERY_META,
  BatteryLevel,
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  LiftId,
  LIFT_NAMES,
  nextWorkoutId,
  PROGRAMS,
  ProgramId,
  setKey,
  WorkoutId,
} from '../program/programEngine';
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
  { id: 'easy', label: 'Easy' },
  { id: 'solid', label: 'Solid' },
  { id: 'grind', label: 'Grind' },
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
    return `Last time: "${trimmed}"`;
  }
  return trimmed
    ? `Last time: ${effortLabel(effort)} — "${trimmed}"`
    : `Last time: ${effortLabel(effort)}`;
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
  return LIFT_NAMES[liftId]
    .split(' ')
    .map((word, index) =>
      index === 0 ? word : word.charAt(0).toLowerCase() + word.slice(1)
    )
    .join(' ');
}

/**
 * Forward Momentum Bridge: derive the actual next queued lift. If the last
 * completed lift still has unfinished sets in this session's plan, it remains
 * next. Otherwise advance through the current workout's lift queue and only
 * rotate to the next workout once the last scheduled lift is complete.
 */
export function buildNextUp(
  programId: ProgramId,
  workoutId: WorkoutId,
  completedSets: readonly CompletedSetRecord[] = [],
  battery: BatteryLevel = 'full'
): NextUpSummary {
  const currentWorkout = PROGRAMS[programId].workouts[workoutId];
  const nextId = nextWorkoutId(workoutId);
  let targetWorkoutId: WorkoutId = nextId;
  let targetLiftId: LiftId = PROGRAMS[programId].workouts[nextId][0].liftId;

  if (completedSets.length > 0) {
    const lastCompletedLift =
      completedSets[completedSets.length - 1].liftId;
    const plan = generateSessionPlan(programId, workoutId, battery);
    const plannedForLift = expandPlanSets(plan).filter(
      (set) => set.liftId === lastCompletedLift
    );
    const doneKeys = new Set(
      completedSets.map((set) => setKey(set.liftId, set.role, set.ordinal))
    );
    const liftComplete =
      plannedForLift.length > 0 &&
      plannedForLift.every((set) => doneKeys.has(set.key));

    if (!liftComplete) {
      targetWorkoutId = workoutId;
      targetLiftId = lastCompletedLift;
    } else {
      const currentIndex = currentWorkout.findIndex(
        (exercise) => exercise.liftId === lastCompletedLift
      );
      if (currentIndex >= 0 && currentIndex < currentWorkout.length - 1) {
        targetWorkoutId = workoutId;
        targetLiftId = currentWorkout[currentIndex + 1].liftId;
      } else {
        const nextWorkout = PROGRAMS[programId].workouts[nextId];
        targetWorkoutId = nextId;
        targetLiftId = nextWorkout[0].liftId;
      }
    }
  }

  const targetExercise =
    PROGRAMS[programId].workouts[targetWorkoutId].find(
      (exercise) => exercise.liftId === targetLiftId
    ) ?? PROGRAMS[programId].workouts[targetWorkoutId][0];
  const liftName = sentenceCaseLiftName(targetLiftId);
  const reps = targetExercise?.reps ?? 5;
  const weightKg = DEFAULT_BAR_WEIGHT_KG;

  return {
    workoutId: targetWorkoutId,
    liftName,
    weightKg,
    reps,
    label: `Next up: ${liftName} — Empty bar (${formatWeightKg(
      weightKg
    )} kg × ${reps})`,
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
  return plan.exercises[0]?.name ?? 'Squat';
}

export function formatVaultSessionLabel(
  liftName: string,
  battery: BatteryLevel
): string {
  return `${liftName} — ${BATTERY_META[battery].label} Session`;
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
      `${workSets} ${workSets === 1 ? 'top set' : 'top sets'} of ${formatWeightKg(
        targetWeightKg
      )} kg`
    );
  }
  if (warmupSets > 0) {
    parts.push(`${formatWeightKg(barWeightKg)} kg warm-up`);
  }
  if (parts.length === 0) {
    parts.push(
      `${completedSets.length} logged set${
        completedSets.length === 1 ? '' : 's'
      }`
    );
  }
  return parts.join(' • ');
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
    return 'Session';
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
      .join('/')} kg`;
    const stats =
      repsValues.length === 1
        ? `${sets.length} × ${repsValues[0]} @ ${weightLabel}`
        : (() => {
            const totalReps = sets.reduce((sum, set) => sum + set.reps, 0);
            return `${sets.length} sets · ${totalReps} ${
              totalReps === 1 ? 'rep' : 'reps'
            } @ ${weightLabel}`;
          })();
    return { name: sentenceCaseLiftName(liftId), stats };
  });

  if (segments.length === 1) {
    return `${segments[0].name} • ${segments[0].stats}`;
  }
  return segments.map((segment) => `${segment.name} ${segment.stats}`).join(' • ');
}

/** e.g. "1 session" / "2 sessions". */
export function formatSessionCount(count: number): string {
  return `${count} ${count === 1 ? 'session' : 'sessions'}`;
}
