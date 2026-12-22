import { PlannedSet } from '../program/programEngine';
import {
  formatWeightKg,
  solvePlateLoading,
} from '../solver/plateSolver';

export type DeltaPreviewChange = 'keep' | 'increase' | 'decrease' | 'swap';

export interface DeltaPreviewInput {
  upcomingSet: Pick<
    PlannedSet,
    'liftName' | 'role' | 'ordinal' | 'reps' | 'totalInRole'
  >;
  /** 1-based position of the upcoming set in the whole session, e.g. 2. */
  setNumber?: number;
  /** Weight currently loaded on the bar. */
  currentWeightKg: number;
  /** Weight planned for the upcoming set. Defaults to currentWeightKg. */
  nextWeightKg?: number;
  barWeightKg?: number;
  currentPlatesPerSideKg?: readonly number[];
  availablePlatesKg?: readonly number[];
}

export interface DeltaPreview {
  change: DeltaPreviewChange;
  title: string;
  instruction: string;
  targetWeightKg: number;
  addPerSideKg: number;
  removePerSideKg: number;
  roundedNote: string | null;
  accessibilityLabel: string;
}

export function formatPlannedSetRoleLabel(
  set: Pick<PlannedSet, 'role' | 'ordinal' | 'totalInRole'>
): string {
  return set.role === 'warmup'
    ? `Warm-up • Set ${set.ordinal} of ${set.totalInRole}`
    : `Work set ${set.ordinal} of ${set.totalInRole}`;
}

/**
 * Describe the plate change for the next set using the existing LIFO plate
 * solver. When the next set keeps the same weight, no plate math is needed.
 */
export function buildDeltaPreview(input: DeltaPreviewInput): DeltaPreview {
  const {
    upcomingSet,
    currentWeightKg,
    nextWeightKg = currentWeightKg,
    barWeightKg,
    currentPlatesPerSideKg,
    availablePlatesKg,
  } = input;

  const setNumber = input.setNumber ?? upcomingSet.ordinal;
  const title = `Up next: ${upcomingSet.liftName} • ${formatPlannedSetRoleLabel(
    upcomingSet
  )}`;

  const currentPlan = solvePlateLoading({
    targetWeightKg: currentWeightKg,
    barWeightKg,
    availablePlatesKg,
    currentPlatesPerSideKg,
    mode: 'workset',
  });

  const targetPlan = solvePlateLoading({
    targetWeightKg: nextWeightKg,
    barWeightKg,
    availablePlatesKg,
    currentPlatesPerSideKg:
      currentPlatesPerSideKg ?? currentPlan.targetPlatesPerSideKg,
    mode: upcomingSet.role === 'warmup' ? 'warmup' : 'workset',
  });

  const addPerSideKg = targetPlan.addPerSideKg;
  const removePerSideKg = targetPlan.removePerSideKg;

  let change: DeltaPreviewChange = 'keep';
  let instruction = `Keep current weight on bar for Set ${setNumber}`;

  if (addPerSideKg > 0 && removePerSideKg === 0) {
    change = 'increase';
    instruction = `Next change: + ${formatWeightKg(
      addPerSideKg
    )} kg per side`;
  } else if (removePerSideKg > 0 && addPerSideKg === 0) {
    change = 'decrease';
    instruction = `Next change: - ${formatWeightKg(
      removePerSideKg
    )} kg per side`;
  } else if (addPerSideKg > 0 || removePerSideKg > 0) {
    change = 'swap';
    instruction = `Next change: - ${formatWeightKg(
      removePerSideKg
    )} kg, + ${formatWeightKg(addPerSideKg)} kg per side`;
  }

  const roundedNote = targetPlan.note;
  const accessibilityLabel = roundedNote
    ? `${instruction}. ${roundedNote}`
    : instruction;

  return {
    change,
    title,
    instruction,
    targetWeightKg: targetPlan.achievedWeightKg,
    addPerSideKg,
    removePerSideKg,
    roundedNote,
    accessibilityLabel,
  };
}

/**
 * Pre-work breather preview: always describe the change from the final
 * warm-up to Work set 1. Warm-ups are lighter than work sets, so a "keep"
 * fallback is never shown here.
 */
export function buildBreatherDeltaPreview(
  input: Omit<DeltaPreviewInput, 'upcomingSet'> & {
    upcomingSet: DeltaPreviewInput['upcomingSet'];
  }
): DeltaPreview {
  const preview = buildDeltaPreview(input);
  if (preview.change !== 'keep') {
    return preview;
  }

  const nextWeightKg = input.nextWeightKg ?? input.currentWeightKg;
  const perSideDelta = Math.max(
    0,
    (nextWeightKg - input.currentWeightKg) / 2
  );
  const instruction = `Next change: + ${formatWeightKg(
    perSideDelta
  )} kg per side`;
  return {
    ...preview,
    change: 'increase',
    instruction,
    addPerSideKg: perSideDelta,
    accessibilityLabel: preview.roundedNote
      ? `${instruction}. ${preview.roundedNote}`
      : instruction,
  };
}
