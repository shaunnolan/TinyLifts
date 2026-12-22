import {
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  getCurrentPlannedSet,
  LIFT_NAMES,
  LiftId,
  nextWorkoutId,
  ProgramId,
  WorkoutId,
} from '../program/programEngine';
import { getSetTargetWeightKg, WorkingWeightsKg } from '../program/liftWeights';
import { DEFAULT_BAR_WEIGHT_KG, formatWeightKg } from '../solver/plateSolver';
import { WIDGET_START_URL } from './widgetDeepLink';

export const WIDGET_BRAND = 'TINY LIFTS';
export const WIDGET_START_LABEL = 'Start';
export const DEFAULT_WIDGET_NEXT_LABEL =
  'Next: Squat — Empty Bar (5 reps × 20 kg)';

export type WidgetPhase =
  | 'launch'
  | 'active'
  | 'breather'
  | 'rest'
  | 'stationShift'
  | 'banked';

export interface WidgetSnapshotSource {
  phase: WidgetPhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  liftWeights: WorkingWeightsKg;
  completedSets: readonly CompletedSetRecord[];
}

export interface WidgetSnapshot {
  brand: string;
  nextLabel: string;
  startLabel: string;
  deepLink: string;
}

/** e.g. "Bench Press" -> "Bench press", "Squat" -> "Squat". */
export function sentenceCaseLiftName(liftId: LiftId): string {
  return LIFT_NAMES[liftId]
    .split(' ')
    .map((word, index) =>
      index === 0 ? word : word.charAt(0).toLowerCase() + word.slice(1)
    )
    .join(' ');
}

/**
 * Widget copy always names the immediate next physical action:
 * - Next: Squat — Empty Bar (5 reps × 20 kg)
 * - Next: Squat — 70 kg (5 reps)
 */
export function formatWidgetNextAction(
  liftName: string,
  reps: number,
  weightKg: number,
  isEmptyBar: boolean = weightKg <= DEFAULT_BAR_WEIGHT_KG
): string {
  const formattedWeight = formatWeightKg(weightKg);
  if (isEmptyBar) {
    return `Next: ${liftName} — Empty Bar (${reps} reps × ${formattedWeight} kg)`;
  }
  return `Next: ${liftName} — ${formattedWeight} kg (${reps} reps)`;
}

function buildDefaultNextLabel(
  plan: ReturnType<typeof generateSessionPlan>
): string {
  const firstExercise = plan.exercises[0];
  if (!firstExercise) {
    return DEFAULT_WIDGET_NEXT_LABEL;
  }
  return formatWidgetNextAction(
    sentenceCaseLiftName(firstExercise.liftId),
    firstExercise.warmUpReps,
    DEFAULT_BAR_WEIGHT_KG,
    true
  );
}

export function buildWidgetSnapshot(
  source: WidgetSnapshotSource
): WidgetSnapshot {
  let nextLabel: string;

  if (
    source.phase === 'active' ||
    source.phase === 'breather' ||
    source.phase === 'rest' ||
    source.phase === 'stationShift'
  ) {
    const plan = generateSessionPlan(
      source.programId,
      source.workoutId,
      source.battery
    );
    const currentSet = getCurrentPlannedSet(
      plan,
      [...source.completedSets],
      source.liftWeights
    );
    if (currentSet) {
      const weightKg = getSetTargetWeightKg(currentSet, source.liftWeights);
      nextLabel = formatWidgetNextAction(
        sentenceCaseLiftName(currentSet.liftId),
        currentSet.reps,
        weightKg,
        weightKg <= DEFAULT_BAR_WEIGHT_KG
      );
    } else {
      const nextPlan = generateSessionPlan(
        source.programId,
        nextWorkoutId(source.workoutId),
        'full'
      );
      nextLabel = buildDefaultNextLabel(nextPlan);
    }
  } else {
    // Banking advances the stored workoutId once, so a banked session is
    // already pointing at the next scheduled workout.
    const battery = source.phase === 'banked' ? 'full' : source.battery;
    const plan = generateSessionPlan(
      source.programId,
      source.workoutId,
      battery
    );
    nextLabel = buildDefaultNextLabel(plan);
  }

  return {
    brand: WIDGET_BRAND,
    nextLabel,
    startLabel: WIDGET_START_LABEL,
    deepLink: WIDGET_START_URL,
  };
}

export function buildDefaultWidgetSnapshot(): WidgetSnapshot {
  return {
    brand: WIDGET_BRAND,
    nextLabel: DEFAULT_WIDGET_NEXT_LABEL,
    startLabel: WIDGET_START_LABEL,
    deepLink: WIDGET_START_URL,
  };
}
