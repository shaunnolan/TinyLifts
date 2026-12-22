import type { LiftId, SetRole } from './programEngine';
import { DEFAULT_BAR_WEIGHT_KG } from '../solver/plateSolver';
import { generateWarmupRamp } from './warmup';

/**
 * Default working weights (total bar weight) for each lift. The Empty Bar
 * Contract still starts every session at the 20 kg bar; these values only
 * describe the first working set once warm-ups are done.
 */
export const DEFAULT_WORKING_WEIGHTS_KG: Record<LiftId, number> = {
  squat: 70,
  'bench-press': 20,
  'barbell-row': 20,
  'overhead-press': 20,
  deadlift: 60,
  'power-clean': 40,
};

export type WorkingWeightsKg = Partial<Record<LiftId, number>>;

export function getWorkingWeightKg(
  liftId: LiftId,
  overrides?: WorkingWeightsKg
): number {
  const override = overrides?.[liftId];
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return override;
  }
  return DEFAULT_WORKING_WEIGHTS_KG[liftId];
}

export function getSetTargetWeightKg(
  set: { liftId: LiftId; role: SetRole; ordinal?: number },
  overrides?: WorkingWeightsKg,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): number {
  if (set.role !== 'warmup') {
    return getWorkingWeightKg(set.liftId, overrides);
  }

  const workingWeightKg = getWorkingWeightKg(set.liftId, overrides);
  const ramp = generateWarmupRamp(workingWeightKg, { barWeightKg });
  const ordinal = Math.max(1, set.ordinal ?? 1);
  return ramp[ordinal - 1]?.weightKg ?? barWeightKg;
}
