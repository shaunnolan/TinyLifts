import { roundPlateWeight, WEIGHT_PRECISION } from '../copy/weight';
import {
  DEFAULT_BAR_WEIGHT_KG,
  findNearestLoadableWeightKg,
  resolvePlateInventory,
} from '../solver/plateSolver';

const EPSILON = 1e-9;
/** Exclusive upper bound padding so an exactly loadable target is allowed. */
const SNAP_UPPER_BOUND_EPSILON = 1e-6;
const FLOOR_STEP_KG = 5;
const MIN_PREFERRED_PLATE_KG = 2.5;
const COMMERCIAL_CAP_KG = 300;
const COMMERCIAL_HEADROOM_KG = 40;

export const REENTRY_DAY_MS = 86_400_000;
export const REENTRY_MIN_GAP_DAYS = 14;

export type ReentryTierId = 'couple-of-weeks' | 'little-while' | 'fresh-start';

export interface ReentryTier {
  id: ReentryTierId;
  dropPct: 0.1 | 0.2 | 0.3;
}

export interface ReentrySessionLike {
  id?: unknown;
  bankedAt?: unknown;
  completedAt?: unknown;
}

export interface ReentryTierInput {
  lastSession: ReentrySessionLike | null;
  sessionsBanked?: number;
  dismissedReentryForSessionId?: string | null;
  now?: number;
}

export interface ReentryPlateProfile {
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
  /**
   * Accepted so an EquipmentConfig can be passed directly. Loadability is
   * bounded by the plate profile's pair limits, which already cap Home Rack
   * loads at this maximum.
   */
  maxLoadKg?: number | null;
}

export interface WeightAdjustStepOptions {
  barWeightKg: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
  environment?: 'commercial' | 'home';
  maxLoadKg?: number | null;
  currentWeightKg: number;
}

const TIER_COUPLE_OF_WEEKS: ReentryTier = {
  id: 'couple-of-weeks',
  dropPct: 0.1,
};
const TIER_LITTLE_WHILE: ReentryTier = {
  id: 'little-while',
  dropPct: 0.2,
};
const TIER_FRESH_START: ReentryTier = {
  id: 'fresh-start',
  dropPct: 0.3,
};

function cloneTier(tier: ReentryTier): ReentryTier {
  return { id: tier.id, dropPct: tier.dropPct };
}

/**
 * Stable, deterministic key used to link a re-entry dismissal to the latest
 * banked session. Prefer the session id when it is a non-empty string, then
 * fall back to the completion timestamp so legacy/partial logs can still be
 * dismissed reliably.
 */
export function getReentrySessionKey(
  lastSession: ReentrySessionLike | null | undefined
): string | null {
  if (!lastSession) {
    return null;
  }
  if (typeof lastSession.id === 'string') {
    const trimmedId = lastSession.id.trim();
    if (trimmedId.length > 0) {
      return trimmedId;
    }
  }
  for (const candidate of [lastSession.completedAt, lastSession.bankedAt]) {
    if (candidate === undefined || candidate === null) {
      continue;
    }
    const fallback = String(candidate).trim();
    if (fallback.length > 0) {
      return fallback;
    }
  }
  return null;
}

/**
 * Fixed, automatic 3-tier Shame-Free Re-entry ladder:
 * - 14-27 days: couple-of-weeks (-10%)
 * - 28-59 days: little-while (-20%)
 * - 60+ days: fresh-start (-30%)
 *
 * The elapsed day count stays internal to this engine; callers only receive
 * the tier id and drop percentage so UI copy never renders an exact gap.
 */
export function getReentryTier(input: ReentryTierInput): ReentryTier | null {
  const { lastSession } = input;
  if (!lastSession || input.sessionsBanked === 0) {
    return null;
  }
  const sessionKey = getReentrySessionKey(lastSession);
  if (!sessionKey) {
    return null;
  }
  if (
    typeof input.dismissedReentryForSessionId === 'string' &&
    input.dismissedReentryForSessionId.trim() === sessionKey
  ) {
    return null;
  }

  const timestamp = lastSession.bankedAt ?? lastSession.completedAt;
  const bankedAtMs =
    typeof timestamp === 'number'
      ? timestamp
      : typeof timestamp === 'string'
        ? Date.parse(timestamp)
        : Number.NaN;
  if (!Number.isFinite(bankedAtMs)) {
    return null;
  }
  const now = input.now ?? Date.now();
  if (!Number.isFinite(now) || now < bankedAtMs) {
    return null;
  }

  const gapDays = Math.floor((now - bankedAtMs) / REENTRY_DAY_MS);
  if (gapDays < REENTRY_MIN_GAP_DAYS) {
    return null;
  }
  if (gapDays < 28) {
    return cloneTier(TIER_COUPLE_OF_WEEKS);
  }
  if (gapDays < 60) {
    return cloneTier(TIER_LITTLE_WHILE);
  }
  return cloneTier(TIER_FRESH_START);
}

function normalizeBarWeightKg(barWeightKg: number): number {
  if (!Number.isFinite(barWeightKg)) {
    return DEFAULT_BAR_WEIGHT_KG;
  }
  return Math.max(0, roundPlateWeight(barWeightKg));
}

function snapDownToLoadableWeightKg(input: {
  targetWeightKg: number;
  barWeightKg: number;
  availablePlatesKg: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
}): number {
  if (input.availablePlatesKg.length === 0) {
    return input.barWeightKg;
  }
  return findNearestLoadableWeightKg({
    targetWeightKg: input.targetWeightKg,
    barWeightKg: input.barWeightKg,
    availablePlatesKg: input.availablePlatesKg,
    platePairLimits: input.platePairLimits,
    // Exclusive bound just above the target allows the exact target while
    // guaranteeing the snapped weight never exceeds it.
    belowWeightKg: input.targetWeightKg + SNAP_UPPER_BOUND_EPSILON,
  });
}

/**
 * Re-entry suggestion for one lift: drop the current working weight by
 * `dropPct`, floor the added plate load to 5 kg, then snap downward to the
 * nearest loadable weight for the active Plate Profile. Preferred loadable
 * weights use plates >= 2.5 kg; 1.25/0.5 kg micro-plates are a fallback only
 * when no >= 2.5 kg load fits above the bar. Never exceeds the floored target
 * and never drops below the bar.
 */
export function getReentryWeightKg(
  currentWeightKg: number,
  barWeightKg: number,
  dropPct: number,
  plateProfile: ReentryPlateProfile
): number {
  const barKg = normalizeBarWeightKg(barWeightKg);
  if (!Number.isFinite(currentWeightKg) || currentWeightKg <= barKg) {
    return barKg;
  }

  const normalizedDropPct = Number.isFinite(dropPct)
    ? Math.min(1, Math.max(0, dropPct))
    : 0;
  const raw = currentWeightKg * (1 - normalizedDropPct);
  const added = Math.max(0, raw - barKg);
  const flooredAdded =
    Math.floor((added + EPSILON) / FLOOR_STEP_KG) * FLOOR_STEP_KG;
  const targetKg = roundPlateWeight(barKg + flooredAdded);
  if (targetKg <= barKg + EPSILON) {
    return barKg;
  }

  const inventory = resolvePlateInventory(
    plateProfile.availablePlatesKg,
    plateProfile.platePairLimits
  );
  const preferredPlates = inventory.availablePlatesKg.filter(
    (plateKg) => plateKg >= MIN_PREFERRED_PLATE_KG - EPSILON
  );
  const preferred = snapDownToLoadableWeightKg({
    targetWeightKg: targetKg,
    barWeightKg: barKg,
    availablePlatesKg: preferredPlates,
    platePairLimits: inventory.platePairLimits,
  });
  if (preferred > barKg + EPSILON) {
    return preferred;
  }

  const fallback = snapDownToLoadableWeightKg({
    targetWeightKg: targetKg,
    barWeightKg: barKg,
    availablePlatesKg: inventory.availablePlatesKg,
    platePairLimits: inventory.platePairLimits,
  });
  return fallback > barKg + EPSILON ? fallback : barKg;
}

function toWeightUnits(weightKg: number): number {
  return Math.round(roundPlateWeight(weightKg) * WEIGHT_PRECISION);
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

/**
 * Enumerate every loadable total weight in `[barWeightKg, maxTotalWeightKg]`
 * in ascending order, including any stocked micro-plates and respecting pair
 * limits. Uses a bounded/unbounded reachability DP over one side's plate
 * units (0.001 kg precision), scaled by the denominations' GCD for speed.
 */
export function getLoadableTotalWeightsKg(
  barWeightKg: number,
  plateProfile: ReentryPlateProfile,
  maxTotalWeightKg: number
): number[] {
  const barUnits = toWeightUnits(normalizeBarWeightKg(barWeightKg));
  const barKg = roundPlateWeight(barUnits / WEIGHT_PRECISION);
  if (!Number.isFinite(maxTotalWeightKg)) {
    return [barKg];
  }
  const capUnits = Math.max(barUnits, toWeightUnits(maxTotalWeightKg));
  const maxSideUnits = Math.floor((capUnits - barUnits) / 2);
  if (maxSideUnits <= 0) {
    return [barKg];
  }

  const inventory = resolvePlateInventory(
    plateProfile.availablePlatesKg,
    plateProfile.platePairLimits
  );
  const limits = inventory.platePairLimits;
  const coins: { units: number; limit: number }[] = [];
  for (const plateKg of inventory.availablePlatesKg) {
    const units = toWeightUnits(plateKg);
    if (units <= 0) {
      continue;
    }
    const limit =
      limits === undefined
        ? Number.POSITIVE_INFINITY
        : Math.floor(limits[plateKg] ?? 0);
    if (!(limit > 0)) {
      continue;
    }
    coins.push({ units, limit });
  }
  if (coins.length === 0) {
    return [barKg];
  }

  let gcdUnits = coins[0].units;
  for (let index = 1; index < coins.length; index += 1) {
    gcdUnits = greatestCommonDivisor(gcdUnits, coins[index].units);
  }
  const maxScaledSideUnits = Math.floor(maxSideUnits / gcdUnits);
  if (maxScaledSideUnits <= 0) {
    return [barKg];
  }

  const reachable = new Uint8Array(maxScaledSideUnits + 1);
  reachable[0] = 1;

  for (const coin of coins) {
    const scaledUnits = coin.units / gcdUnits;
    if (scaledUnits <= 0 || scaledUnits > maxScaledSideUnits) {
      continue;
    }
    if (!Number.isFinite(coin.limit)) {
      for (let sum = scaledUnits; sum <= maxScaledSideUnits; sum += 1) {
        if (reachable[sum - scaledUnits]) {
          reachable[sum] = 1;
        }
      }
      continue;
    }
    const maxCoins = Math.min(
      Math.floor(coin.limit),
      Math.floor(maxScaledSideUnits / scaledUnits)
    );
    if (maxCoins <= 0) {
      continue;
    }
    // Track how many of this denomination each reachable sum uses so the
    // bounded coin stays O(maxScaledSideUnits).
    const used = new Int32Array(maxScaledSideUnits + 1);
    used.fill(-1);
    for (let sum = 0; sum <= maxScaledSideUnits; sum += 1) {
      if (reachable[sum]) {
        used[sum] = 0;
      } else if (
        sum >= scaledUnits &&
        used[sum - scaledUnits] >= 0 &&
        used[sum - scaledUnits] < maxCoins
      ) {
        reachable[sum] = 1;
        used[sum] = used[sum - scaledUnits] + 1;
      }
    }
  }

  const weights: number[] = [];
  for (let sum = 0; sum <= maxScaledSideUnits; sum += 1) {
    if (!reachable[sum]) {
      continue;
    }
    const totalUnits = barUnits + sum * gcdUnits * 2;
    if (totalUnits > capUnits) {
      continue;
    }
    weights.push(roundPlateWeight(totalUnits / WEIGHT_PRECISION));
  }
  return weights.length > 0 ? weights : [barKg];
}

/**
 * Highest total weight the active Plate Profile can load. Returns null when
 * the profile is unbounded (no pair limits on one or more denominations).
 */
export function getProfileMaxLoadKg(
  barWeightKg: number,
  plateProfile: ReentryPlateProfile
): number | null {
  const barKg = normalizeBarWeightKg(barWeightKg);
  const inventory = resolvePlateInventory(
    plateProfile.availablePlatesKg,
    plateProfile.platePairLimits
  );
  const limits = inventory.platePairLimits;
  let sideWeightKg = 0;
  for (const plateKg of inventory.availablePlatesKg) {
    const limit =
      limits === undefined
        ? Number.POSITIVE_INFINITY
        : limits[plateKg] ?? 0;
    if (!Number.isFinite(limit)) {
      return null;
    }
    sideWeightKg += plateKg * Math.max(0, Math.floor(limit));
  }
  return roundPlateWeight(barKg + sideWeightKg * 2);
}

/**
 * Sorted unique loadable total weights >= barWeightKg for the active Plate
 * Profile, including stocked micro-plates (1.25/0.5 kg) and respecting pair
 * limits. Home Rack mode caps at the home max bar load (`maxLoadKg` when
 * finite, otherwise the profile's actual maximum from pair limits, or the bar
 * when no plates are stocked). Commercial mode caps at
 * `max(300, currentWeightKg + 40)`. When `environment` is omitted, a finite
 * `maxLoadKg` implies Home Rack mode; otherwise Commercial mode is assumed.
 */
export function getWeightAdjustStepsKg(
  options: WeightAdjustStepOptions
): number[] {
  const barWeightKg = normalizeBarWeightKg(options.barWeightKg);
  const currentWeightKg = Number.isFinite(options.currentWeightKg)
    ? options.currentWeightKg
    : barWeightKg;
  const environment =
    options.environment ??
    (typeof options.maxLoadKg === 'number' && Number.isFinite(options.maxLoadKg)
      ? 'home'
      : 'commercial');
  const commercialCapKg = Math.max(
    barWeightKg,
    COMMERCIAL_CAP_KG,
    currentWeightKg + COMMERCIAL_HEADROOM_KG
  );

  if (environment === 'home') {
    if (
      typeof options.maxLoadKg === 'number' &&
      Number.isFinite(options.maxLoadKg)
    ) {
      return getLoadableTotalWeightsKg(
        barWeightKg,
        options,
        Math.max(barWeightKg, roundPlateWeight(options.maxLoadKg))
      );
    }
    const profileMaxLoadKg = getProfileMaxLoadKg(barWeightKg, options);
    return getLoadableTotalWeightsKg(
      barWeightKg,
      options,
      profileMaxLoadKg !== null
        ? Math.max(barWeightKg, profileMaxLoadKg)
        : commercialCapKg
    );
  }

  return getLoadableTotalWeightsKg(barWeightKg, options, commercialCapKg);
}
