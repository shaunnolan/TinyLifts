import {
  DEFAULT_BAR_WEIGHT_KG,
  diffPlateStacks,
  resolvePlateInventory,
  roundPlateWeight,
  solvePlateLoading,
} from '../solver/plateSolver';

export const WARMUP_EMPTY_BAR_REPS = 5;
export const WARMUP_LOADABLE_INCREMENT_KG = 2.5;
export const WARMUP_RAMP_PERCENTAGES = [0.5, 0.7, 0.85] as const;

const EPSILON = 1e-9;
// Favor clean loads over exact target weights: each extra plate adds a small
// distance penalty so the ramp avoids tiny change-plate detours. This is a
// lightweight, pragmatic heuristic; revisit ramp-up optimization after
// real-world testing across varying working weights.
const WARMUP_PLATE_PENALTY_KG = 5;
const MAX_WARMUP_CANDIDATE_CHECKS = 240;

export interface WarmupRampSet {
  weightKg: number;
  reps: number;
}

export interface WarmupOptions {
  barWeightKg?: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
}

interface WarmupCandidate {
  weightKg: number;
  platesKg: number[];
}

interface ScoredWarmupCandidate extends WarmupCandidate {
  scoreKg: number;
  changeCost: number;
  plateCount: number;
  distanceKg: number;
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

function resolveWarmupStepKg(options: WarmupOptions): number {
  const inventory = resolvePlateInventory(
    options.availablePlatesKg,
    options.platePairLimits
  );
  if (inventory.availablePlatesKg.length === 0) {
    return WARMUP_LOADABLE_INCREMENT_KG;
  }
  const smallestPlateKg =
    inventory.availablePlatesKg[inventory.availablePlatesKg.length - 1];
  const stepKg = roundPlateWeight(smallestPlateKg * 2);
  return stepKg > 0 ? stepKg : WARMUP_LOADABLE_INCREMENT_KG;
}

function computeFiniteMaxAchievableWeightKg(
  barWeightKg: number,
  options: WarmupOptions
): number | null {
  const inventory = resolvePlateInventory(
    options.availablePlatesKg,
    options.platePairLimits
  );
  if (inventory.availablePlatesKg.length === 0) {
    return barWeightKg;
  }
  const limits = inventory.platePairLimits;
  if (!limits) {
    return null;
  }
  let sideWeightKg = 0;
  for (const plateKg of inventory.availablePlatesKg) {
    const limit = limits[plateKg];
    if (limit === undefined || !Number.isFinite(limit)) {
      return null;
    }
    sideWeightKg += plateKg * limit;
  }
  return roundPlateWeight(barWeightKg + sideWeightKg * 2);
}

function sampleWarmupSteps(input: {
  maxStep: number;
  barWeightKg: number;
  workingWeightKg: number;
  stepKg: number;
}): number[] {
  const { maxStep, barWeightKg, workingWeightKg, stepKg } = input;
  const steps = new Set<number>();

  const addRange = (start: number, end: number, count: number) => {
    const low = Math.max(1, start);
    const high = Math.min(maxStep, end);
    if (low > high) {
      return;
    }
    if (high - low + 1 <= count) {
      for (let step = low; step <= high; step += 1) {
        steps.add(step);
      }
      return;
    }
    const stride = (high - low) / (count - 1);
    for (let index = 0; index < count; index += 1) {
      steps.add(Math.round(low + index * stride));
    }
  };

  // Keep the low end and the achievable top end represented for large ranges.
  addRange(1, 24, 24);
  addRange(maxStep - 23, maxStep, 24);

  const windowKg = Math.max(5, 0.1 * workingWeightKg);
  for (let index = 0; index < WARMUP_RAMP_PERCENTAGES.length; index += 1) {
    const percentage = WARMUP_RAMP_PERCENTAGES[index];
    const evenTargetKg =
      barWeightKg +
      ((index + 1) / (WARMUP_RAMP_PERCENTAGES.length + 1)) *
        (workingWeightKg - barWeightKg);
    const targetKg = Math.max(workingWeightKg * percentage, evenTargetKg);
    const lowStep = Math.ceil(
      (targetKg - windowKg - barWeightKg) / stepKg - EPSILON
    );
    const highStep = Math.floor(
      (targetKg + windowKg - barWeightKg) / stepKg + EPSILON
    );
    addRange(lowStep, highStep, 56);
  }

  return [...steps].sort((a, b) => a - b);
}

function loadWarmupCandidates(
  workingWeightKg: number,
  barWeightKg: number,
  options: WarmupOptions
): WarmupCandidate[] {
  const stepKg = resolveWarmupStepKg(options);
  const maxFiniteKg = computeFiniteMaxAchievableWeightKg(
    barWeightKg,
    options
  );
  const limitWeightKg =
    maxFiniteKg !== null && maxFiniteKg < workingWeightKg - EPSILON
      ? maxFiniteKg
      : workingWeightKg;
  const maxStep = Math.floor((limitWeightKg - barWeightKg) / stepKg + EPSILON);
  if (maxStep < 1) {
    return [];
  }

  const evaluateStep = (step: number): WarmupCandidate | null => {
    const weightKg = roundPlateWeight(barWeightKg + step * stepKg);
    if (weightKg >= workingWeightKg - EPSILON) {
      return null;
    }
    if (maxFiniteKg !== null && weightKg > maxFiniteKg + EPSILON) {
      return null;
    }
    const clean = solvePlateLoading({
      targetWeightKg: weightKg,
      barWeightKg,
      availablePlatesKg: options.availablePlatesKg,
      platePairLimits: options.platePairLimits,
      mode: 'workset',
    });
    if (Math.abs(clean.achievedWeightKg - weightKg) > EPSILON) {
      return null;
    }
    if (clean.targetPlatesPerSideKg.length === 0) {
      return null;
    }
    return { weightKg, platesKg: clean.targetPlatesPerSideKg };
  };

  const steps =
    maxStep <= MAX_WARMUP_CANDIDATE_CHECKS
      ? Array.from({ length: maxStep }, (_, index) => index + 1)
      : sampleWarmupSteps({
          maxStep,
          barWeightKg,
          workingWeightKg,
          stepKg,
        });

  const candidates: WarmupCandidate[] = [];
  for (const step of steps) {
    const candidate = evaluateStep(step);
    if (candidate) {
      candidates.push(candidate);
    }
  }
  return candidates;
}

function isBetterWarmupCandidate(
  candidate: ScoredWarmupCandidate,
  best: ScoredWarmupCandidate
): boolean {
  if (Math.abs(candidate.scoreKg - best.scoreKg) > EPSILON) {
    return candidate.scoreKg < best.scoreKg;
  }
  if (candidate.changeCost !== best.changeCost) {
    return candidate.changeCost < best.changeCost;
  }
  if (candidate.plateCount !== best.plateCount) {
    return candidate.plateCount < best.plateCount;
  }
  if (Math.abs(candidate.distanceKg - best.distanceKg) > EPSILON) {
    return candidate.distanceKg < best.distanceKg;
  }
  return candidate.weightKg > best.weightKg;
}

function chooseWarmupWeight(input: {
  targetKg: number;
  workingWeightKg: number;
  prevWeightKg: number;
  prevStack: readonly number[];
  candidates: readonly WarmupCandidate[];
  remainingStepsAfter: number;
}): ScoredWarmupCandidate | null {
  const {
    targetKg,
    workingWeightKg,
    prevWeightKg,
    prevStack,
    candidates,
    remainingStepsAfter,
  } = input;
  const windowKg = Math.max(5, 0.1 * workingWeightKg);
  const eligible = candidates.filter(
    (candidate) =>
      candidate.weightKg > prevWeightKg + EPSILON &&
      candidate.weightKg < workingWeightKg - EPSILON
  );
  if (eligible.length === 0) {
    return null;
  }
  // Keep enough higher candidates in reserve to finish the remaining sets.
  const selectable = eligible.slice(
    0,
    Math.max(1, eligible.length - remainingStepsAfter)
  );
  const inWindow = selectable.filter(
    (candidate) => Math.abs(candidate.weightKg - targetKg) <= windowKg + EPSILON
  );
  const pool = inWindow.length > 0 ? inWindow : selectable;

  let best: ScoredWarmupCandidate | null = null;
  for (const candidate of pool) {
    const delta = diffPlateStacks(prevStack, candidate.platesKg);
    const scored: ScoredWarmupCandidate = {
      ...candidate,
      changeCost: delta.toRemove.length + delta.toAdd.length,
      plateCount: candidate.platesKg.length,
      distanceKg: Math.abs(candidate.weightKg - targetKg),
      scoreKg:
        Math.abs(candidate.weightKg - targetKg) +
        WARMUP_PLATE_PENALTY_KG * candidate.platesKg.length,
    };
    if (!best || isBetterWarmupCandidate(scored, best)) {
      best = scored;
    }
  }
  return best;
}

/**
 * Build a deterministic warm-up ramp from the empty bar up to (but excluding)
 * the working weight: four sets (empty bar + three loaded sets) whenever the
 * working weight allows that many distinct lighter loads. Battery level is
 * intentionally not an input: energy triage only scales work-set volume,
 * never warm-up volume.
 */
export function generateWarmupRamp(
  workingWeightKg: number,
  options: WarmupOptions = {}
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

  const candidates = loadWarmupCandidates(workingWeight, barWeightKg, options);
  const loadedCount = Math.min(
    WARMUP_RAMP_PERCENTAGES.length,
    candidates.length
  );
  const ramp: WarmupRampSet[] = [
    { weightKg: barWeightKg, reps: WARMUP_EMPTY_BAR_REPS },
  ];

  let prevWeightKg = barWeightKg;
  let prevStack: number[] = [];
  for (let index = 0; index < loadedCount; index += 1) {
    const percentage = WARMUP_RAMP_PERCENTAGES[index];
    const evenTargetKg =
      barWeightKg +
      ((index + 1) / (loadedCount + 1)) * (workingWeight - barWeightKg);
    // Near-bar working weights can push the percentage target into the empty
    // bar; keep it above the evenly spaced minimum instead.
    const targetKg = Math.max(
      workingWeight * percentage,
      evenTargetKg
    );
    const candidate = chooseWarmupWeight({
      targetKg,
      workingWeightKg: workingWeight,
      prevWeightKg,
      prevStack,
      candidates,
      remainingStepsAfter: loadedCount - index - 1,
    });
    if (!candidate) {
      continue;
    }
    ramp.push({
      weightKg: candidate.weightKg,
      reps: repsForRampRatio(candidate.weightKg / workingWeight),
    });
    prevWeightKg = candidate.weightKg;
    prevStack = candidate.platesKg;
  }

  return ramp;
}

export function generateWarmupSets(
  workingWeightKg: number,
  options: WarmupOptions = {}
): WarmupRampSet[] {
  return generateWarmupRamp(workingWeightKg, options);
}

export const buildWarmupRamp = generateWarmupRamp;
