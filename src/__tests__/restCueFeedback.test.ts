import { Vibration } from 'react-native';
import * as ExpoAudio from 'expo-audio';
import {
  playSingleCueChime,
  playSingleCueHaptics,
  resetSingleCueFeedbackForTests,
  triggerSingleCue,
} from '../rest/restCueFeedback';
import { SINGLE_CUE_HAPTIC_PATTERN_MS } from '../rest/restCueConfig';

const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;
const setAudioModeAsyncMock = ExpoAudio.setAudioModeAsync as jest.Mock;

function latestPlayer() {
  const results = createAudioPlayerMock.mock.results;
  return results[results.length - 1]?.value as {
    play: jest.Mock;
    seekTo: jest.Mock;
    volume: number;
  };
}

describe('Single-cue feedback', () => {
  let vibrateSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    resetSingleCueFeedbackForTests();
    vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    vibrateSpy.mockRestore();
  });

  it('plays the 70ms on, 50ms off, 70ms on double pulse in sound and haptic modes', () => {
    playSingleCueHaptics('sound-and-haptics');
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(vibrateSpy).toHaveBeenCalledWith([...SINGLE_CUE_HAPTIC_PATTERN_MS]);

    vibrateSpy.mockClear();
    playSingleCueHaptics('haptics-only');
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(vibrateSpy).toHaveBeenCalledWith([...SINGLE_CUE_HAPTIC_PATTERN_MS]);

    vibrateSpy.mockClear();
    playSingleCueHaptics('off');
    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('plays the dual-tone chime mixed with other audio and respects silent mode', async () => {
    await playSingleCueChime('sound-and-haptics');

    expect(setAudioModeAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
      })
    );
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    const player = latestPlayer();
    expect(player.volume).toBe(0.5);
    expect(player.play).toHaveBeenCalledTimes(1);

    await playSingleCueChime('sound-and-haptics');
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    expect(player.seekTo).toHaveBeenCalledWith(0);
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  it('skips audio in tactile-only and silent modes', async () => {
    await playSingleCueChime('haptics-only');
    await playSingleCueChime('off');

    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
  });

  it('triggers both channels together and does nothing when off', async () => {
    await triggerSingleCue('sound-and-haptics');
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(setAudioModeAsyncMock).toHaveBeenCalledTimes(1);
    expect(latestPlayer().play).toHaveBeenCalledTimes(1);

    vibrateSpy.mockClear();
    createAudioPlayerMock.mockClear();
    setAudioModeAsyncMock.mockClear();

    await triggerSingleCue('off');
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();
  });

  it('tactile-only mode pulses without playing the chime', async () => {
    await triggerSingleCue('haptics-only');

    expect(vibrateSpy).toHaveBeenCalledWith([...SINGLE_CUE_HAPTIC_PATTERN_MS]);
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();
  });

  it('never throws when native feedback fails', async () => {
    vibrateSpy.mockImplementation(() => {
      throw new Error('no vibrator');
    });
    setAudioModeAsyncMock.mockImplementation(() =>
      Promise.reject(new Error('no audio'))
    );

    await expect(triggerSingleCue('sound-and-haptics')).resolves.toBeUndefined();
  });
});
