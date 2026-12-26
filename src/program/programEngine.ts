import {
  getWorkingWeightKg,
  WorkingWeightsKg,
} from './liftWeights';
import {
  getStrongLiftsBatteryScheme,
  getStrongLiftsWorkoutLiftIds,
} from './strongLiftsBaseline';
import {
  generateWarmupRamp,
  WARMUP_EMPTY_BAR_REPS,
  WarmupOptions,
} from './warmup';
import {
  BATTERY_COPY,
  LIFT_NAMES_COPY,
  PROGRAM_NAMES_COPY,
} from '../copy/launchCopy';

export {
  buildWarmupRamp,
  generateWarmupRamp,
  generateWarmupSets,
  shouldShowEmptyBarPrimerCue,
  WARMUP_EMPTY_BAR_REPS,
  WARMUP_RAMP_PERCENTAGES,
  WARMUP_RAMP_REPS,
} from './warmup';
export type { WarmupRampSet } from './warmup';
export {
  getFirstSetPreview,
} from './firstSetPreview';
export type {
  FirstSetPreview,
  FirstSetPreviewInput,
} from './firstSetPreview';
export {
  getCompleteLiftIncrementKg,
  getStrongLiftsBatteryScheme,
  getStrongLiftsLiftConfig,
  getStrongLiftsStartingWeightKg,
  getStrongLiftsWorkoutLiftIds,
  STRONGLIFTS_5X5_BASELINE,
  STRONGLIFTS_5X5_WORKOUT_ORDER,
} from './strongLiftsBaseline';
export type {
  BaselineLiftConfig,
  BatteryLiftScheme,
  ProgramBaselineConfig,
} from './strongLiftsBaseline';

export type ProgramId = 'stronglifts-5x5' | 'starting-strength';
export type WorkoutId = 'A' | 'B';
export type BatteryLevel = 'low' | 'half' | 'full';
export type LiftId =
  | 'squat'
  | 'bench-press'
  | 'barbell-row'
  | 'overhead-press'
  | 'deadlift'
  | 'power-clean';
export type SetRole = 'warmup' | 'work';

export const LIFT_NAMES: Record<LiftId, string> = { ...LIFT_NAMES_COPY };

export interface PlanEquipmentOptions {
  barWeightKg?: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
  maxLoadKg?: number | null;
}

function clonePlanEquipmentOptions(
  options: PlanEquipmentOptions | undefined
): PlanEquipmentOptions | undefined {
  if (options === undefined) {
    return undefined;
  }
  const cloned: PlanEquipmentOptions = {};
  if (options.barWeightKg !== undefined) {
    cloned.barWeightKg = options.barWeightKg;
  }
  if (options.availablePlatesKg !== undefined) {
    cloned.availablePlatesKg = [...options.availablePlatesKg];
  }
  if (options.platePairLimits !== undefined) {
    cloned.platePairLimits = { ...options.platePairLimits };
  }
  if (options.maxLoadKg !== undefined) {
    cloned.maxLoadKg = options.maxLoadKg;
  }
  return cloned;
}

function toWarmupOptions(
  options: PlanEquipmentOptions | undefined
): WarmupOptions {
  if (!options) {
    return {};
  }
  return {
    barWeightKg: options.barWeightKg,
    availablePlatesKg: options.availablePlatesKg,
    platePairLimits: options.platePairLimits,
  };
}

function resolvePlanningWorkingWeightKg(
  liftId: LiftId,
  workingWeights: WorkingWeightsKg | undefined,
  options: PlanEquipmentOptions | undefined,
  programId: ProgramId
): number {
  const workingWeightKg = getWorkingWeightKg(liftId, workingWeights, {
    programId,
    barWeightKg: options?.barWeightKg,
  });
  const barWeightKg = options?.barWeightKg;
  if (
    typeof barWeightKg === 'number' &&
    Number.isFinite(barWeightKg) &&
    barWeightKg > 0
  ) {
    return Math.max(workingWeightKg, barWeightKg);
  }
  return workingWeightKg;
}

interface ProgramExercise {
  liftId: LiftId;
  baseSets: number;
  reps: number;
}

interface ProgramDefinition {
  id: ProgramId;
  name: string;
  workouts: Record<WorkoutId, ProgramExercise[]>;
}

function buildStrongLiftsWorkout(workoutId: WorkoutId): ProgramExercise[] {
  return getStrongLiftsWorkoutLiftIds(workoutId).map((liftId) => {
    const fullScheme = getStrongLiftsBatteryScheme(liftId, 'full');
    return {
      liftId,
      baseSets: fullScheme?.sets ?? 5,
      reps: fullScheme?.reps ?? 5,
    };
  });
}

export const PROGRAMS: Record<ProgramId, ProgramDefinition> = {
  'stronglifts-5x5': {
    id: 'stronglifts-5x5',
    name: PROGRAM_NAMES_COPY['stronglifts-5x5'],
    workouts: {
      A: buildStrongLiftsWorkout('A'),
      B: buildStrongLiftsWorkout('B'),
    },
  },
  'starting-strength': {
    id: 'starting-strength',
    name: PROGRAM_NAMES_COPY['starting-strength'],
    workouts: {
      A: [
        { liftId: 'squat', baseSets: 3, reps: 5 },
        { liftId: 'bench-press', baseSets: 3, reps: 5 },
        { liftId: 'deadlift', baseSets: 1, reps: 5 },
      ],
      B: [
        { liftId: 'squat', baseSets: 3, reps: 5 },
        { liftId: 'overhead-press', baseSets: 3, reps: 5 },
        { liftId: 'power-clean', baseSets: 5, reps: 3 },
      ],
    },
  },
};

export const BATTERY_ORDER: BatteryLevel[] = ['low', 'half', 'full'];

export interface BatteryMeta {
  level: BatteryLevel;
  label: string;
  segments: 1 | 2 | 4;
  caption: string;
  estimatedMinutes: number;
  detail: string;
}

export const BATTERY_META: Record<BatteryLevel, BatteryMeta> = {
  low: {
    level: 'low',
    label: BATTERY_COPY.low.label,
    segments: 1,
    caption: BATTERY_COPY.low.caption,
    estimatedMinutes: 10,
    detail: BATTERY_COPY.low.detail,
  },
  half: {
    level: 'half',
    label: BATTERY_COPY.half.label,
    segments: 2,
    caption: BATTERY_COPY.half.caption,
    estimatedMinutes: 30,
    detail: BATTERY_COPY.half.detail,
  },
  full: {
    level: 'full',
    label: BATTERY_COPY.full.label,
    segments: 4,
    caption: BATTERY_COPY.full.caption,
    estimatedMinutes: 55,
    detail: BATTERY_COPY.full.detail,
  },
};

const HALF_VOLUME_FACTOR = 0.6;

export interface ExercisePlan {
  liftId: LiftId;
  name: string;
  warmUpSets: number;
  warmUpReps: number;
  workSets: number;
  reps: number;
}

export interface SessionPlan {
  programId: ProgramId;
  programName: string;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  estimatedMinutes: number;
  exercises: ExercisePlan[];
  equipment?: PlanEquipmentOptions;
}

function reduceSetsForHalf(baseSets: number): number {
  return Math.max(1, Math.round(baseSets * HALF_VOLUME_FACTOR));
}

function buildExercisePlan(
  exercise: ProgramExercise,
  workSets: number,
  reps: number,
  equipment?: PlanEquipmentOptions,
  workingWeights?: WorkingWeightsKg,
  programId: ProgramId = 'stronglifts-5x5'
): ExercisePlan {
  // Every lift gets the same scaled warm-up ramp for its actual working
  // weight. Warm-up volume is identical across Low/Half/Full Battery; battery
  // only changes work-set volume and whether secondary lifts are included.
  const planningWeightKg = resolvePlanningWorkingWeightKg(
    exercise.liftId,
    workingWeights,
    equipment,
    programId
  );
  const warmUpSets = generateWarmupRamp(
    planningWeightKg,
    toWarmupOptions(equipment)
  ).length;
  return {
    liftId: exercise.liftId,
    name: LIFT_NAMES[exercise.liftId],
    warmUpSets,
    warmUpReps: WARMUP_EMPTY_BAR_REPS,
    workSets,
    reps,
  };
}

export function generateSessionPlan(
  programId: ProgramId,
  workoutId: WorkoutId,
  battery: BatteryLevel,
  options?: PlanEquipmentOptions,
  workingWeights?: WorkingWeightsKg
): SessionPlan {
  const program = PROGRAMS[programId];
  const meta = BATTERY_META[battery];
  const workout = program.workouts[workoutId];
  const equipment = clonePlanEquipmentOptions(options);

  if (programId === 'stronglifts-5x5') {
    if (battery === 'low') {
      // Low Battery is a single-lift maintenance session: the same full
      // warm-up ramp as Half/Full Battery, followed by one top work set of
      // the scheduled primary lift.
      const primaryLiftId = getStrongLiftsWorkoutLiftIds(workoutId)[0];
      const scheme =
        getStrongLiftsBatteryScheme(primaryLiftId, 'low') ??
        getStrongLiftsBatteryScheme(primaryLiftId, 'full');
      const liftId = primaryLiftId ?? workout[0].liftId;
      const workSets = scheme?.sets ?? 1;
      const reps = scheme?.reps ?? 5;
      return {
        programId,
        programName: program.name,
        workoutId,
        battery,
        estimatedMinutes: meta.estimatedMinutes,
        equipment,
        exercises: [
          buildExercisePlan(
            { liftId, baseSets: workSets, reps },
            workSets,
            reps,
            equipment,
            workingWeights,
            programId
          ),
        ],
      };
    }

    return {
      programId,
      programName: program.name,
      workoutId,
      battery,
      estimatedMinutes: meta.estimatedMinutes,
      equipment,
      exercises: workout.map((exercise) => {
        const scheme =
          getStrongLiftsBatteryScheme(exercise.liftId, battery) ??
          getStrongLiftsBatteryScheme(exercise.liftId, 'full');
        const workSets = scheme?.sets ?? exercise.baseSets;
        const reps = scheme?.reps ?? exercise.reps;
        return buildExercisePlan(
          exercise,
          workSets,
          reps,
          equipment,
          workingWeights,
          programId
        );
      }),
    };
  }

  if (battery === 'low') {
    // Low Battery is a single-lift maintenance session: the same full warm-up
    // ramp as Half/Full Battery, followed by one top work set.
    const primary = workout[0];
    return {
      programId,
      programName: program.name,
      workoutId,
      battery,
      estimatedMinutes: meta.estimatedMinutes,
      equipment,
      exercises: [
        buildExercisePlan(
          primary,
          1,
          primary.reps,
          equipment,
          workingWeights,
          programId
        ),
      ],
    };
  }

  return {
    programId,
    programName: program.name,
    workoutId,
    battery,
    estimatedMinutes: meta.estimatedMinutes,
    equipment,
    exercises: workout.map((exercise) =>
      buildExercisePlan(
        exercise,
        battery === 'half'
          ? reduceSetsForHalf(exercise.baseSets)
          : exercise.baseSets,
        exercise.reps,
        equipment,
        workingWeights,
        programId
      )
    ),
  };
}

/** Workout rotation starts on Workout A when there is no session history. */
export const DEFAULT_WORKOUT_ID: WorkoutId = 'A';

export function nextWorkoutId(workoutId: WorkoutId): WorkoutId {
  return workoutId === 'A' ? 'B' : 'A';
}

export function getDefaultWorkoutIdForHistory(
  history: readonly { workoutId: WorkoutId }[]
): WorkoutId {
  const last = history[history.length - 1];
  return last ? nextWorkoutId(last.workoutId) : DEFAULT_WORKOUT_ID;
}

export interface PlannedSet {
  key: string;
  liftId: LiftId;
  liftName: string;
  role: SetRole;
  ordinal: number;
  totalInRole: number;
  reps: number;
  weightKg: number;
}

export interface CompletedSetRecord {
  liftId: LiftId;
  role: SetRole;
  ordinal: number;
  /** Actual reps completed for this set. */
  reps: number;
  /** Planned target reps for this set; defaults to reps for legacy records. */
  targetReps?: number;
  /** Planned target working weight in kg used for this set. */
  targetWeightKg?: number;
  /**
   * Actual loaded barbell weight in kg after nearest-available plate rounding.
   * Absent on legacy records; readers fall back to targetWeightKg.
   */
  achievedWeightKg?: number;
  /** Battery mode selected for the session that logged this set (legacy optional). */
  batteryMode?: BatteryLevel;
  /** Post-session lift progression outcome (work sets; legacy optional). */
  outcome?: 'complete' | 'shortfall' | 'deload_triggered';
}

export function setKey(
  liftId: LiftId,
  role: SetRole,
  ordinal: number
): string {
  return `${liftId}:${role}:${ordinal}`;
}

export interface ExerciseTransitionIdentity {
  liftId?: string | null;
  exerciseId?: string | null;
}

/**
 * An exercise transition happens when the previous and next sets belong to
 * different lifts (e.g. Squat -> Bench Press). Missing identities are never
 * treated as a transition.
 */
export function isExerciseTransition(
  previousSet: ExerciseTransitionIdentity | null | undefined,
  nextSet: ExerciseTransitionIdentity | null | undefined
): boolean {
  const previousId = previousSet?.liftId ?? previousSet?.exerciseId;
  const nextId = nextSet?.liftId ?? nextSet?.exerciseId;
  return Boolean(previousId && nextId && previousId !== nextId);
}

export function expandPlanSets(
  plan: SessionPlan,
  workingWeights?: WorkingWeightsKg,
  options?: PlanEquipmentOptions
): PlannedSet[] {
  const sets: PlannedSet[] = [];
  const equipment = options ?? plan.equipment;

  for (const exercise of plan.exercises) {
    const workWeightKg = resolvePlanningWorkingWeightKg(
      exercise.liftId,
      workingWeights,
      equipment,
      plan.programId
    );
    const warmupRamp = generateWarmupRamp(
      workWeightKg,
      toWarmupOptions(equipment)
    );

    for (const [index, step] of warmupRamp.entries()) {
      const ordinal = index + 1;
      sets.push({
        key: setKey(exercise.liftId, 'warmup', ordinal),
        liftId: exercise.liftId,
        liftName: exercise.name,
        role: 'warmup',
        ordinal,
        totalInRole: warmupRamp.length,
        reps: step.reps,
        weightKg: step.weightKg,
      });
    }

    for (let ordinal = 1; ordinal <= exercise.workSets; ordinal += 1) {
      sets.push({
        key: setKey(exercise.liftId, 'work', ordinal),
        liftId: exercise.liftId,
        liftName: exercise.name,
        role: 'work',
        ordinal,
        totalInRole: exercise.workSets,
        reps: exercise.reps,
        weightKg: workWeightKg,
      });
    }
  }

  return sets;
}

export function getCurrentPlannedSet(
  plan: SessionPlan,
  completedSets: CompletedSetRecord[],
  workingWeights?: WorkingWeightsKg
): PlannedSet | null {
  const done = new Set(
    completedSets.map((set) => setKey(set.liftId, set.role, set.ordinal))
  );
  return (
    expandPlanSets(plan, workingWeights).find((set) => !done.has(set.key)) ??
    null
  );
}

export function summarizePlan(plan: SessionPlan): string {
  return plan.exercises
    .map((exercise) => `${exercise.name} ${exercise.workSets}×${exercise.reps}`)
    .join(' • ');
}
