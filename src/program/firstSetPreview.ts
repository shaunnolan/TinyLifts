import { FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  DEFAULT_BAR_WEIGHT_KG,
  resolvePlateInventory,
  roundPlateWeight,
  solvePlateLoading,
} from '../solver/plateSolver';
import { generateWarmupRamp } from './warmup';

const EPSILON = 1e-9;
const PREFERRED_PLATE_MIN_KG = 2.5;

export interface FirstSetPreviewInput {
  liftId?: string;
  liftName?: string;
  workWeightKg: number;
  workReps: number;
  barWeightKg: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
}

export interface FirstSetPreview {
  weightKg: number;
  reps: number;
  platesPerSide: number[];
  label: string;
}

function normalizeBarWeightKg(barWeightKg: number): number {
  return Number.isFinite(barWeightKg) && barWeightKg > 0
    ? roundPlateWeight(barWeightKg)
    : DEFAULT_BAR_WEIGHT_KG;
}

function normalizeWorkWeightKg(
  workWeightKg: number,
  barWeightKg: number
): number {
  if (!Number.isFinite(workWeightKg) || workWeightKg <= 0) {
    return barWeightKg;
  }
  return roundPlateWeight(Math.max(workWeightKg, barWeightKg));
}

function solvePlatesPerSide(input: {
  targetWeightKg: number;
  barWeightKg: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
  mode: 'warmup' | 'workset';
}): number[] {
  return solvePlateLoading({
    targetWeightKg: input.targetWeightKg,
    barWeightKg: input.barWeightKg,
    availablePlatesKg: input.availablePlatesKg,
    platePairLimits: input.platePairLimits,
    currentPlatesPerSideKg: [],
    mode: input.mode,
  }).targetPlatesPerSideKg;
}

function computePreviewPlatesPerSide(input: {
  weightKg: number;
  barWeightKg: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
  isWarmup: boolean;
}): number[] {
  if (input.weightKg <= input.barWeightKg + EPSILON) {
    return [];
  }
  if (input.isWarmup) {
    const inventory = resolvePlateInventory(
      input.availablePlatesKg,
      input.platePairLimits
    );
    const nonFractionalPlates = inventory.availablePlatesKg.filter(
      (plateKg) => plateKg >= PREFERRED_PLATE_MIN_KG - EPSILON
    );
    if (nonFractionalPlates.length > 0) {
      const preferredPlan = solvePlateLoading({
        targetWeightKg: input.weightKg,
        barWeightKg: input.barWeightKg,
        availablePlatesKg: nonFractionalPlates,
        platePairLimits: inventory.platePairLimits,
        currentPlatesPerSideKg: [],
        mode: 'warmup',
      });
      if (
        Math.abs(preferredPlan.achievedWeightKg - input.weightKg) <= EPSILON
      ) {
        return preferredPlan.targetPlatesPerSideKg;
      }
    }
  }
  return solvePlatesPerSide({
    targetWeightKg: input.weightKg,
    barWeightKg: input.barWeightKg,
    availablePlatesKg: input.availablePlatesKg,
    platePairLimits: input.platePairLimits,
    mode: input.isWarmup ? 'warmup' : 'workset',
  });
}

/**
 * Single source of truth for the first logged set: the homepage entry card,
 * Screen 5 forward bookmark, and active workout Set 1 all derive from the
 * same scaled warm-up generator and active Plate Profile.
 */
export function getFirstSetPreview(
  input: FirstSetPreviewInput
): FirstSetPreview {
  const barWeightKg = normalizeBarWeightKg(input.barWeightKg);
  const workWeightKg = normalizeWorkWeightKg(input.workWeightKg, barWeightKg);
  const workReps =
    Number.isFinite(input.workReps) && input.workReps > 0
      ? Math.round(input.workReps)
      : 5;
  const warmups = generateWarmupRamp(workWeightKg, {
    barWeightKg,
    availablePlatesKg: input.availablePlatesKg,
    platePairLimits: input.platePairLimits,
  });
  const firstWarmup = warmups[0];
  const isWarmup = firstWarmup !== undefined;
  const weightKg = isWarmup ? firstWarmup.weightKg : workWeightKg;
  const reps = isWarmup ? firstWarmup.reps : workReps;
  const label =
    weightKg <= barWeightKg + EPSILON
      ? FIRST_SET_LABELS.emptyBar
      : isWarmup
        ? FIRST_SET_LABELS.firstWarmup
        : FIRST_SET_LABELS.firstWorkSet;
  return {
    weightKg,
    reps,
    platesPerSide: computePreviewPlatesPerSide({
      weightKg,
      barWeightKg,
      availablePlatesKg: input.availablePlatesKg,
      platePairLimits: input.platePairLimits,
      isWarmup,
    }),
    label,
  };
}
