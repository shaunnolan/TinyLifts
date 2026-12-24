import {
  DEFAULT_BAR_WEIGHT_KG,
  findNearestLoadableWeightKg,
  resolvePlateInventory,
  roundPlateWeight,
} from '../solver/plateSolver';

export const WARMUP_EMPTY_BAR_REPS = 5;
export const WARMUP_LOADABLE_INCREMENT_KG = 2.5;
export const WARMUP_RAMP_PERCENTAGES = [0.4, 0.55, 0.7, 0.85] as const;
export const WARMUP_RAMP_REPS = [5, 5, 3, 2] as const;
export const WARMUP_ADDED_WEIGHT_INCREMENT_KG = 5;
export const EMPTY_BAR_PRIMER_MIN_GAP_KG = 10;

const EPSILON = 1e-9;
/** Warm-ups avoid 1.25 kg / 0.5 kg change plates when larger plates work. */
const FRACTIONAL_PLATE_THRESHOLD_KG = WARMUP_LOADABLE_INCREMENT_KG;

export interface WarmupRampSet {
  weightKg: number;
  reps: number;
}

export interface WarmupOptions {
  barWeightKg?: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
}

export interface EmptyBarPrimerCueInput {
  liftId?: string | null;
  liftName?: string | null;
  barWeightKg: number;
  warmups: readonly WarmupRampSet[];
}

interface PlateInventoryOptions {
  availablePlatesKg: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
}

function normalizeBarWeightKg(options: WarmupOptions): number {
  if (
    Number.isFinite(options.barWeightKg) &&
    (options.barWeightKg as number) > 0
  ) {
    return roundPlateWeight(options.barWeightKg as number);
  }
  return DEFAULT_BAR_WEIGHT_KG;
}

/**
 * Round the added plate weight to 5 kg steps (2.5 kg per side) using standard
 * half-up rounding. Adding a tiny epsilon avoids floating-point drift for
 * decimal bar and working weights.
 */
function roundAddedWeightKg(addedKg: number): number {
  if (!Number.isFinite(addedKg) || addedKg <= 0) {
    return 0;
  }
  const steps = Math.round(
    (addedKg + EPSILON) / WARMUP_ADDED_WEIGHT_INCREMENT_KG
  );
  return roundPlateWeight(steps * WARMUP_ADDED_WEIGHT_INCREMENT_KG);
}

function buildScaledTemplate(
  workingWeightKg: number,
  barWeightKg: number
): WarmupRampSet[] {
  const ramp: WarmupRampSet[] = [];
  for (let index = 0; index < WARMUP_RAMP_PERCENTAGES.length; index += 1) {
    const percentage = WARMUP_RAMP_PERCENTAGES[index];
    const rawTargetKg = workingWeightKg * percentage;
    const addedKg = Math.max(0, rawTargetKg - barWeightKg);
    const targetKg = roundPlateWeight(
      barWeightKg + roundAddedWeightKg(addedKg)
    );
    if (targetKg >= workingWeightKg - EPSILON) {
      continue;
    }
    if (
      ramp.some(
        (step) => Math.abs(step.weightKg - targetKg) < EPSILON
      )
    ) {
      continue;
    }
    ramp.push({ weightKg: targetKg, reps: WARMUP_RAMP_REPS[index] });
  }
  return ramp;
}

function selectPlateInventory(
  options: WarmupOptions,
  includeFractionalPlates: boolean
): PlateInventoryOptions {
  const inventory = resolvePlateInventory(
    options.availablePlatesKg,
    options.platePairLimits
  );
  return {
    availablePlatesKg: includeFractionalPlates
      ? inventory.availablePlatesKg
      : inventory.availablePlatesKg.filter(
          (plateKg) =>
            plateKg >= FRACTIONAL_PLATE_THRESHOLD_KG - EPSILON
        ),
    platePairLimits: inventory.platePairLimits,
  };
}

function nearestLoadableWeightBelow(
  targetWeightKg: number,
  workingWeightKg: number,
  barWeightKg: number,
  inventory: PlateInventoryOptions
): number {
  return findNearestLoadableWeightKg({
    targetWeightKg,
    barWeightKg,
    availablePlatesKg: inventory.availablePlatesKg,
    platePairLimits: inventory.platePairLimits,
    belowWeightKg: workingWeightKg,
  });
}

function snapRampToInventory(
  template: readonly WarmupRampSet[],
  workingWeightKg: number,
  barWeightKg: number,
  options: WarmupOptions
): WarmupRampSet[] {
  const nonFractionalInventory = selectPlateInventory(options, false);
  const fractionalInventory = selectPlateInventory(options, true);
  const hasFractionalPlates =
    fractionalInventory.availablePlatesKg.length >
    nonFractionalInventory.availablePlatesKg.length;

  const snapped: WarmupRampSet[] = [];
  const seenWeights = new Set<number>();
  for (const step of template) {
    let snappedWeightKg = nearestLoadableWeightBelow(
      step.weightKg,
      workingWeightKg,
      barWeightKg,
      nonFractionalInventory
    );
    // If no non-fractional plate can produce a non-bar warm-up load, allow
    // micro-plates (1.25 / 0.5 kg) as a fallback.
    if (
      step.weightKg > barWeightKg + EPSILON &&
      snappedWeightKg <= barWeightKg + EPSILON &&
      hasFractionalPlates
    ) {
      snappedWeightKg = nearestLoadableWeightBelow(
        step.weightKg,
        workingWeightKg,
        barWeightKg,
        fractionalInventory
      );
    }
    if (
      snappedWeightKg < barWeightKg - EPSILON ||
      snappedWeightKg >= workingWeightKg - EPSILON
    ) {
      snappedWeightKg = barWeightKg;
    }
    const roundedWeightKg = roundPlateWeight(snappedWeightKg);
    if (seenWeights.has(roundedWeightKg)) {
      continue;
    }
    seenWeights.add(roundedWeightKg);
    snapped.push({ weightKg: roundedWeightKg, reps: step.reps });
  }
  return snapped;
}

/**
 * Build a deterministic casual-first warm-up ramp scaled down from the
 * working weight. The four-step template lands on plate-friendly 5 kg added
 * increments, snaps to the active Plate Profile, and deduplicates collapsed
 * steps while keeping the earlier, higher-rep entry. Battery level is
 * intentionally not an input: energy triage only scales work-set volume,
 * never warm-up volume.
 */
export function generateWarmupRamp(
  workingWeightKg: number,
  options: WarmupOptions = {}
): WarmupRampSet[] {
  const barWeightKg = normalizeBarWeightKg(options);
  const workingWeight =
    Number.isFinite(workingWeightKg) && workingWeightKg > barWeightKg
      ? roundPlateWeight(workingWeightKg)
      : barWeightKg;

  if (workingWeight <= barWeightKg + EPSILON) {
    return [];
  }

  const template = buildScaledTemplate(workingWeight, barWeightKg);
  if (template.length === 0) {
    return [];
  }
  const snapped = snapRampToInventory(
    template,
    workingWeight,
    barWeightKg,
    options
  );
  if (
    snapped.length > 0 &&
    snapped.every((step) => step.weightKg <= barWeightKg + EPSILON)
  ) {
    const exactWorkWeight = findNearestLoadableWeightKg({
      targetWeightKg: workingWeight,
      barWeightKg,
      availablePlatesKg: options.availablePlatesKg,
      platePairLimits: options.platePairLimits,
    });
    if (Math.abs(exactWorkWeight - workingWeight) <= EPSILON) {
      return [];
    }
  }
  return snapped;
}

export function generateWarmupSets(
  workingWeightKg: number,
  options: WarmupOptions = {}
): WarmupRampSet[] {
  return generateWarmupRamp(workingWeightKg, options);
}

export const buildWarmupRamp = generateWarmupRamp;

function normalizeLiftKey(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function isDeadliftLift(lift: {
  liftId?: string | null;
  liftName?: string | null;
}): boolean {
  return (
    normalizeLiftKey(lift.liftId) === 'deadlift' ||
    normalizeLiftKey(lift.liftName) === 'deadlift'
  );
}

/**
 * Show the uncounted empty-bar primer cue only when a warm-up ramp exists,
 * its first set is at least 10 kg above the bar, and the lift is not a
 * deadlift (pulling a light empty bar from the floor is not helpful prep).
 */
export function shouldShowEmptyBarPrimerCue(
  input: EmptyBarPrimerCueInput
): boolean {
  if (input.warmups.length === 0) {
    return false;
  }
  const barWeightKg = Number.isFinite(input.barWeightKg)
    ? input.barWeightKg
    : DEFAULT_BAR_WEIGHT_KG;
  if (
    input.warmups[0].weightKg <
    barWeightKg + EMPTY_BAR_PRIMER_MIN_GAP_KG - EPSILON
  ) {
    return false;
  }
  return !isDeadliftLift(input);
}
