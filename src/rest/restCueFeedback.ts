import { Vibration } from 'react-native';
import {
  AudioPlayer,
  createAudioPlayer,
  setAudioModeAsync,
} from 'expo-audio';
import {
  CueMode,
  isHapticsEnabled,
  isSoundEnabled,
  SINGLE_CUE_HAPTIC_PATTERN_MS,
} from './restCueConfig';

let cuePlayer: AudioPlayer | null = null;
let audioModeConfigured = false;

/**
 * Double-vibration pulse at T-minus 30s: 70ms on, 50ms off, 70ms on.
 * Uses the platform vibration pattern so the timing is exact.
 */
export function playSingleCueHaptics(mode: CueMode): void {
  if (!isHapticsEnabled(mode)) {
    return;
  }
  try {
    Vibration.vibrate([...SINGLE_CUE_HAPTIC_PATTERN_MS]);
  } catch {
    // Some devices/simulators have no vibrator; the cue is best-effort.
  }
}

/**
 * Subtle 440Hz -> 554Hz, 150ms dual-tone chime. Mixed with other audio and
 * not played in silent mode so it never stops music or headphone playback.
 */
export async function playSingleCueChime(mode: CueMode): Promise<void> {
  if (!isSoundEnabled(mode)) {
    return;
  }
  try {
    if (!audioModeConfigured) {
      await setAudioModeAsync({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      });
      audioModeConfigured = true;
    }

    if (!cuePlayer) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const cueAsset = require('../../assets/sounds/rest-single-cue.wav');
      cuePlayer = createAudioPlayer(cueAsset);
      cuePlayer.volume = 0.5;
    } else {
      await cuePlayer.seekTo(0);
    }
    cuePlayer.play();
  } catch {
    // Audio is optional; the tactile/silent cue still works without it.
  }
}

export async function triggerSingleCue(mode: CueMode): Promise<void> {
  if (mode === 'off') {
    return;
  }
  await Promise.allSettled([
    Promise.resolve(playSingleCueHaptics(mode)),
    playSingleCueChime(mode),
  ]);
}

export function resetSingleCueFeedbackForTests(): void {
  try {
    cuePlayer?.remove?.();
  } catch {
    // Ignore cleanup failures from mocked players.
  }
  cuePlayer = null;
  audioModeConfigured = false;
}
