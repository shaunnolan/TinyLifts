export const REST_SNACKS = [
  'Mobility snack: 3 deep bodyweight hip hinges',
  'Bar check: Are collars locked?',
  'Focus: Where are your eyes looking on rep 1?',
] as const;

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
/** Legacy breather button label kept for backward compatibility. */
export const BREATHER_SKIP_LABEL = 'Skip to set';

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
