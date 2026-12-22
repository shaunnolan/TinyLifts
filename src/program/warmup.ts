import {
  DEFAULT_BAR_WEIGHT_KG,
  diffPlateStacks,
  roundPlateWeight,
  solvePlateLoading,
} from '../solver/plateSolver';

export const WARMUP_EMPTY_BAR_REPS = 5;
export const WARMUP_LOADABLE_INCREMENT_KG = 2.5;
export const WARMUP_RAMP_PERCENTAGES = [0.45, 0.55, 0.65, 0.85] as const;

const EPSILON = 1e-9;

export interface WarmupRampSet {
  weightKg: number;
  reps: number;
}

interface WarmupBracket {
  maxDeltaKg: number;
  percentages: readonly number[];
  reps: readonly number[];
}

const WARMUP_BRACKETS: readonly WarmupBracket[] = [
  { maxDeltaKg: 20, percentages: [], reps: [] },
  { maxDeltaKg: 40, percentages: [0.65], reps: [3] },
  { maxDeltaKg: 60, percentages: [0.55, 0.85], reps: [5, 2] },
  {
    maxDeltaKg: Number.POSITIVE_INFINITY,
    percentages: [0.45, 0.65, 0.85],
    reps: [5, 3, 2],
  },
];

interface WarmupCandidate {
  weightKg: number;
  platesKg: number[];
  changeCost: number;
  plateCount: number;
  distanceKg: number;
}

function isBetterWarmupCandidate(
  candidate: WarmupCandidate,
  best: WarmupCandidate
): boolean {
  if (candidate.changeCost !== best.changeCost) {
    return candidate.changeCost < best.changeCost;
  }
  if (candidate.plateCount !== best.plateCount) {
    return candidate.plateCount < best.plateCount;
  }
  if (Math.abs(candidate.distanceKg - best.distanceKg) > EPSILON) {
    return candidate.distanceKg < best.distanceKg;
  }
  return candidate.weightKg < best.weightKg;
}

function chooseWarmupWeight(input: {
  targetKg: number;
  prevWeightKg: number;
  workingWeightKg: number;
  prevStack: readonly number[];
  barWeightKg: number;
}): WarmupCandidate | null {
  const { targetKg, prevWeightKg, workingWeightKg, prevStack, barWeightKg } =
    input;
  const windowKg = Math.max(5, 0.1 * workingWeightKg);
  const minWeightKg = Math.max(prevWeightKg, targetKg - windowKg);
  const maxWeightKg = Math.min(workingWeightKg, targetKg + windowKg);
  const startStep = Math.max(
    1,
    Math.ceil(
      (minWeightKg - barWeightKg) / WARMUP_LOADABLE_INCREMENT_KG - EPSILON
    )
  );
  const endStep = Math.floor(
    (maxWeightKg - barWeightKg) / WARMUP_LOADABLE_INCREMENT_KG + EPSILON
  );

  let best: WarmupCandidate | null = null;
  for (let step = startStep; step <= endStep; step += 1) {
    const weightKg = roundPlateWeight(
      barWeightKg + step * WARMUP_LOADABLE_INCREMENT_KG
    );
    if (
      weightKg <= prevWeightKg + EPSILON ||
      weightKg >= workingWeightKg - EPSILON ||
      Math.abs(weightKg - targetKg) > windowKg + EPSILON
    ) {
      continue;
    }
    const clean = solvePlateLoading({
      targetWeightKg: weightKg,
      barWeightKg,
      mode: 'workset',
    });
    if (Math.abs(clean.achievedWeightKg - weightKg) > EPSILON) {
      continue;
    }
    const platesKg = clean.targetPlatesPerSideKg;
    if (platesKg.length === 0) {
      continue;
    }
    const delta = diffPlateStacks(prevStack, platesKg);
    const candidate: WarmupCandidate = {
      weightKg,
      platesKg,
      changeCost: delta.toRemove.length + delta.toAdd.length,
      plateCount: platesKg.length,
      distanceKg: Math.abs(weightKg - targetKg),
    };
    if (!best || isBetterWarmupCandidate(candidate, best)) {
      best = candidate;
    }
  }
  return best;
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

  if (workingWeight <= barWeightKg) {
    return [];
  }

  const delta = workingWeight - barWeightKg;
  const bracket =
    WARMUP_BRACKETS.find((entry) => delta <= entry.maxDeltaKg) ??
    WARMUP_BRACKETS[WARMUP_BRACKETS.length - 1];
  const ramp: WarmupRampSet[] = [
    { weightKg: barWeightKg, reps: WARMUP_EMPTY_BAR_REPS },
  ];

  let prevWeightKg = barWeightKg;
  let prevStack: number[] = [];
  for (let index = 0; index < bracket.percentages.length; index += 1) {
    const percentage = bracket.percentages[index];
    const targetKg = workingWeight * percentage;
    const candidate = chooseWarmupWeight({
      targetKg,
      prevWeightKg,
      workingWeightKg: workingWeight,
      prevStack,
      barWeightKg,
    });
    if (!candidate) {
      continue;
    }
    ramp.push({
      weightKg: candidate.weightKg,
      reps: bracket.reps[index],
    });
    prevWeightKg = candidate.weightKg;
    prevStack = candidate.platesKg;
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
