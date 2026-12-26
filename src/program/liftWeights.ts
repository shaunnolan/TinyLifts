import type { LiftId, ProgramId, SetRole } from './programEngine';
import {
  DEFAULT_BAR_WEIGHT_KG,
  roundPlateWeight,
} from '../solver/plateSolver';
import { getStrongLiftsStartingWeightKg } from './strongLiftsBaseline';
import { generateWarmupRamp } from './warmup';

/**
 * Legacy/Starting Strength working weight defaults (total bar weight). The
 * StrongLifts 5x5 day-one defaults are bar-relative and computed from the
 * configured empty bar weight via `getDefaultWorkingWeightKg`.
 */
export const DEFAULT_WORKING_WEIGHTS_KG: Record<LiftId, number> = {
  squat: 70,
  'bench-press': 20,
  'barbell-row': 20,
  'overhead-press': 20,
  deadlift: 60,
  'power-clean': 40,
};

/** Starting Strength keeps its existing fixed default working weights. */
export const STARTING_STRENGTH_DEFAULT_WORKING_WEIGHTS_KG: Record<
  LiftId,
  number
> = { ...DEFAULT_WORKING_WEIGHTS_KG };

export type WorkingWeightsKg = Partial<Record<LiftId, number>>;

export interface WorkingWeightOptions {
  programId?: ProgramId;
  /** Configured empty bar weight used for StrongLifts bar-relative seeds. */
  barWeightKg?: number;
}

function normalizeBarWeightKg(barWeightKg: number | undefined): number {
  if (
    typeof barWeightKg === 'number' &&
    Number.isFinite(barWeightKg) &&
    barWeightKg > 0
  ) {
    return roundPlateWeight(barWeightKg);
  }
  return DEFAULT_BAR_WEIGHT_KG;
}

export function getDefaultWorkingWeightKg(
  liftId: LiftId,
  options: WorkingWeightOptions = {}
): number {
  const programId = options.programId ?? 'stronglifts-5x5';
  if (programId === 'starting-strength') {
    return STARTING_STRENGTH_DEFAULT_WORKING_WEIGHTS_KG[liftId];
  }
  const strongLiftsSeed = getStrongLiftsStartingWeightKg(
    liftId,
    normalizeBarWeightKg(options.barWeightKg)
  );
  if (strongLiftsSeed !== null) {
    return strongLiftsSeed;
  }
  return DEFAULT_WORKING_WEIGHTS_KG[liftId];
}

export function getWorkingWeightKg(
  liftId: LiftId,
  overrides?: WorkingWeightsKg,
  options?: WorkingWeightOptions
): number {
  const override = overrides?.[liftId];
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return override;
  }
  return getDefaultWorkingWeightKg(liftId, options);
}

export function getSetTargetWeightKg(
  set: { liftId: LiftId; role: SetRole; ordinal?: number },
  overrides?: WorkingWeightsKg,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG,
  options?: {
    availablePlatesKg?: readonly number[];
    platePairLimits?: Readonly<Record<number, number>>;
    programId?: ProgramId;
  }
): number {
  const effectiveBarWeightKg =
    Number.isFinite(barWeightKg) && barWeightKg > 0
      ? barWeightKg
      : DEFAULT_BAR_WEIGHT_KG;
  const workingWeightKg = getWorkingWeightKg(set.liftId, overrides, {
    programId: options?.programId,
    barWeightKg: effectiveBarWeightKg,
  });

  if (set.role !== 'warmup') {
    return roundPlateWeight(
      Math.max(workingWeightKg, effectiveBarWeightKg)
    );
  }

  const ramp = generateWarmupRamp(workingWeightKg, {
    barWeightKg: effectiveBarWeightKg,
    availablePlatesKg: options?.availablePlatesKg,
    platePairLimits: options?.platePairLimits,
  });
  const ordinal = Math.max(1, set.ordinal ?? 1);
  return ramp[ordinal - 1]?.weightKg ?? effectiveBarWeightKg;
}
