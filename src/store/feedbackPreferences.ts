import {
  FeedbackSetting,
  mapFeedbackToCueMode,
} from '../settings/settings';
import { usePreferencesStore } from './preferencesStore';
import { useSessionStore } from './sessionStore';
import { useSettingsStore } from './settingsStore';

/**
 * Applies the two-state Settings Feedback choice to every legacy surface:
 * persisted settings, the cue mode used by rest cues/notifications, and the
 * legacy audio-mute flag. Selecting either feedback option always unmutes.
 */
export function applyFeedbackPreference(feedback: FeedbackSetting): void {
  useSettingsStore.getState().setFeedback(feedback);
  usePreferencesStore.getState().setCueMode(mapFeedbackToCueMode(feedback));
  useSessionStore.getState().setFeedbackMuted(feedback === 'tactile_only');
}
