import {
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  getFirstSetPreview,
  getCurrentPlannedSet,
  nextWorkoutId,
  PlanEquipmentOptions,
  ProgramId,
  WorkoutId,
} from '../program/programEngine';
import {
  getSetTargetWeightKg,
  getWorkingWeightKg,
  WorkingWeightsKg,
} from '../program/liftWeights';
import {
  DEFAULT_WIDGET_NEXT_LABEL,
  WIDGET_BRAND,
  WIDGET_START_LABEL,
  formatWidgetNextActionEmptyBar,
  formatWidgetNextActionWeighted,
} from '../copy/launchCopy';
import { sentenceCaseLiftName } from '../copy/format';
import {
  DEFAULT_BAR_WEIGHT_KG,
  roundPlateWeight,
} from '../solver/plateSolver';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
  EquipmentConfig,
} from '../settings/settings';
import { WIDGET_START_URL } from './widgetDeepLink';

export {
  DEFAULT_WIDGET_NEXT_LABEL,
  WIDGET_BRAND,
  WIDGET_START_LABEL,
} from '../copy/launchCopy';
export { sentenceCaseLiftName } from '../copy/format';

export type WidgetPhase =
  | 'launch'
  | 'active'
  | 'breather'
  | 'rest'
  | 'stationShift'
  | 'batteryChoice'
  | 'banked';

export interface WidgetSnapshotSource {
  phase: WidgetPhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  liftWeights: WorkingWeightsKg;
  completedSets: readonly CompletedSetRecord[];
  sessionExtended?: boolean;
  equipmentConfig?: EquipmentConfig;
}

export interface WidgetSnapshot {
  brand: string;
  nextLabel: string;
  startLabel: string;
  deepLink: string;
}

/**
 * Widget copy always names the immediate next physical action:
 * - Next: Squat — Empty Bar (5 reps × 20 kg) (when Set 1 is the empty bar)
 * - Next: Squat — 30 kg (5 reps) (first loaded warm-up or work set)
 * - Next: Squat — 70 kg (5 reps)
 */
export function formatWidgetNextAction(
  liftName: string,
  reps: number,
  weightKg: number,
  isEmptyBar: boolean = weightKg <= DEFAULT_BAR_WEIGHT_KG
): string {
  return isEmptyBar
    ? formatWidgetNextActionEmptyBar(liftName, reps, weightKg)
    : formatWidgetNextActionWeighted(liftName, reps, weightKg);
}

function buildDefaultNextLabel(
  plan: ReturnType<typeof generateSessionPlan>,
  equipmentConfig: EquipmentConfig,
  barWeightKg: number,
  liftWeights: WorkingWeightsKg
): string {
  const firstExercise = plan.exercises[0];
  if (!firstExercise) {
    return formatWidgetNextAction('Squat', 5, barWeightKg, true);
  }
  const liftId = firstExercise.liftId;
  const planWorkWeightKg = Math.max(
    getWorkingWeightKg(liftId, liftWeights, {
      programId: plan.programId,
      barWeightKg,
    }),
    barWeightKg
  );
  const firstSet = getFirstSetPreview({
    liftId,
    liftName: sentenceCaseLiftName(liftId),
    workWeightKg: planWorkWeightKg,
    workReps: firstExercise.reps,
    barWeightKg,
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
  });
  return formatWidgetNextAction(
    sentenceCaseLiftName(liftId),
    firstSet.reps,
    firstSet.weightKg,
    firstSet.weightKg <= barWeightKg + 1e-9
  );
}

export function buildWidgetSnapshot(
  source: WidgetSnapshotSource
): WidgetSnapshot {
  const equipmentConfig =
    source.equipmentConfig ??
    deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment);
  const barWeightKg =
    Number.isFinite(equipmentConfig.barWeightKg) &&
    equipmentConfig.barWeightKg > 0
      ? roundPlateWeight(equipmentConfig.barWeightKg)
      : DEFAULT_BAR_WEIGHT_KG;
  const planOptions: PlanEquipmentOptions = {
    barWeightKg,
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
    maxLoadKg: equipmentConfig.maxLoadKg,
  };
  const setOptions = {
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
  };
  let nextLabel: string;

  if (
    source.phase === 'active' ||
    source.phase === 'breather' ||
    source.phase === 'rest' ||
    source.phase === 'stationShift' ||
    source.phase === 'batteryChoice'
  ) {
    const plan = generateSessionPlan(
      source.programId,
      source.workoutId,
      source.sessionExtended ? 'full' : source.battery,
      planOptions,
      source.liftWeights
    );
    const currentSet = getCurrentPlannedSet(
      plan,
      [...source.completedSets],
      source.liftWeights
    );
    if (currentSet) {
      const weightKg = getSetTargetWeightKg(
        currentSet,
        source.liftWeights,
        barWeightKg,
        setOptions
      );
      nextLabel = formatWidgetNextAction(
        sentenceCaseLiftName(currentSet.liftId),
        currentSet.reps,
        weightKg,
        weightKg <= barWeightKg + 1e-9
      );
    } else {
      const nextPlan = generateSessionPlan(
        source.programId,
        nextWorkoutId(source.workoutId),
        'full',
        planOptions,
        source.liftWeights
      );
      nextLabel = buildDefaultNextLabel(
        nextPlan,
        equipmentConfig,
        barWeightKg,
        source.liftWeights
      );
    }
  } else {
    // Banking advances the stored workoutId once, so a banked session is
    // already pointing at the next scheduled workout.
    const battery = source.phase === 'banked' ? 'full' : source.battery;
    const plan = generateSessionPlan(
      source.programId,
      source.workoutId,
      battery,
      planOptions,
      source.liftWeights
    );
    nextLabel = buildDefaultNextLabel(
      plan,
      equipmentConfig,
      barWeightKg,
      source.liftWeights
    );
  }

  return {
    brand: WIDGET_BRAND,
    nextLabel,
    startLabel: WIDGET_START_LABEL,
    deepLink: WIDGET_START_URL,
  };
}

export function buildDefaultWidgetSnapshot(): WidgetSnapshot {
  return {
    brand: WIDGET_BRAND,
    nextLabel: DEFAULT_WIDGET_NEXT_LABEL,
    startLabel: WIDGET_START_LABEL,
    deepLink: WIDGET_START_URL,
  };
}
