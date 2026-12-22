import {
  DEFAULT_BAR_WEIGHT_KG,
  roundPlateWeight,
} from '../solver/plateSolver';

export const WARMUP_EMPTY_BAR_REPS = 5;
export const WARMUP_LOADABLE_INCREMENT_KG = 2.5;
export const WARMUP_RAMP_PERCENTAGES = [0.5, 0.7, 0.85] as const;

export interface WarmupRampSet {
  weightKg: number;
  reps: number;
}

function roundToLoadableIncrement(weightKg: number): number {
  return roundPlateWeight(
    Math.round(weightKg / WARMUP_LOADABLE_INCREMENT_KG) *
      WARMUP_LOADABLE_INCREMENT_KG
  );
}

function repsForRampRatio(ratio: number): number {
  if (ratio < 0.6) {
    return 5;
  }
  if (ratio < 0.8) {
    return 3;
  }
  return 2;
}

/**
 * Build a deterministic add-only-friendly warm-up ramp from the empty bar up
 * to (but excluding) the working weight. Battery level is intentionally not an
 * input: energy triage only scales work-set volume, never warm-up volume.
 */
export function generateWarmupRamp(
  workingWeightKg: number,
  options: { barWeightKg?: number } = {}
): WarmupRampSet[] {
  const barWeightKg =
    Number.isFinite(options.barWeightKg) && (options.barWeightKg ?? 0) > 0
      ? (options.barWeightKg as number)
      : DEFAULT_BAR_WEIGHT_KG;
  const workingWeight =
    Number.isFinite(workingWeightKg) && workingWeightKg > barWeightKg
      ? roundPlateWeight(workingWeightKg)
      : barWeightKg;

  const ramp: WarmupRampSet[] = [
    { weightKg: barWeightKg, reps: WARMUP_EMPTY_BAR_REPS },
  ];

  if (workingWeight <= barWeightKg) {
    return ramp;
  }

  let previousWeightKg = barWeightKg;
  for (const percentage of WARMUP_RAMP_PERCENTAGES) {
    const candidate = roundToLoadableIncrement(workingWeight * percentage);
    if (candidate <= previousWeightKg || candidate >= workingWeight) {
      continue;
    }
    ramp.push({
      weightKg: candidate,
      reps: repsForRampRatio(candidate / workingWeight),
    });
    previousWeightKg = candidate;
  }

  return ramp;
}

export function generateWarmupSets(
  workingWeightKg: number,
  options: { barWeightKg?: number } = {}
): WarmupRampSet[] {
  return generateWarmupRamp(workingWeightKg, options);
}

export const buildWarmupRamp = generateWarmupRamp;
