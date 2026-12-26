import { fmtKg } from './weight';
import { formatWorkoutLabel } from './format';

export const ADJUST_TRIGGER_COPY = {
  label: 'Adjust',
  accessibilityLabel: 'Adjust working weight',
} as const;

export const WEIGHT_ADJUST_COPY = {
  multiTitle: 'Pick your weights',
  multiSubtitle: 'Steps match your available plates.',
  singleSubtitle: 'Adjust working weight',
  saveWeights: 'Save weights',
  applyWeight: 'Apply weight',
  cancel: 'Cancel',
  reset: 'Reset',
  emptyBar: 'Empty bar',
  note: 'Updates this set and remaining sets today.',
  closeGlyph: '×',
  closeAccessibilityLabel: 'Close weight adjustment',
  decrementGlyph: '−',
  incrementGlyph: '+',
  wasPrefix: 'Was',
  dirtySeparator: ' · ',
  sleevePreviewInstruction: 'Preview',
  eachSidePrefix: 'Each side:',
} as const;

export function formatWorkoutEyebrow(workoutId: string): string {
  return formatWorkoutLabel(workoutId);
}

export function formatWeightValueKg(weightKg: number): string {
  return `${fmtKg(weightKg)} kg`;
}

export function formatWasWeightLabel(baselineKg: number): string {
  return `${WEIGHT_ADJUST_COPY.wasPrefix} ${formatWeightValueKg(baselineKg)}`;
}

export function formatEachSideCaption(
  platesPerSide: readonly number[]
): string {
  if (platesPerSide.length === 0) {
    return WEIGHT_ADJUST_COPY.emptyBar;
  }
  return `${WEIGHT_ADJUST_COPY.eachSidePrefix} ${platesPerSide
    .map(fmtKg)
    .join(' + ')} kg`;
}

export function formatResetAccessibilityLabel(baselineKg: number): string {
  return `Reset to ${formatWeightValueKg(baselineKg)}`;
}

export function formatDecreaseWeightAccessibilityLabel(
  liftName?: string
): string {
  return liftName ? `Decrease ${liftName} weight` : 'Decrease weight';
}

export function formatIncreaseWeightAccessibilityLabel(
  liftName?: string
): string {
  return liftName ? `Increase ${liftName} weight` : 'Increase weight';
}

export const WEIGHT_ADJUST_POLICY = {
  /** The retired helper line must never reappear in the sheet or active card. */
  removedHelperLinePattern: /Keep the .* on the bar/i,
  /** The sheet preview shows the target stack as settled; no loading arrow. */
  removedLoadingArrowGlyph: '←',
  /** Settling the preview never renders an emerald new-plate span bracket. */
  previewShowsDeltaBracket: false,
} as const;
