import {
  formatRoundedWeightNote,
  formatSolverInstruction,
} from '../copy/format';
import {
  roundPlateWeight,
  WEIGHT_PRECISION,
} from '../copy/weight';

export { formatWeightKg, roundPlateWeight } from '../copy/weight';

export const DEFAULT_BAR_WEIGHT_KG = 20;
export const DEFAULT_AVAILABLE_PLATES_KG = [20, 15, 10, 5, 2.5, 1.25] as const;
/**
 * Interim default plate inventory per side until a dynamic GymProfile is
 * wired up: one pair each of 15/10/5/2.5/1.25 kg, with as many 20 kg pairs as
 * a target needs.
 */
export const DEFAULT_PLATE_PAIR_LIMITS: Readonly<Record<number, number>> = {
  20: Number.POSITIVE_INFINITY,
  15: 1,
  10: 1,
  5: 1,
  2.5: 1,
  1.25: 1,
};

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

const EPSILON = 1e-9;
const INFINITE_COINS = 1_000_000_000;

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

interface BoundedCandidate {
  units: number;
  platesKg: number[];
}

function isBetterBoundedCandidate(
  candidate: BoundedCandidate,
  best: BoundedCandidate,
  targetUnits: number
): boolean {
  const distance = Math.abs(candidate.units - targetUnits);
  const bestDistance = Math.abs(best.units - targetUnits);
  if (distance !== bestDistance) {
    return distance < bestDistance;
  }
  if (candidate.units !== best.units) {
    return candidate.units < best.units;
  }
  if (candidate.platesKg.length !== best.platesKg.length) {
    return candidate.platesKg.length < best.platesKg.length;
  }
  for (let index = 0; index < candidate.platesKg.length; index += 1) {
    if (candidate.platesKg[index] !== best.platesKg[index]) {
      return candidate.platesKg[index] > best.platesKg[index];
    }
  }
  return false;
}

/**
 * Bounded coin change for the default finite plate inventory. The 20 kg
 * denomination is unlimited; every other available denomination respects its
 * pair limit (one pair by default). Ties follow the same rules as the
 * unbounded clean solver: nearest total, then lower total, fewer plates, and
 * heavier plates closer to the bar.
 */
function findNearestBoundedPlateCombination(
  desiredKg: number,
  availablePlatesKg: readonly number[],
  limits: Readonly<Record<number, number>>
): CoinChangeResult {
  const clampedDesired = Math.max(0, desiredKg);
  const coins = availablePlatesKg
    .map((weightKg) => {
      const weight = roundPlateWeight(weightKg);
      return {
        weightKg: weight,
        units: toUnits(weight),
        limit: limits[weight] ?? 1,
      };
    })
    .filter((coin) => coin.units > 0)
    .sort((a, b) => b.units - a.units);

  if (coins.length === 0) {
    return { platesKg: [], sumKg: 0 };
  }

  const targetUnits = toUnits(clampedDesired);
  const maxSumUnits = targetUnits + coins[0].units;
  const unlimitedCoins = coins.filter((coin) => !Number.isFinite(coin.limit));
  const limitedItems: { weightKg: number; units: number }[] = [];
  for (const coin of coins) {
    if (Number.isFinite(coin.limit)) {
      const count = Math.max(0, Math.floor(coin.limit));
      for (let index = 0; index < count; index += 1) {
        limitedItems.push({ weightKg: coin.weightKg, units: coin.units });
      }
    }
  }

  const limitedCombos: { units: number; platesKg: number[] }[] = [];
  const walkLimited = (
    index: number,
    units: number,
    platesKg: number[]
  ) => {
    if (index >= limitedItems.length) {
      limitedCombos.push({ units, platesKg });
      return;
    }
    walkLimited(index + 1, units, platesKg);
    const item = limitedItems[index];
    if (units + item.units <= maxSumUnits) {
      walkLimited(index + 1, units + item.units, [...platesKg, item.weightKg]);
    }
  };
  walkLimited(0, 0, []);

  let best: BoundedCandidate = { units: 0, platesKg: [] };
  const consider = (units: number, platesKg: number[]) => {
    if (units < 0 || units > maxSumUnits) {
      return;
    }
    const candidate: BoundedCandidate = {
      units,
      platesKg: [...platesKg].sort((a, b) => b - a),
    };
    if (isBetterBoundedCandidate(candidate, best, targetUnits)) {
      best = candidate;
    }
  };

  // Default inventory has a single unlimited denomination (20 kg). Support
  // multiple unlimited denominations by taking the unbounded clean solution
  // for any remaining amount is unnecessary here; handle one unlimited coin
  // directly and fall back to no-unlimited for other custom layouts.
  const unlimitedCoin = unlimitedCoins[0];
  for (const combo of limitedCombos) {
    if (!unlimitedCoin) {
      consider(combo.units, combo.platesKg);
      continue;
    }
    const remaining = targetUnits - combo.units;
    const baseCount =
      remaining >= 0 ? Math.floor(remaining / unlimitedCoin.units) : 0;
    for (const count of new Set([baseCount, baseCount + 1])) {
      const safeCount = Math.max(0, count);
      consider(
        combo.units + safeCount * unlimitedCoin.units,
        [
          ...Array.from(
            { length: safeCount },
            () => unlimitedCoin.weightKg
          ),
          ...combo.platesKg,
        ]
      );
    }
  }

  return {
    platesKg: best.platesKg,
    sumKg: roundPlateWeight(best.units / WEIGHT_PRECISION),
  };
}

function stackRespectsPlateLimits(
  plates: readonly number[],
  limits: Readonly<Record<number, number>>
): boolean {
  const counts = new Map<number, number>();
  for (const plate of plates) {
    counts.set(plate, (counts.get(plate) ?? 0) + 1);
  }
  for (const [weight, count] of counts) {
    const limit = limits[weight];
    if (limit !== undefined && count > limit) {
      return false;
    }
  }
  return true;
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
  const plateLimits =
    request.availablePlatesKg === undefined
      ? DEFAULT_PLATE_PAIR_LIMITS
      : null;
  const findCombination = (desiredKg: number) =>
    plateLimits
      ? findNearestBoundedPlateCombination(
          desiredKg,
          available,
          plateLimits
        )
      : findNearestPlateCombination(desiredKg, available);
  // Preserve the exact physical inner -> outer order already on the bar.
  // Descending (heaviest-inside) ordering only comes from a clean load or an
  // explicit workset rebuild, never from re-sorting kept plates.
  const currentStack = normalizeStack(request.currentPlatesPerSideKg);

  const requestedSideWeight = Math.max(
    0,
    roundPlateWeight((requestedWeightKg - barWeightKg) / 2)
  );

  const clean = findCombination(requestedSideWeight);
  let targetStack = clean.platesKg;
  let targetSideWeight = clean.sumKg;

  if (mode === 'warmup') {
    const currentSideWeight = sumPlates(currentStack);
    const desiredAddition = Math.max(
      0,
      roundPlateWeight(requestedSideWeight - currentSideWeight)
    );
    const additive = findCombination(desiredAddition);
    const additiveStack = [...currentStack, ...additive.platesKg];
    const additiveSideWeight = roundPlateWeight(
      currentSideWeight + additive.sumKg
    );

    const additiveDistance = Math.abs(additiveSideWeight - requestedSideWeight);
    const cleanDistance = Math.abs(clean.sumKg - requestedSideWeight);

    const withinDefaultLimits =
      plateLimits === null ||
      stackRespectsPlateLimits(additiveStack, plateLimits);
    const noMorePlatesThanClean =
      plateLimits === null ||
      additiveStack.length <= clean.platesKg.length;

    if (
      withinDefaultLimits &&
      noMorePlatesThanClean &&
      additiveDistance <= cleanDistance + EPSILON
    ) {
      targetStack = additiveStack;
      targetSideWeight = additiveSideWeight;
    }
  }

  const achievedWeightKg = roundPlateWeight(barWeightKg + targetSideWeight * 2);
  const rounded = Math.abs(achievedWeightKg - requestedWeightKg) > EPSILON;
  const note = rounded
    ? formatRoundedWeightNote(achievedWeightKg, requestedWeightKg)
    : null;

  const delta = diffPlateStacks(currentStack, targetStack);
  const addPerSideKg = sumPlates(delta.toAdd);
  const removePerSideKg = sumPlates(delta.toRemove);
  const netPerSideKg = roundPlateWeight(addPerSideKg - removePerSideKg);
  const instruction = formatSolverInstruction(
    delta,
    addPerSideKg,
    removePerSideKg
  );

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
