import { formatRepsWeight, formatSetSlotLabel } from './format';

export const REST_SNACKS = [
  'Mobility snack: 3 deep bodyweight hip hinges',
  'Bar check: Are collars locked?',
  'Focus: Where are your eyes looking on rep 1?',
] as const;

export const REST_SNACK_COPY_POLICY = {
  retiredVariants: [
    'Active rest: 3 deep hip hinges',
    'Bar check: Are collars tight?',
    'Focus check: Where will your gaze rest on rep 1?',
  ],
} as const;

export const SINGLE_CUE_HEADLINE = 'Time to step up';
export const SINGLE_CUE_BODY =
  "Get positioned and lift whenever you're ready — don't wait on the timer.";
export const SINGLE_CUE_SUBTEXT =
  'Put down phone, set grip, find footing, and lift when braced.';
export const SINGLE_CUE_ACCESSIBILITY_LABEL = `${SINGLE_CUE_HEADLINE}. ${SINGLE_CUE_BODY}`;

export const REST_REASSURANCE_COPY = 'Rest and reset. No rush.';
export const REST_EXTEND_LABEL = '+30s';
export const REST_SKIP_LABEL = 'Skip rest';
export const DELTA_PREVIEW_CAPTION = 'Delta preview';

export const BREATHER_COPY =
  'Load up now, then catch your breath.';
export const BREATHER_CTA_LABEL = 'Loaded — start Work set 1';
export const EXERCISE_TRANSITION_COPY =
  'Switch stations or reset the bar, then take a breather.';
/** Legacy breather button label kept for backward compatibility. */
export const BREATHER_SKIP_LABEL = 'Skip to set';

export interface ExerciseTransitionTargetLineInput {
  role: 'warmup' | 'work';
  ordinal: number;
  reps: number;
  weightKg: number;
}

/**
 * Upcoming first-set line for the exercise transition rest card:
 * `Warm-up 1 • 5 reps × 30 kg` or `Work set 1 • 5 reps × 20 kg` when the next
 * lift generated 0 warm-up sets.
 */
export function formatExerciseTransitionTargetLine(
  input: ExerciseTransitionTargetLineInput
): string {
  const setLabel = formatSetSlotLabel(input.role, input.ordinal);
  return `${setLabel} • ${formatRepsWeight(input.reps, input.weightKg)}`;
}

export function formatExerciseTransitionCtaLabel(liftName: string): string {
  return `Ready — start ${liftName}`;
}

export function formatExerciseTransitionTimerAccessibilityLabel(
  formattedTime: string
): string {
  return `Rest timer, ${formattedTime} remaining`;
}

export type CueMode = 'sound-and-haptics' | 'haptics-only' | 'off';

export interface CueModeMeta {
  icon: '🔈' | '🔇';
  label: string;
  accessibilityLabel: string;
}

export const CUE_MODE_META: Record<CueMode, CueModeMeta> = {
  'sound-and-haptics': {
    icon: '🔈',
    label: 'Sound + haptics',
    accessibilityLabel:
      'Sound and haptics on. Tap to switch to haptics only.',
  },
  'haptics-only': {
    icon: '🔇',
    label: 'Haptics only',
    accessibilityLabel:
      'Haptics only, sound off. Tap to turn sound and haptics off.',
  },
  off: {
    icon: '🔇',
    label: 'Silent',
    accessibilityLabel:
      'Sound and haptics off. Tap to turn sound and haptics on.',
  },
};
