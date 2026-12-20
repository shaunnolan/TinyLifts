import {
  BATTERY_META,
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  LIFT_NAMES,
  nextWorkoutId,
  ProgramId,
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

export const DEFAULT_EFFORT_LEVEL: EffortLevel = 'solid';

export function effortLabel(effort: EffortLevel): string {
  return EFFORT_OPTIONS.find((option) => option.id === effort)?.label ?? 'Solid';
}

export function formatCarryoverSummary(
  effort: EffortLevel,
  note: string
): string {
  const trimmed = note.trim();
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
  effort: EffortLevel;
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

/**
 * Forward Momentum Bridge: derive the very first action of the next workout
 * in the program rotation (`Next up: Squat — Empty Bar (20 kg × 5 reps) · Spot saved.`).
 */
export function buildNextUp(
  programId: ProgramId,
  workoutId: WorkoutId
): NextUpSummary {
  const nextId = nextWorkoutId(workoutId);
  const plan = generateSessionPlan(programId, nextId, 'full');
  const firstExercise = plan.exercises[0];
  const liftName = firstExercise?.name ?? 'Squat';
  const reps = firstExercise?.warmUpReps || 5;
  const weightKg = DEFAULT_BAR_WEIGHT_KG;

  return {
    workoutId: nextId,
    liftName,
    weightKg,
    reps,
    label: `Next up: ${liftName} — Empty Bar (${formatWeightKg(
      weightKg
    )} kg × ${reps} reps) · Spot saved.`,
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
    return LIFT_NAMES[firstCompleted.liftId];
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
    parts.push(`${completedSets.length} logged set${completedSets.length === 1 ? '' : 's'}`);
  }
  return parts.join(' • ');
}

export function totalCompletedReps(
  completedSets: readonly CompletedSetRecord[]
): number {
  return completedSets.reduce((sum, set) => sum + set.reps, 0);
}
