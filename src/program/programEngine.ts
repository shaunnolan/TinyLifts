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
const WARMUP_REPS = 5;
const WARMUP_SETS = 1;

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

export function generateSessionPlan(
  programId: ProgramId,
  workoutId: WorkoutId,
  battery: BatteryLevel
): SessionPlan {
  const program = PROGRAMS[programId];
  const meta = BATTERY_META[battery];
  const workout = program.workouts[workoutId];

  if (battery === 'low') {
    // Low Battery is a single-lift maintenance session: warm-up plus one top work set.
    const primary = workout[0];
    return {
      programId,
      programName: program.name,
      workoutId,
      battery,
      estimatedMinutes: meta.estimatedMinutes,
      exercises: [
        {
          liftId: primary.liftId,
          name: LIFT_NAMES[primary.liftId],
          warmUpSets: WARMUP_SETS,
          warmUpReps: WARMUP_REPS,
          workSets: 1,
          reps: primary.reps,
        },
      ],
    };
  }

  return {
    programId,
    programName: program.name,
    workoutId,
    battery,
    estimatedMinutes: meta.estimatedMinutes,
    exercises: workout.map((exercise, index) => ({
      liftId: exercise.liftId,
      name: LIFT_NAMES[exercise.liftId],
      warmUpSets: index === 0 ? WARMUP_SETS : 0,
      warmUpReps: WARMUP_REPS,
      workSets:
        battery === 'half'
          ? reduceSetsForHalf(exercise.baseSets)
          : exercise.baseSets,
      reps: exercise.reps,
    })),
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

export function expandPlanSets(plan: SessionPlan): PlannedSet[] {
  const sets: PlannedSet[] = [];

  for (const exercise of plan.exercises) {
    const grouped: Array<{
      role: SetRole;
      count: number;
      reps: number;
    }> = [
      { role: 'warmup', count: exercise.warmUpSets, reps: exercise.warmUpReps },
      { role: 'work', count: exercise.workSets, reps: exercise.reps },
    ];

    for (const group of grouped) {
      for (let ordinal = 1; ordinal <= group.count; ordinal += 1) {
        sets.push({
          key: setKey(exercise.liftId, group.role, ordinal),
          liftId: exercise.liftId,
          liftName: exercise.name,
          role: group.role,
          ordinal,
          totalInRole: group.count,
          reps: group.reps,
        });
      }
    }
  }

  return sets;
}

export function getCurrentPlannedSet(
  plan: SessionPlan,
  completedSets: CompletedSetRecord[]
): PlannedSet | null {
  const done = new Set(
    completedSets.map((set) => setKey(set.liftId, set.role, set.ordinal))
  );
  return expandPlanSets(plan).find((set) => !done.has(set.key)) ?? null;
}

export function summarizePlan(plan: SessionPlan): string {
  return plan.exercises
    .map((exercise) => `${exercise.name} ${exercise.workSets}×${exercise.reps}`)
    .join(' • ');
}
