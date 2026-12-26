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
  /**
   * Optional per-side plate count limits keyed by denomination in kg. One
   * unit is one plate per side (one home pair). A finite number caps how many
   * plates of that size may be loaded per side; Infinity means unlimited.
   * When provided, only denominations with a positive limit are available.
   */
  platePairLimits?: Readonly<Record<number, number>>;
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

export interface ResolvedPlateInventory {
  availablePlatesKg: number[];
  /** Undefined means every available denomination is unlimited. */
  platePairLimits?: Readonly<Record<number, number>>;
}

const EPSILON = 1e-9;
const INFINITE_COINS = 1_000_000_000;
const MAX_GENERAL_SCALED_SUM = 100_000;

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

function normalizePlateLimit(value: unknown): number {
  if (value === Number.POSITIVE_INFINITY) {
    return Number.POSITIVE_INFINITY;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Resolve which denominations are available and whether they are bounded.
 * Preserves the historical defaults when neither explicit inventory nor
 * limits are supplied, and treats an explicit list without limits as
 * unbounded.
 */
export function resolvePlateInventory(
  availablePlatesKg?: readonly number[],
  platePairLimits?: Readonly<Record<number, number>>
): ResolvedPlateInventory {
  if (availablePlatesKg === undefined && platePairLimits === undefined) {
    return {
      availablePlatesKg: [...DEFAULT_AVAILABLE_PLATES_KG],
      platePairLimits: DEFAULT_PLATE_PAIR_LIMITS,
    };
  }

  if (platePairLimits === undefined) {
    return {
      availablePlatesKg: sanitizePlateList(availablePlatesKg),
      platePairLimits: undefined,
    };
  }

  const candidateWeights =
    availablePlatesKg !== undefined
      ? sanitizePlateList(availablePlatesKg)
      : sanitizePlateList(
          Object.keys(platePairLimits)
            .map((key) => Number(key))
            .filter((key) => Number.isFinite(key) && key > 0)
        );

  const effectivePlates: number[] = [];
  const effectiveLimits: Record<number, number> = {};
  for (const weight of candidateWeights) {
    const limit = normalizePlateLimit(platePairLimits[weight]);
    if (limit > 0) {
      effectivePlates.push(weight);
      effectiveLimits[weight] = limit;
    }
  }
  effectivePlates.sort((a, b) => b - a);

  return {
    availablePlatesKg: effectivePlates,
    platePairLimits: effectiveLimits,
  };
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

interface PlateCoin {
  weightKg: number;
  units: number;
  limit: number;
}

interface ScaledPlateCoin {
  weightKg: number;
  units: number;
  scaledUnits: number;
  limit: number;
}

interface CoinChangeResult {
  platesKg: number[];
  sumKg: number;
}

interface LargeTargetCandidate {
  sumScaled: number;
  count: number;
  baseCount: number;
  remainder: number;
}

function buildCoins(inventory: ResolvedPlateInventory): PlateCoin[] {
  const limits = inventory.platePairLimits;
  return inventory.availablePlatesKg
    .map((weightKg) => {
      const rounded = roundPlateWeight(weightKg);
      const rawLimit =
        limits === undefined ? Number.POSITIVE_INFINITY : limits[rounded] ?? 0;
      return {
        weightKg: rounded,
        units: toUnits(rounded),
        limit:
          limits === undefined
            ? Number.POSITIVE_INFINITY
            : normalizePlateLimit(rawLimit),
      };
    })
    .filter((coin) => coin.units > 0 && coin.limit > 0)
    .sort((a, b) => b.units - a.units);
}

function greatestCommonDivisor(a: number, b: number): number {
  let first = Math.abs(a);
  let second = Math.abs(b);
  while (second !== 0) {
    const remainder = first % second;
    first = second;
    second = remainder;
  }
  return first;
}

function addUnlimitedCoin(
  previous: Int32Array,
  coinUnits: number,
  maxSum: number
): Int32Array {
  const next = new Int32Array(previous);
  for (let sum = coinUnits; sum <= maxSum; sum += 1) {
    const base = next[sum - coinUnits];
    if (base < INFINITE_COINS) {
      const candidate = base + 1;
      if (candidate < next[sum]) {
        next[sum] = candidate;
      }
    }
  }
  return next;
}

/**
 * Bounded coin change with O(maxSum) work per denomination using a monotone
 * queue over each residue class modulo the coin size.
 */
function addBoundedCoin(
  previous: Int32Array,
  coinUnits: number,
  limit: number,
  maxSum: number
): Int32Array {
  if (limit <= 0) {
    return new Int32Array(previous);
  }
  const next = new Int32Array(maxSum + 1);
  next.fill(INFINITE_COINS);
  const maxResidue = Math.min(coinUnits - 1, maxSum);
  for (let residue = 0; residue <= maxResidue; residue += 1) {
    const count = Math.floor((maxSum - residue) / coinUnits) + 1;
    const queueIndex = new Int32Array(count);
    const queueValue = new Int32Array(count);
    let head = 0;
    let tail = 0;
    for (let step = 0; step < count; step += 1) {
      const sum = residue + step * coinUnits;
      const base = previous[sum];
      if (base < INFINITE_COINS) {
        const value = base - step;
        while (head < tail && queueValue[tail - 1] >= value) {
          tail -= 1;
        }
        queueIndex[tail] = step;
        queueValue[tail] = value;
        tail += 1;
      }
      while (head < tail && queueIndex[head] < step - limit) {
        head += 1;
      }
      if (head < tail) {
        const candidate = queueValue[head] + step;
        if (candidate < next[sum]) {
          next[sum] = candidate;
        }
      }
    }
  }
  return next;
}

function reconstructStack(
  suffix: readonly Int32Array[],
  coins: readonly ScaledPlateCoin[],
  bestSum: number
): number[] {
  const stack: number[] = [];
  let remaining = bestSum;
  let coinsLeft = suffix[0][bestSum];
  for (let index = 0; index < coins.length && coinsLeft > 0; index += 1) {
    const coin = coins[index];
    const bySum = Math.floor(remaining / coin.scaledUnits);
    const maxTake = Number.isFinite(coin.limit)
      ? Math.min(coin.limit, bySum, coinsLeft)
      : Math.min(bySum, coinsLeft);
    let chosen = -1;
    for (let take = maxTake; take >= 0; take -= 1) {
      const nextRemaining = remaining - take * coin.scaledUnits;
      const needed = coinsLeft - take;
      if (needed < 0) {
        continue;
      }
      if (index === coins.length - 1) {
        if (nextRemaining === 0 && needed === 0) {
          chosen = take;
          break;
        }
      } else if (suffix[index + 1][nextRemaining] === needed) {
        chosen = take;
        break;
      }
    }
    if (chosen <= 0) {
      continue;
    }
    for (let count = 0; count < chosen; count += 1) {
      stack.push(coin.weightKg);
    }
    remaining -= chosen * coin.scaledUnits;
    coinsLeft -= chosen;
  }
  return stack;
}

/**
 * Exact fast path for large targets when the largest denomination is
 * unlimited. The largest coin is used as the base; any minimum-plate
 * representation has fewer than C non-base coins, so only a bounded remainder
 * table is needed. Smaller denominations may be bounded or unlimited.
 */
function findNearestLargeUnlimitedBase(
  targetUnits: number,
  coins: readonly PlateCoin[],
  gcdUnits: number,
  maxSumUnits: number = Number.POSITIVE_INFINITY
): CoinChangeResult {
  const scaledCoins: ScaledPlateCoin[] = coins.map((coin) => ({
    weightKg: coin.weightKg,
    units: coin.units,
    scaledUnits: coin.units / gcdUnits,
    limit: coin.limit,
  }));
  const baseCoin = scaledCoins[0];
  const baseUnits = baseCoin.scaledUnits;
  const targetScaled = targetUnits / gcdUnits;
  const remainderCoins = scaledCoins.slice(1);
  const maxRemainder = (baseUnits - 1) * (baseUnits - 1);

  const suffix: Int32Array[] = new Array(remainderCoins.length + 1);
  const baseTable = new Int32Array(maxRemainder + 1);
  baseTable.fill(INFINITE_COINS);
  baseTable[0] = 0;
  suffix[remainderCoins.length] = baseTable;
  for (let index = remainderCoins.length - 1; index >= 0; index -= 1) {
    const coin = remainderCoins[index];
    suffix[index] = Number.isFinite(coin.limit)
      ? addBoundedCoin(
          suffix[index + 1],
          coin.scaledUnits,
          coin.limit,
          maxRemainder
        )
      : addUnlimitedCoin(
          suffix[index + 1],
          coin.scaledUnits,
          maxRemainder
        );
  }
  const remainderMinCoins = suffix[0];

  let best: LargeTargetCandidate | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  const consider = (remainder: number, baseCount: number, nonBaseCount: number) => {
    if (baseCount < 0) {
      return;
    }
    const sumScaled = remainder + baseCount * baseUnits;
    const sumUnits = sumScaled * gcdUnits;
    if (sumUnits > maxSumUnits) {
      return;
    }
    const distance = Math.abs(sumUnits - targetUnits);
    const count = nonBaseCount + baseCount;
    const currentBest = best;
    const isBetter =
      currentBest === null ||
      distance < bestDistance ||
      (distance === bestDistance && sumScaled < currentBest.sumScaled) ||
      (distance === bestDistance &&
        sumScaled === currentBest.sumScaled &&
        count < currentBest.count) ||
      (distance === bestDistance &&
        sumScaled === currentBest.sumScaled &&
        count === currentBest.count &&
        baseCount > currentBest.baseCount);
    if (isBetter) {
      best = { sumScaled, count, baseCount, remainder };
      bestDistance = distance;
    }
  };

  const maxSumScaledUnits = Math.floor(maxSumUnits / gcdUnits);
  for (let remainder = 0; remainder <= maxRemainder; remainder += 1) {
    const nonBaseCount = remainderMinCoins[remainder];
    if (nonBaseCount >= INFINITE_COINS) {
      continue;
    }
    if (remainder > maxSumScaledUnits) {
      continue;
    }
    const maxBaseCount = Math.floor(
      (maxSumScaledUnits - remainder) / baseUnits
    );
    const rawBaseCount = Math.floor((targetScaled - remainder) / baseUnits);
    const baseCount = Math.min(maxBaseCount, Math.max(0, rawBaseCount));
    consider(remainder, baseCount, nonBaseCount);
    consider(
      remainder,
      Math.min(maxBaseCount, baseCount + 1),
      nonBaseCount
    );
  }

  if (best === null) {
    return { platesKg: [], sumKg: 0 };
  }

  const chosen = best as LargeTargetCandidate;
  const stack: number[] = [];
  for (let count = 0; count < chosen.baseCount; count += 1) {
    stack.push(baseCoin.weightKg);
  }
  if (chosen.remainder > 0) {
    let remaining = chosen.remainder;
    let coinsLeft = remainderMinCoins[chosen.remainder];
    for (
      let index = 0;
      index < remainderCoins.length && coinsLeft > 0;
      index += 1
    ) {
      const coin = remainderCoins[index];
      const bySum = Math.floor(remaining / coin.scaledUnits);
      const maxTake = Number.isFinite(coin.limit)
        ? Math.min(coin.limit, bySum, coinsLeft)
        : Math.min(bySum, coinsLeft);
      let taken = -1;
      for (let take = maxTake; take >= 0; take -= 1) {
        const nextRemaining = remaining - take * coin.scaledUnits;
        const needed = coinsLeft - take;
        if (needed < 0) {
          continue;
        }
        if (index === remainderCoins.length - 1) {
          if (nextRemaining === 0 && needed === 0) {
            taken = take;
            break;
          }
        } else if (suffix[index + 1][nextRemaining] === needed) {
          taken = take;
          break;
        }
      }
      if (taken <= 0) {
        continue;
      }
      for (let count = 0; count < taken; count += 1) {
        stack.push(coin.weightKg);
      }
      remaining -= taken * coin.scaledUnits;
      coinsLeft -= taken;
    }
  }

  return {
    platesKg: stack,
    sumKg: roundPlateWeight(
      ((chosen.sumScaled * gcdUnits) / WEIGHT_PRECISION)
    ),
  };
}

/**
 * Nearest-achievable coin change over a (possibly bounded) inventory. Ties
 * prefer the lower total weight, then fewer plates, then the lexicographically
 * heaviest inside-to-outside stack (heaviest plates closer to the bar).
 */
function findNearestPlateCombination(
  desiredKg: number,
  coins: readonly PlateCoin[],
  maxSumExclusiveKg?: number
): CoinChangeResult {
  const clampedDesired = Math.max(0, desiredKg);
  if (coins.length === 0) {
    return { platesKg: [], sumKg: 0 };
  }

  const targetUnits = toUnits(clampedDesired);
  const largestCoinUnits = coins[0].units;
  const allUnlimited = coins.every(
    (coin) => coin.limit === Number.POSITIVE_INFINITY
  );

  let maxSumUnits: number;
  if (allUnlimited) {
    maxSumUnits = targetUnits + largestCoinUnits;
  } else {
    let finiteTotalUnits = 0;
    let hasUnlimited = false;
    for (const coin of coins) {
      if (!Number.isFinite(coin.limit)) {
        hasUnlimited = true;
        break;
      }
      finiteTotalUnits += coin.limit * coin.units;
    }
    maxSumUnits = hasUnlimited
      ? targetUnits + largestCoinUnits
      : Math.min(finiteTotalUnits, targetUnits + largestCoinUnits);
  }
  if (maxSumExclusiveKg !== undefined && Number.isFinite(maxSumExclusiveKg)) {
    const maxAllowedUnits = Math.max(
      0,
      Math.ceil(maxSumExclusiveKg * WEIGHT_PRECISION) - 1
    );
    maxSumUnits = Math.min(maxSumUnits, maxAllowedUnits);
  }

  let gcdUnits = coins[0].units;
  for (let index = 1; index < coins.length; index += 1) {
    gcdUnits = greatestCommonDivisor(gcdUnits, coins[index].units);
  }

  const maxSumScaled = Math.floor(maxSumUnits / gcdUnits);
  if (
    coins[0].limit === Number.POSITIVE_INFINITY &&
    maxSumScaled > MAX_GENERAL_SCALED_SUM
  ) {
    return findNearestLargeUnlimitedBase(
      targetUnits,
      coins,
      gcdUnits,
      maxSumUnits
    );
  }

  const scaledCoins: ScaledPlateCoin[] = coins.map((coin) => ({
    weightKg: coin.weightKg,
    units: coin.units,
    scaledUnits: coin.units / gcdUnits,
    limit: coin.limit,
  }));

  const suffix: Int32Array[] = new Array(scaledCoins.length + 1);
  const baseTable = new Int32Array(maxSumScaled + 1);
  baseTable.fill(INFINITE_COINS);
  baseTable[0] = 0;
  suffix[scaledCoins.length] = baseTable;

  for (let index = scaledCoins.length - 1; index >= 0; index -= 1) {
    const coin = scaledCoins[index];
    suffix[index] = Number.isFinite(coin.limit)
      ? addBoundedCoin(
          suffix[index + 1],
          coin.scaledUnits,
          coin.limit,
          maxSumScaled
        )
      : addUnlimitedCoin(
          suffix[index + 1],
          coin.scaledUnits,
          maxSumScaled
        );
  }

  let bestSumScaled = 0;
  let bestDistance = Math.abs(targetUnits);
  const minCoins = suffix[0];
  for (let sum = 1; sum <= maxSumScaled; sum += 1) {
    if (minCoins[sum] >= INFINITE_COINS) {
      continue;
    }
    const sumUnits = sum * gcdUnits;
    const distance = Math.abs(sumUnits - targetUnits);
    if (
      distance < bestDistance ||
      (distance === bestDistance && sum < bestSumScaled)
    ) {
      bestSumScaled = sum;
      bestDistance = distance;
    }
  }

  const platesKg =
    bestSumScaled === 0
      ? []
      : reconstructStack(suffix, scaledCoins, bestSumScaled);

  return {
    platesKg,
    sumKg: roundPlateWeight((bestSumScaled * gcdUnits) / WEIGHT_PRECISION),
  };
}

export interface NearestLoadableWeightRequest {
  targetWeightKg: number;
  barWeightKg?: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
  /** Achieved total weight must stay strictly below this value. */
  belowWeightKg?: number;
}

/**
 * Find the loadable total weight nearest to the target using the active plate
 * inventory. Ties break downward, and an optional exclusive upper bound keeps
 * the result inside a caller's valid range.
 */
export function findNearestLoadableWeightKg(
  request: NearestLoadableWeightRequest
): number {
  const barWeightKg = roundPlateWeight(
    Number.isFinite(request.barWeightKg)
      ? (request.barWeightKg as number)
      : DEFAULT_BAR_WEIGHT_KG
  );
  const rawTargetKg = Number.isFinite(request.targetWeightKg)
    ? request.targetWeightKg
    : barWeightKg;
  let maxSideWeightKg: number | undefined;
  if (
    request.belowWeightKg !== undefined &&
    Number.isFinite(request.belowWeightKg)
  ) {
    if (request.belowWeightKg <= barWeightKg + EPSILON) {
      return barWeightKg;
    }
    maxSideWeightKg = Math.max(0, (request.belowWeightKg - barWeightKg) / 2);
  }
  const targetSideWeightKg = Math.max(0, (rawTargetKg - barWeightKg) / 2);
  const coins = buildCoins(
    resolvePlateInventory(
      request.availablePlatesKg,
      request.platePairLimits
    )
  );
  const combination = findNearestPlateCombination(
    targetSideWeightKg,
    coins,
    maxSideWeightKg
  );
  return roundPlateWeight(barWeightKg + combination.sumKg * 2);
}

export type PlateInventoryInput =
  | {
      availablePlatesKg?: readonly number[];
      platePairLimits?: Readonly<Record<number, number>>;
      /** Accepted structurally for EquipmentConfig / ReentryPlateProfile callers. */
      maxLoadKg?: number | null;
      barWeightKg?: number;
      environment?: string;
    }
  | readonly number[];

function resolveInventoryInput(
  inventory: PlateInventoryInput | undefined
): ResolvedPlateInventory {
  if (inventory === undefined) {
    return resolvePlateInventory();
  }
  if (Array.isArray(inventory)) {
    return resolvePlateInventory(inventory as readonly number[]);
  }
  const shaped = inventory as {
    availablePlatesKg?: readonly number[];
    platePairLimits?: Readonly<Record<number, number>>;
  };
  return resolvePlateInventory(
    shaped.availablePlatesKg,
    shaped.platePairLimits
  );
}

/**
 * Greatest total weight that is loadable with the active inventory and is
 * less than or equal to `targetWeightKg`, floored at `emptyBarWeightKg`.
 *
 * Symmetric loading is evaluated per side from the actual available plate
 * pair counts (bounded, exact coin-change over integer gram units). If the
 * target is at or below the bar, or no symmetric plate combination fits, the
 * empty bar weight is returned. A small epsilon prevents IEEE-754 drift on
 * exact boundaries (for example `60 * 0.9 = 54` with 1.25 kg plates -> 52.5).
 */
export function roundDownToLoadable(
  targetWeightKg: number,
  emptyBarWeightKg: number,
  inventory?: PlateInventoryInput
): number {
  const barWeightKg =
    typeof emptyBarWeightKg === 'number' &&
    Number.isFinite(emptyBarWeightKg) &&
    emptyBarWeightKg > 0
      ? roundPlateWeight(emptyBarWeightKg)
      : DEFAULT_BAR_WEIGHT_KG;
  if (typeof targetWeightKg !== 'number' || !Number.isFinite(targetWeightKg)) {
    return barWeightKg;
  }
  const roundedTargetKg = roundPlateWeight(targetWeightKg);
  const perSideTargetKg = (roundedTargetKg - barWeightKg) / 2;
  if (roundedTargetKg <= barWeightKg + EPSILON || perSideTargetKg <= 0) {
    return barWeightKg;
  }

  const resolvedInventory = resolveInventoryInput(inventory);
  if (resolvedInventory.availablePlatesKg.length === 0) {
    return barWeightKg;
  }

  const achievedWeightKg = findNearestLoadableWeightKg({
    targetWeightKg: roundedTargetKg,
    barWeightKg,
    availablePlatesKg: resolvedInventory.availablePlatesKg,
    platePairLimits: resolvedInventory.platePairLimits,
    // Exclusive bound just above the rounded target permits an exact load
    // while guaranteeing the result never exceeds the target.
    belowWeightKg: roundedTargetKg + 1e-9,
  });
  if (
    achievedWeightKg <= barWeightKg + EPSILON ||
    achievedWeightKg > roundedTargetKg + 1e-9
  ) {
    return barWeightKg;
  }
  return roundPlateWeight(achievedWeightKg);
}

/**
 * Preserve the exact physical inner -> outer order already on the bar.
 * Descending (heaviest-inside) ordering only comes from a clean load or an
 * explicit workset rebuild, never from re-sorting kept plates.
 */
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
    if (limit === undefined || count > limit) {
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
  const inventory = resolvePlateInventory(
    request.availablePlatesKg,
    request.platePairLimits
  );
  const coins = buildCoins(inventory);
  const plateLimits = inventory.platePairLimits;
  const findCombination = (desiredKg: number) =>
    findNearestPlateCombination(desiredKg, coins);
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

    const withinPlateLimits =
      plateLimits === undefined ||
      stackRespectsPlateLimits(additiveStack, plateLimits);
    const noMorePlatesThanClean =
      plateLimits === undefined ||
      additiveStack.length <= clean.platesKg.length;

    if (
      withinPlateLimits &&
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

export interface PlateChange {
  unchangedCount: number;
  remove: number[];
  add: number[];
  /**
   * True when a heavy stack (4+ plates per side) is stripped completely with
   * no shared inner plate, so `PlateChangeStrip` collapses to a quiet
   * `Clear bar` state. Always false when the previous stack is empty (first
   * set of the session), even though `remove` and `add` still carry the full
   * LIFO diff for callers and accessibility.
   */
  clearBar: boolean;
}

/**
 * Physical plate change between two inner -> outer stacks on one side.
 * Uses the same rounded common-prefix LIFO diff as the plate solver:
 * removals are outermost-first, additions are innermost-first.
 */
export function getPlateChange(
  prevPlatesPerSide: readonly number[],
  nextPlatesPerSide: readonly number[]
): PlateChange {
  const diff = diffPlateStacks(prevPlatesPerSide, nextPlatesPerSide);
  const unchangedCount = diff.sharedPrefix.length;
  const prevCount = prevPlatesPerSide.length;
  return {
    unchangedCount,
    remove: [...diff.toRemove],
    add: [...diff.toAdd],
    clearBar: prevCount >= 4 && unchangedCount === 0,
  };
}
