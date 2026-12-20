import {
  CUE_MODE_META,
  CUE_MODE_ORDER,
  isHapticsEnabled,
  isSoundEnabled,
  nextCueMode,
  SINGLE_CUE_CHIME_DURATION_MS,
  SINGLE_CUE_CHIME_END_HZ,
  SINGLE_CUE_CHIME_START_HZ,
  SINGLE_CUE_CHIME_TONES,
  SINGLE_CUE_HAPTIC_OFF_MS,
  SINGLE_CUE_HAPTIC_ON_MS,
  SINGLE_CUE_HAPTIC_PATTERN_MS,
  SINGLE_CUE_HAPTIC_SECOND_PULSE_DELAY_MS,
} from '../rest/restCueConfig';
import { usePreferencesStore } from '../store/preferencesStore';

describe('Rest cue configuration', () => {
  it('defines the 70ms on, 50ms off, 70ms on double pulse', () => {
    expect(SINGLE_CUE_HAPTIC_ON_MS).toBe(70);
    expect(SINGLE_CUE_HAPTIC_OFF_MS).toBe(50);
    expect(SINGLE_CUE_HAPTIC_PATTERN_MS).toEqual([0, 70, 50, 70]);
    expect(SINGLE_CUE_HAPTIC_SECOND_PULSE_DELAY_MS).toBe(120);
  });

  it('defines a 440Hz -> 554Hz, 150ms dual-tone chime', () => {
    expect(SINGLE_CUE_CHIME_START_HZ).toBe(440);
    expect(SINGLE_CUE_CHIME_END_HZ).toBe(554);
    expect(SINGLE_CUE_CHIME_DURATION_MS).toBe(150);
    expect(SINGLE_CUE_CHIME_TONES).toEqual([
      { frequencyHz: 440, durationMs: 75 },
      { frequencyHz: 554, durationMs: 75 },
    ]);
  });

  it('supports sound+haptics, tactile-only, and silent modes', () => {
    expect(CUE_MODE_ORDER).toEqual([
      'sound-and-haptics',
      'haptics-only',
      'off',
    ]);
    expect(isSoundEnabled('sound-and-haptics')).toBe(true);
    expect(isHapticsEnabled('sound-and-haptics')).toBe(true);
    expect(isSoundEnabled('haptics-only')).toBe(false);
    expect(isHapticsEnabled('haptics-only')).toBe(true);
    expect(isSoundEnabled('off')).toBe(false);
    expect(isHapticsEnabled('off')).toBe(false);
    expect(CUE_MODE_META['sound-and-haptics'].icon).toBe('🔈');
    expect(CUE_MODE_META['haptics-only'].icon).toBe('🔇');
    expect(CUE_MODE_META.off.icon).toBe('🔇');
  });

  it('cycles cue modes in order', () => {
    expect(nextCueMode('sound-and-haptics')).toBe('haptics-only');
    expect(nextCueMode('haptics-only')).toBe('off');
    expect(nextCueMode('off')).toBe('sound-and-haptics');
  });
});

describe('Preferences store', () => {
  beforeEach(() => {
    usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
  });

  it('stores and cycles the global cue mode', () => {
    expect(usePreferencesStore.getState().cueMode).toBe('sound-and-haptics');

    usePreferencesStore.getState().cycleCueMode();
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');

    usePreferencesStore.getState().setCueMode('off');
    expect(usePreferencesStore.getState().cueMode).toBe('off');

    usePreferencesStore.getState().cycleCueMode();
    expect(usePreferencesStore.getState().cueMode).toBe('sound-and-haptics');
  });
});
