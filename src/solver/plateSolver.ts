export const DEFAULT_BAR_WEIGHT_KG = 20;
export const DEFAULT_AVAILABLE_PLATES_KG = [20, 15, 10, 5, 2.5, 1.25] as const;

export type PlateLoadingMode = 'warmup' | 'workset';

export interface PlateLoadRequest {
  /** User's requested total weight, including the bar. */
  targetWeightKg: number;
  /** Bar weight in kg. Defaults to 20 kg. */
  barWeightKg?: number;
  /**
   * Available plate pair denominations in kg. Each denomination may be used
   * more than once per side (e.g. two 20 kg plates per side).
   */
  availablePlatesKg?: readonly number[];
  /** Plates currently loaded on one side, ordered inside -> outside. */
  currentPlatesPerSideKg?: readonly number[];
  /**
   * Work sets use a clean, heaviest-inside stack. Warm-ups prefer adding
   * plates to the existing stack before considering a strip-and-reload.
   */
  mode?: PlateLoadingMode;
}

export interface PlateStackDelta {
  /** Inner plates that are identical in both stacks and stay on the bar. */
  sharedPrefix: number[];
  /** Plates to slide off, outermost first (LIFO order). */
  toRemove: number[];
  /** Plates to slide on, innermost first (inside -> outside). */
  toAdd: number[];
}

export interface PlateLoadPlan extends PlateStackDelta {
  requestedWeightKg: number;
  achievedWeightKg: number;
  barWeightKg: number;
  mode: PlateLoadingMode;
  currentPlatesPerSideKg: number[];
  targetPlatesPerSideKg: number[];
  /** Total weight on one side after loading, excluding the bar. */
  targetSideWeightKg: number;
  addPerSideKg: number;
  removePerSideKg: number;
  netPerSideKg: number;
  /** True when the exact requested weight could not be loaded. */
  rounded: boolean;
  /** Human-readable explanation when nearest-achievable rounding occurred. */
  note: string | null;
  /** Explicit per-side physical instruction. */
  instruction: string;
}

const WEIGHT_PRECISION = 1000;
const EPSILON = 1e-9;
const INFINITE_COINS = 1_000_000_000;

/** Round plate weights to avoid floating-point noise in arithmetic. */
export function roundPlateWeight(value: number): number {
  return Math.round(value * WEIGHT_PRECISION) / WEIGHT_PRECISION;
}

/** Format a weight compactly for labels and instructions (`20`, `72.5`, `1.25`). */
export function formatWeightKg(value: number): string {
  return String(roundPlateWeight(value));
}

function sanitizePlateList(plates: readonly number[] | undefined): number[] {
  if (!plates) {
    return [];
  }
  const seen = new Set<number>();
  const result: number[] = [];
  for (const raw of plates) {
    if (!Number.isFinite(raw) || raw <= 0) {
      continue;
    }
    const weight = roundPlateWeight(raw);
    if (!seen.has(weight)) {
      seen.add(weight);
      result.push(weight);
    }
  }
  return result;
}

function normalizeAvailablePlates(plates: readonly number[] | undefined): number[] {
  const cleaned =
    plates === undefined ? [...DEFAULT_AVAILABLE_PLATES_KG] : sanitizePlateList(plates);
  return cleaned.sort((a, b) => b - a);
}

function normalizeStack(plates: readonly number[] | undefined): number[] {
  if (!plates) {
    return [];
  }
  return plates
    .filter((plate) => Number.isFinite(plate) && plate > 0)
    .map((plate) => roundPlateWeight(plate));
}

function sumPlates(plates: readonly number[]): number {
  return roundPlateWeight(plates.reduce((total, plate) => total + plate, 0));
}

function toUnits(weightKg: number): number {
  return Math.round(roundPlateWeight(weightKg) * WEIGHT_PRECISION);
}

interface CoinChangeResult {
  platesKg: number[];
  sumKg: number;
}

/**
 * Nearest-achievable unbounded coin change. Ties prefer the lower total
 * weight, then fewer plates, then heavier plates closer to the bar.
 */
function findNearestPlateCombination(
  desiredKg: number,
  availablePlatesKg: readonly number[]
): CoinChangeResult {
  const clampedDesired = Math.max(0, desiredKg);
  if (availablePlatesKg.length === 0) {
    return { platesKg: [], sumKg: 0 };
  }

  const coins = availablePlatesKg
    .map((plate) => toUnits(plate))
    .filter((coin) => coin > 0)
    .sort((a, b) => b - a);

  if (coins.length === 0) {
    return { platesKg: [], sumKg: 0 };
  }

  const targetUnits = toUnits(clampedDesired);
  const largestCoin = coins[0];
  const maxSum = targetUnits + largestCoin;

  const minPlates = new Int32Array(maxSum + 1);
  minPlates.fill(INFINITE_COINS);
  minPlates[0] = 0;

  for (let sum = 1; sum <= maxSum; sum += 1) {
    let best = INFINITE_COINS;
    for (const coin of coins) {
      if (coin > sum) {
        continue;
      }
      const candidate = minPlates[sum - coin] + 1;
      if (candidate < best) {
        best = candidate;
      }
    }
    minPlates[sum] = best;
  }

  let bestSum = 0;
  let bestDistance = Math.abs(targetUnits);
  for (let sum = 1; sum <= maxSum; sum += 1) {
    if (minPlates[sum] >= INFINITE_COINS) {
      continue;
    }
    const distance = Math.abs(sum - targetUnits);
    if (distance < bestDistance || (distance === bestDistance && sum < bestSum)) {
      bestSum = sum;
      bestDistance = distance;
    }
  }

  // Reconstruct the lexicographically heaviest stack that uses the fewest
  // plates for the chosen achievable total.
  const platesUnits: number[] = [];
  let remaining = bestSum;
  while (remaining > 0) {
    let picked = false;
    for (const coin of coins) {
      if (
        coin <= remaining &&
        minPlates[remaining - coin] === minPlates[remaining] - 1
      ) {
        platesUnits.push(coin);
        remaining -= coin;
        picked = true;
        break;
      }
    }
    if (!picked) {
      break;
    }
  }

  const platesKg = platesUnits.map((units) => roundPlateWeight(units / WEIGHT_PRECISION));
  return {
    platesKg,
    sumKg: roundPlateWeight(bestSum / WEIGHT_PRECISION),
  };
}

/**
 * Longest-shared-prefix diff between two inside -> outside stacks. Removal
 * happens LIFO (outermost first) and additions load inside -> outside.
 */
export function diffPlateStacks(
  currentPlates: readonly number[],
  targetPlates: readonly number[]
): PlateStackDelta {
  const current = normalizeStack(currentPlates);
  const target = normalizeStack(targetPlates);

  let sharedCount = 0;
  while (
    sharedCount < current.length &&
    sharedCount < target.length &&
    Math.abs(current[sharedCount] - target[sharedCount]) < EPSILON
  ) {
    sharedCount += 1;
  }

  return {
    sharedPrefix: current.slice(0, sharedCount),
    toRemove: current.slice(sharedCount).reverse(),
    toAdd: target.slice(sharedCount),
  };
}

function describeSharedPlates(sharedPrefix: readonly number[]): string {
  return sharedPrefix.map((plate) => formatWeightKg(plate)).join(' + ');
}

function buildInstruction(delta: PlateStackDelta, addKg: number, removeKg: number): string {
  const keptPlates =
    delta.sharedPrefix.length > 0
      ? `(keep the ${describeSharedPlates(delta.sharedPrefix)} kg on the bar)`
      : '';

  if (delta.toAdd.length === 0 && delta.toRemove.length === 0) {
    return delta.sharedPrefix.length > 0
      ? `No changes per side ${keptPlates}`
      : 'No changes per side';
  }

  if (delta.toAdd.length > 0 && delta.toRemove.length === 0) {
    return keptPlates
      ? `+ ${formatWeightKg(addKg)} kg per side ${keptPlates}`
      : `+ ${formatWeightKg(addKg)} kg per side`;
  }

  if (delta.toRemove.length > 0 && delta.toAdd.length === 0) {
    return `- ${formatWeightKg(removeKg)} kg per side`;
  }

  const base = `- ${formatWeightKg(removeKg)} kg, + ${formatWeightKg(addKg)} kg per side`;
  return keptPlates ? `${base} ${keptPlates}` : base;
}

/**
 * Solve a zero-math LIFO plate-loading plan for one side of the barbell.
 * Warm-up plans try to keep the existing stack and only add plates; work-set
 * plans rebuild a clean heaviest-inside stack anchored to available plates.
 */
export function solvePlateLoading(request: PlateLoadRequest): PlateLoadPlan {
  const barWeightKg = roundPlateWeight(
    Number.isFinite(request.barWeightKg)
      ? (request.barWeightKg as number)
      : DEFAULT_BAR_WEIGHT_KG
  );
  const requestedWeightKg = roundPlateWeight(
    Number.isFinite(request.targetWeightKg) ? request.targetWeightKg : barWeightKg
  );
  const mode: PlateLoadingMode = request.mode ?? 'workset';
  const available = normalizeAvailablePlates(request.availablePlatesKg);
  // Preserve the exact physical inner -> outer order already on the bar.
  // Descending (heaviest-inside) ordering only comes from a clean load or an
  // explicit workset rebuild, never from re-sorting kept plates.
  const currentStack = normalizeStack(request.currentPlatesPerSideKg);

  const requestedSideWeight = Math.max(
    0,
    roundPlateWeight((requestedWeightKg - barWeightKg) / 2)
  );

  const clean = findNearestPlateCombination(requestedSideWeight, available);
  let targetStack = clean.platesKg;
  let targetSideWeight = clean.sumKg;

  if (mode === 'warmup') {
    const currentSideWeight = sumPlates(currentStack);
    const desiredAddition = Math.max(
      0,
      roundPlateWeight(requestedSideWeight - currentSideWeight)
    );
    const additive = findNearestPlateCombination(desiredAddition, available);
    const additiveStack = [...currentStack, ...additive.platesKg];
    const additiveSideWeight = roundPlateWeight(
      currentSideWeight + additive.sumKg
    );

    const additiveDistance = Math.abs(additiveSideWeight - requestedSideWeight);
    const cleanDistance = Math.abs(clean.sumKg - requestedSideWeight);

    if (additiveDistance <= cleanDistance + EPSILON) {
      targetStack = additiveStack;
      targetSideWeight = additiveSideWeight;
    }
  }

  const achievedWeightKg = roundPlateWeight(barWeightKg + targetSideWeight * 2);
  const rounded = Math.abs(achievedWeightKg - requestedWeightKg) > EPSILON;
  const note = rounded
    ? `Loading ${formatWeightKg(achievedWeightKg)} kg instead of ${formatWeightKg(
        requestedWeightKg
      )} kg (nearest available)`
    : null;

  const delta = diffPlateStacks(currentStack, targetStack);
  const addPerSideKg = sumPlates(delta.toAdd);
  const removePerSideKg = sumPlates(delta.toRemove);
  const netPerSideKg = roundPlateWeight(addPerSideKg - removePerSideKg);
  const instruction = buildInstruction(delta, addPerSideKg, removePerSideKg);

  return {
    requestedWeightKg,
    achievedWeightKg,
    barWeightKg,
    mode,
    currentPlatesPerSideKg: currentStack,
    targetPlatesPerSideKg: targetStack,
    targetSideWeightKg: targetSideWeight,
    ...delta,
    addPerSideKg,
    removePerSideKg,
    netPerSideKg,
    rounded,
    note,
    instruction,
  };
}

/** Alias kept for callers that describe the solver by its LIFO behaviour. */
export const solveLifoPlateLoading = solvePlateLoading;
