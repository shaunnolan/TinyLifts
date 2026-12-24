import {
  FeedbackSetting,
  mapFeedbackToCueMode,
} from '../settings/settings';
import { nextCueMode } from '../rest/restCueConfig';
import { usePreferencesStore } from './preferencesStore';
import { useSessionStore } from './sessionStore';
import { useSettingsStore } from './settingsStore';

/**
 * Applies the two-state feedback setting to every legacy surface at once:
 * persisted settings, the cue mode used by rest cues/notifications, and the
 * legacy audio-mute flag. Selecting either feedback option always unmutes.
 */
export function applyFeedbackPreference(feedback: FeedbackSetting): void {
  useSettingsStore.getState().setFeedback(feedback);
  usePreferencesStore.getState().setCueMode(mapFeedbackToCueMode(feedback));
  useSessionStore.getState().setFeedbackMuted(feedback === 'tactile_only');
}

/**
 * Speaker/mute toggle semantics: muted or non-sound states turn sound +
 * haptics on; a fully unmuted state mutes audio while keeping haptics.
 */
export function toggleFeedbackMuteFromUi(): void {
  const feedbackMuted = useSessionStore.getState().feedbackMuted;
  const cueMode = usePreferencesStore.getState().cueMode;
  if (feedbackMuted || cueMode !== 'sound-and-haptics') {
    applyFeedbackPreference('sound_and_haptics');
  } else {
    applyFeedbackPreference('tactile_only');
  }
}

/**
 * Three-state outer cycle: sound + haptics -> tactile only -> off -> sound.
 * Entering tactile-only syncs the persisted feedback setting; staying off
 * keeps tactile-only selected so sound can be restored from settings too.
 */
export function cycleCueModeFromUi(): void {
  const cueMode = usePreferencesStore.getState().cueMode;
  const next = nextCueMode(cueMode);
  if (next === 'sound-and-haptics') {
    applyFeedbackPreference('sound_and_haptics');
    return;
  }
  if (next === 'haptics-only') {
    applyFeedbackPreference('tactile_only');
    return;
  }
  // Silent keeps the tactile-only card selection so sound can be restored from
  // either surface later.
  useSettingsStore.getState().setFeedback('tactile_only');
  usePreferencesStore.getState().setCueMode('off');
  useSessionStore.getState().setFeedbackMuted(true);
}
