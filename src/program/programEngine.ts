import {
  getWorkingWeightKg,
  WorkingWeightsKg,
} from './liftWeights';
import {
  generateWarmupRamp,
  WARMUP_EMPTY_BAR_REPS,
} from './warmup';

export {
  buildWarmupRamp,
  generateWarmupRamp,
  generateWarmupSets,
  WARMUP_EMPTY_BAR_REPS,
  WARMUP_RAMP_PERCENTAGES,
} from './warmup';
export type { WarmupRampSet } from './warmup';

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

export const LIFT_NAMES: Record<LiftId, string> = {
  squat: 'Squat',
  'bench-press': 'Bench Press',
  'barbell-row': 'Barbell Row',
  'overhead-press': 'Overhead Press',
  deadlift: 'Deadlift',
  'power-clean': 'Power Clean',
};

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

export const PROGRAMS: Record<ProgramId, ProgramDefinition> = {
  'stronglifts-5x5': {
    id: 'stronglifts-5x5',
    name: 'StrongLifts 5x5',
    workouts: {
      A: [
        { liftId: 'squat', baseSets: 5, reps: 5 },
        { liftId: 'bench-press', baseSets: 5, reps: 5 },
        { liftId: 'barbell-row', baseSets: 5, reps: 5 },
      ],
      B: [
        { liftId: 'squat', baseSets: 5, reps: 5 },
        { liftId: 'overhead-press', baseSets: 5, reps: 5 },
        { liftId: 'deadlift', baseSets: 1, reps: 5 },
      ],
    },
  },
  'starting-strength': {
    id: 'starting-strength',
    name: 'Starting Strength',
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
    label: 'Low Battery',
    segments: 1,
    caption: '1 lift • ~10m',
    estimatedMinutes: 10,
    detail: 'Low Battery: 1 top work set, guilt-free.',
  },
  half: {
    level: 'half',
    label: 'Half Battery',
    segments: 2,
    caption: '3×5 • ~25m',
    estimatedMinutes: 25,
    detail: 'Half Battery: Reduced volume, half the fatigue.',
  },
  full: {
    level: 'full',
    label: 'Full Battery',
    segments: 4,
    caption: '5×5 • ~50m',
    estimatedMinutes: 50,
    detail: 'Full Battery: Full program, standard volume.',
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
}

function reduceSetsForHalf(baseSets: number): number {
  return Math.max(1, Math.round(baseSets * HALF_VOLUME_FACTOR));
}

function buildExercisePlan(
  exercise: ProgramExercise,
  index: number,
  workSets: number
): ExercisePlan {
  // Warm-up volume is identical across Low/Half/Full Battery. Battery only
  // changes work-set volume and whether secondary lifts are included.
  const warmUpSets =
    index === 0
      ? generateWarmupRamp(getWorkingWeightKg(exercise.liftId)).length
      : 0;
  return {
    liftId: exercise.liftId,
    name: LIFT_NAMES[exercise.liftId],
    warmUpSets,
    warmUpReps: WARMUP_EMPTY_BAR_REPS,
    workSets,
    reps: exercise.reps,
  };
}

export function generateSessionPlan(
  programId: ProgramId,
  workoutId: WorkoutId,
  battery: BatteryLevel
): SessionPlan {
  const program = PROGRAMS[programId];
  const meta = BATTERY_META[battery];
  const workout = program.workouts[workoutId];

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
      exercises: [buildExercisePlan(primary, 0, 1)],
    };
  }

  return {
    programId,
    programName: program.name,
    workoutId,
    battery,
    estimatedMinutes: meta.estimatedMinutes,
    exercises: workout.map((exercise, index) =>
      buildExercisePlan(
        exercise,
        index,
        battery === 'half'
          ? reduceSetsForHalf(exercise.baseSets)
          : exercise.baseSets
      )
    ),
  };
}

export function nextWorkoutId(workoutId: WorkoutId): WorkoutId {
  return workoutId === 'A' ? 'B' : 'A';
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
  /** Target working weight in kg used for this set. */
  targetWeightKg?: number;
}

export function setKey(
  liftId: LiftId,
  role: SetRole,
  ordinal: number
): string {
  return `${liftId}:${role}:${ordinal}`;
}

export function expandPlanSets(
  plan: SessionPlan,
  workingWeights?: WorkingWeightsKg
): PlannedSet[] {
  const sets: PlannedSet[] = [];

  for (const exercise of plan.exercises) {
    const workWeightKg = getWorkingWeightKg(exercise.liftId, workingWeights);
    const warmupRamp =
      exercise.warmUpSets > 0
        ? generateWarmupRamp(workWeightKg)
        : [];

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
