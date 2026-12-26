import type {
  BatteryLevel,
  LiftId,
  ProgramId,
  WorkoutId,
} from './programEngine';
import { roundPlateWeight } from '../copy/weight';
import { DEFAULT_BAR_WEIGHT_KG } from '../solver/plateSolver';

/**
 * Set/rep and weight-increment rule for one lift in one battery mode.
 * StrongLifts 5x5 is expressed as data so UI and progression logic branch on
 * the selected battery mode instead of hardcoding literal set counts.
 */
export interface BatteryLiftScheme {
  sets: number;
  reps: number;
  /**
   * Weight added after a complete full-battery session. `0` means
   * maintenance (hold the current target weight).
   */
  incrementKg: number;
  /**
   * Optional classic threshold increment applied on full completes at or
   * above a weight (Deadlift: +5 kg below 100 kg, +2.5 kg at/above 100 kg).
   */
  thresholdIncrement?: {
    atOrAboveKg: number;
    incrementKg: number;
  };
}

export interface BaselineLiftConfig {
  liftId: LiftId;
  /** Day-one working weight = emptyBarWeight + this offset. */
  startingWeightOffsetKg: number;
  battery: Record<BatteryLevel, BatteryLiftScheme>;
}

export interface ProgramBaselineConfig {
  programId: ProgramId;
  workouts: Record<WorkoutId, readonly LiftId[]>;
  lifts: Partial<Record<LiftId, BaselineLiftConfig>>;
  /** Consecutive full-battery shortfalls before a deload. */
  stallLimit: number;
  /** Deload multiplier applied to the current working weight (0.9 = -10%). */
  deloadFactor: number;
  /** Reduced modes hold weight and pause the stall counter. */
  maintenanceBatteryModes: readonly BatteryLevel[];
}

export interface StrongLiftsStandardSchemeInput {
  fullIncrementKg?: number;
}

function standardBatterySchemes(
  input: StrongLiftsStandardSchemeInput = {}
): Record<BatteryLevel, BatteryLiftScheme> {
  // v1 StrongLifts assumption: 2.5 kg steps rely on 1.25 kg plates being
  // available (or loadable equivalent increments in the active inventory).
  return {
    full: {
      sets: 5,
      reps: 5,
      incrementKg: input.fullIncrementKg ?? 2.5,
    },
    half: {
      sets: 3,
      reps: 5,
      incrementKg: 0,
    },
    low: {
      sets: 1,
      reps: 5,
      incrementKg: 0,
    },
  };
}

export const STRONGLIFTS_5X5_WORKOUT_ORDER: Record<
  WorkoutId,
  readonly LiftId[]
> = {
  A: ['squat', 'bench-press', 'barbell-row'],
  B: ['squat', 'overhead-press', 'deadlift'],
};

export const STRONGLIFTS_5X5_BASELINE: ProgramBaselineConfig = {
  programId: 'stronglifts-5x5',
  workouts: {
    A: [...STRONGLIFTS_5X5_WORKOUT_ORDER.A],
    B: [...STRONGLIFTS_5X5_WORKOUT_ORDER.B],
  },
  lifts: {
    squat: {
      liftId: 'squat',
      startingWeightOffsetKg: 0,
      battery: standardBatterySchemes(),
    },
    'bench-press': {
      liftId: 'bench-press',
      startingWeightOffsetKg: 0,
      battery: standardBatterySchemes(),
    },
    'overhead-press': {
      liftId: 'overhead-press',
      startingWeightOffsetKg: 0,
      battery: standardBatterySchemes(),
    },
    'barbell-row': {
      liftId: 'barbell-row',
      startingWeightOffsetKg: 10,
      battery: standardBatterySchemes(),
    },
    deadlift: {
      liftId: 'deadlift',
      startingWeightOffsetKg: 20,
      battery: {
        full: {
          sets: 1,
          reps: 5,
          incrementKg: 5,
          thresholdIncrement: {
            atOrAboveKg: 100,
            incrementKg: 2.5,
          },
        },
        half: {
          sets: 1,
          reps: 5,
          incrementKg: 0,
        },
        low: {
          sets: 1,
          reps: 5,
          incrementKg: 0,
        },
      },
    },
  },
  stallLimit: 3,
  deloadFactor: 0.9,
  maintenanceBatteryModes: ['half', 'low'],
};

export function getStrongLiftsLiftConfig(
  liftId: LiftId
): BaselineLiftConfig | undefined {
  return STRONGLIFTS_5X5_BASELINE.lifts[liftId];
}

export function getStrongLiftsBatteryScheme(
  liftId: LiftId,
  batteryMode: BatteryLevel
): BatteryLiftScheme | null {
  const config = getStrongLiftsLiftConfig(liftId);
  return config ? config.battery[batteryMode] : null;
}

export function getStrongLiftsWorkoutLiftIds(
  workoutId: WorkoutId
): readonly LiftId[] {
  return STRONGLIFTS_5X5_BASELINE.workouts[workoutId];
}

function normalizeEmptyBarWeightKg(emptyBarWeightKg: number): number {
  if (!Number.isFinite(emptyBarWeightKg) || emptyBarWeightKg <= 0) {
    return DEFAULT_BAR_WEIGHT_KG;
  }
  return roundPlateWeight(emptyBarWeightKg);
}

/**
 * Bar-relative day-one working weight for a StrongLifts 5x5 lift
 * (`emptyBarWeight + offset`), or `null` for lifts outside the baseline.
 */
export function getStrongLiftsStartingWeightKg(
  liftId: LiftId,
  emptyBarWeightKg: number
): number | null {
  const config = getStrongLiftsLiftConfig(liftId);
  if (!config) {
    return null;
  }
  return roundPlateWeight(
    normalizeEmptyBarWeightKg(emptyBarWeightKg) +
      config.startingWeightOffsetKg
  );
}

function resolveThresholdIncrementKg(
  scheme: BatteryLiftScheme,
  currentWeightKg: number
): number {
  if (
    scheme.thresholdIncrement &&
    Number.isFinite(currentWeightKg) &&
    currentWeightKg >= scheme.thresholdIncrement.atOrAboveKg - 1e-9
  ) {
    return scheme.thresholdIncrement.incrementKg;
  }
  return scheme.incrementKg;
}

/**
 * Increment applied after a COMPLETE lift in the given battery mode.
 * Reduced battery modes always hold; a full complete uses the configured
 * linear increment or the Deadlift threshold rule. Starting Strength keeps a
 * conservative fallback (+2.5 kg, Deadlift classic threshold) because the
 * StrongLifts baseline owns its own data.
 */
export function getCompleteLiftIncrementKg(
  liftId: LiftId,
  batteryMode: BatteryLevel,
  currentWeightKg: number,
  programId: ProgramId = 'stronglifts-5x5'
): number {
  if (batteryMode !== 'full') {
    return 0;
  }
  if (programId === 'stronglifts-5x5') {
    const scheme = getStrongLiftsBatteryScheme(liftId, 'full');
    if (scheme) {
      return resolveThresholdIncrementKg(scheme, currentWeightKg);
    }
  }
  if (liftId === 'deadlift') {
    return currentWeightKg < 100 - 1e-9 ? 5 : 2.5;
  }
  return 2.5;
}
