import * as Haptics from 'expo-haptics';
import {
  AudioPlayer,
  createAudioPlayer,
  setAudioModeAsync,
} from 'expo-audio';

let vaultLockPlayer: AudioPlayer | null = null;
let audioModeConfigured = false;

/**
 * Vault Lock tactile pattern: two heavy, resonant impacts.
 * Invoked synchronously so the payoff lands the instant Session Complete mounts.
 */
export async function playVaultLockHaptics(): Promise<void> {
  try {
    const heavy = Haptics.ImpactFeedbackStyle?.Heavy ?? 'heavy';
    await Promise.all([
      Haptics.impactAsync(heavy),
      Haptics.impactAsync(heavy),
    ]);
  } catch {
    // Haptics are a delight layer; never let a device limitation break flow.
  }
}

/**
 * Warm mechanical thud + chime. Uses mix-with-others mode so it never pauses
 * the lifter's music, and plays only when the feedback toggle is unmuted.
 */
export async function playVaultLockAudio(): Promise<void> {
  try {
    if (!audioModeConfigured) {
      await setAudioModeAsync({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      });
      audioModeConfigured = true;
    }

    if (!vaultLockPlayer) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const soundAsset = require('../../assets/sounds/vault-lock.wav');
      vaultLockPlayer = createAudioPlayer(soundAsset);
      vaultLockPlayer.volume = 0.8;
    } else {
      await vaultLockPlayer.seekTo(0);
    }

    vaultLockPlayer.play();
  } catch {
    // Audio is optional; Session Complete still works silently.
  }
}

export interface VaultLockPayoffOptions {
  muted?: boolean;
}

/**
 * Multi-sensory Session Complete payoff. When muted, neither haptics nor audio
 * fire. Returns a promise that resolves after both channels settle.
 */
export async function triggerVaultLockPayoff({
  muted = false,
}: VaultLockPayoffOptions = {}): Promise<void> {
  if (muted) {
    return;
  }
  await Promise.allSettled([playVaultLockHaptics(), playVaultLockAudio()]);
}

/** Reset cached native handles (handy between Jest tests). */
export function resetVaultLockFeedbackForTests(): void {
  try {
    vaultLockPlayer?.remove?.();
  } catch {
    // Ignore cleanup failures from mocked players.
  }
  vaultLockPlayer = null;
  audioModeConfigured = false;
}
