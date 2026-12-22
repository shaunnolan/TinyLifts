import {
  DEFAULT_BAR_WEIGHT_KG,
  diffPlateStacks,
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

export interface WarmupRampSet {
  weightKg: number;
  reps: number;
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

function loadWarmupCandidates(
  workingWeightKg: number,
  barWeightKg: number
): WarmupCandidate[] {
  const maxStep = Math.floor(
    (workingWeightKg - barWeightKg) / WARMUP_LOADABLE_INCREMENT_KG + EPSILON
  );
  const candidates: WarmupCandidate[] = [];
  for (let step = 1; step <= maxStep; step += 1) {
    const weightKg = roundPlateWeight(
      barWeightKg + step * WARMUP_LOADABLE_INCREMENT_KG
    );
    if (weightKg >= workingWeightKg - EPSILON) {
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
    if (clean.targetPlatesPerSideKg.length === 0) {
      continue;
    }
    candidates.push({ weightKg, platesKg: clean.targetPlatesPerSideKg });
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

  const candidates = loadWarmupCandidates(workingWeight, barWeightKg);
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
  options: { barWeightKg?: number } = {}
): WarmupRampSet[] {
  return generateWarmupRamp(workingWeightKg, options);
}

export const buildWarmupRamp = generateWarmupRamp;
