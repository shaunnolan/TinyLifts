import * as Haptics from 'expo-haptics';
import * as ExpoAudio from 'expo-audio';
import {
  playVaultLockAudio,
  playVaultLockHaptics,
  resetVaultLockFeedbackForTests,
  triggerVaultLockPayoff,
} from '../feedback/vaultLockFeedback';

const impactAsyncMock = Haptics.impactAsync as jest.Mock;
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

describe('Vault Lock feedback payoff', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetVaultLockFeedbackForTests();
    impactAsyncMock.mockImplementation(() => Promise.resolve());
    setAudioModeAsyncMock.mockImplementation(() => Promise.resolve());
  });

  it('fires two heavy resonant haptic impacts', async () => {
    await playVaultLockHaptics();

    expect(impactAsyncMock).toHaveBeenCalledTimes(2);
    expect(impactAsyncMock).toHaveBeenNthCalledWith(1, 'heavy');
    expect(impactAsyncMock).toHaveBeenNthCalledWith(2, 'heavy');
  });

  it('plays the warm thud/chime mixed with other audio and silent-mode aware', async () => {
    await playVaultLockAudio();

    expect(setAudioModeAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
      })
    );
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    const player = latestPlayer();
    expect(player.volume).toBe(0.8);
    expect(player.play).toHaveBeenCalledTimes(1);

    await playVaultLockAudio();
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    expect(player.seekTo).toHaveBeenCalledWith(0);
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  it('triggers both haptics and audio when unmuted', async () => {
    await triggerVaultLockPayoff({ muted: false });

    expect(impactAsyncMock).toHaveBeenCalledTimes(2);
    expect(setAudioModeAsyncMock).toHaveBeenCalledTimes(1);
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    expect(latestPlayer().play).toHaveBeenCalledTimes(1);
  });

  it('suppresses every haptic and audio call when muted', async () => {
    await triggerVaultLockPayoff({ muted: true });

    expect(impactAsyncMock).not.toHaveBeenCalled();
    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
  });

  it('never throws when native haptics or audio fail', async () => {
    impactAsyncMock.mockImplementation(() => Promise.reject(new Error('no haptics')));
    setAudioModeAsyncMock.mockImplementation(() =>
      Promise.reject(new Error('no audio'))
    );

    await expect(triggerVaultLockPayoff()).resolves.toBeUndefined();
  });
});
