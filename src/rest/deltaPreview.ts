import { PlannedSet } from '../program/programEngine';
import {
  formatDeltaInstruction,
  formatDeltaPreviewAccessibilityLabel,
  formatDeltaPreviewTitle,
} from '../copy/format';
import { PlateLoadPlan, solvePlateLoading } from '../solver/plateSolver';

export { formatPlannedSetRoleLabel } from '../copy/format';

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
  platePairLimits?: Readonly<Record<number, number>>;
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
  /** Solver plan from the current stack to the upcoming target stack. */
  targetPlan: PlateLoadPlan;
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
    platePairLimits,
  } = input;

  const setNumber = input.setNumber ?? upcomingSet.ordinal;
  const title = formatDeltaPreviewTitle(upcomingSet.liftName, upcomingSet);

  const currentPlan = solvePlateLoading({
    targetWeightKg: currentWeightKg,
    barWeightKg,
    availablePlatesKg,
    platePairLimits,
    currentPlatesPerSideKg,
    mode: 'workset',
  });

  const targetPlan = solvePlateLoading({
    targetWeightKg: nextWeightKg,
    barWeightKg,
    availablePlatesKg,
    platePairLimits,
    currentPlatesPerSideKg:
      currentPlatesPerSideKg ?? currentPlan.targetPlatesPerSideKg,
    mode: upcomingSet.role === 'warmup' ? 'warmup' : 'workset',
  });

  const addPerSideKg = targetPlan.addPerSideKg;
  const removePerSideKg = targetPlan.removePerSideKg;

  let change: DeltaPreviewChange = 'keep';
  let instruction = formatDeltaInstruction({ change: 'keep', setNumber });

  if (addPerSideKg > 0 && removePerSideKg === 0) {
    change = 'increase';
    instruction = formatDeltaInstruction({
      change: 'increase',
      addPerSideKg,
    });
  } else if (removePerSideKg > 0 && addPerSideKg === 0) {
    change = 'decrease';
    instruction = formatDeltaInstruction({
      change: 'decrease',
      removePerSideKg,
    });
  } else if (addPerSideKg > 0 || removePerSideKg > 0) {
    change = 'swap';
    instruction = formatDeltaInstruction({
      change: 'swap',
      removePerSideKg,
      addPerSideKg,
    });
  }

  const roundedNote = targetPlan.note;
  const accessibilityLabel = formatDeltaPreviewAccessibilityLabel(
    instruction,
    roundedNote
  );

  return {
    change,
    title,
    instruction,
    targetWeightKg: targetPlan.achievedWeightKg,
    addPerSideKg,
    removePerSideKg,
    roundedNote,
    accessibilityLabel,
    targetPlan,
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
  const instruction = formatDeltaInstruction({
    change: 'increase',
    addPerSideKg: perSideDelta,
  });
  return {
    ...preview,
    change: 'increase',
    instruction,
    addPerSideKg: perSideDelta,
    accessibilityLabel: formatDeltaPreviewAccessibilityLabel(
      instruction,
      preview.roundedNote
    ),
  };
}
