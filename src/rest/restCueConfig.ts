import type { CueMode } from '../copy/restCopy';

export { CUE_MODE_META } from '../copy/restCopy';
export type { CueMode, CueModeMeta } from '../copy/restCopy';

export const CUE_MODE_ORDER: readonly CueMode[] = [
  'sound-and-haptics',
  'haptics-only',
  'off',
];

export const SINGLE_CUE_HAPTIC_ON_MS = 70;
export const SINGLE_CUE_HAPTIC_OFF_MS = 50;
export const SINGLE_CUE_HAPTIC_PATTERN_MS = [0, 70, 50, 70] as const;
export const SINGLE_CUE_HAPTIC_PULSE_COUNT = 2;
export const SINGLE_CUE_HAPTIC_SECOND_PULSE_DELAY_MS =
  SINGLE_CUE_HAPTIC_ON_MS + SINGLE_CUE_HAPTIC_OFF_MS;

export const SINGLE_CUE_CHIME_START_HZ = 440;
export const SINGLE_CUE_CHIME_END_HZ = 554;
export const SINGLE_CUE_CHIME_DURATION_MS = 150;
export const SINGLE_CUE_CHIME_TONES = [
  { frequencyHz: SINGLE_CUE_CHIME_START_HZ, durationMs: 75 },
  { frequencyHz: SINGLE_CUE_CHIME_END_HZ, durationMs: 75 },
] as const;

export function isHapticsEnabled(mode: CueMode): boolean {
  return mode !== 'off';
}

export function isSoundEnabled(mode: CueMode): boolean {
  return mode === 'sound-and-haptics';
}

/** Sound + haptics -> tactile-only -> silent -> back to sound + haptics. */
export function nextCueMode(mode: CueMode): CueMode {
  const index = CUE_MODE_ORDER.indexOf(mode);
  return CUE_MODE_ORDER[(index + 1) % CUE_MODE_ORDER.length];
}

export interface EffectiveCueModeInput {
  cueMode: CueMode;
  feedbackMuted: boolean;
}

/**
 * Resolves the legacy audio-mute flag together with the active cue mode.
 * Explicit silent and tactile-only modes keep their meaning even when the
 * legacy mute flag is set.
 */
export function resolveEffectiveCueMode({
  cueMode,
  feedbackMuted,
}: EffectiveCueModeInput): CueMode {
  if (cueMode === 'off') {
    return 'off';
  }
  if (cueMode === 'haptics-only') {
    return 'haptics-only';
  }
  return feedbackMuted ? 'off' : 'sound-and-haptics';
}
