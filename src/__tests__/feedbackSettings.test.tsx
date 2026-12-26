import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as ExpoAudio from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { RootSettingsScreen } from '../components/settings/RootSettingsScreen';
import {
  resetVaultLockFeedbackForTests,
  triggerVaultLockPayoff,
} from '../feedback/vaultLockFeedback';
import { resolveEffectiveCueMode } from '../rest/restCueConfig';
import { cloneDefaultSettings } from '../settings/settings';
import { flushLedgerPersistence } from '../storage/ledgerStorage';
import { loadSettings } from '../storage/settingsStorage';
import {
  applyFeedbackPreference,
} from '../store/feedbackPreferences';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import {
  flushSettingsPersistence,
  hydrateSettingsFromStorage,
  useSettingsStore,
} from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const impactAsyncMock = Haptics.impactAsync as jest.Mock;
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;
const setAudioModeAsyncMock = ExpoAudio.setAudioModeAsync as jest.Mock;

async function renderSettings() {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference="light">
        <RootSettingsScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function resetStores() {
  const defaults = cloneDefaultSettings();
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: true,
  });
  usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
  useSessionStore.setState({ feedbackMuted: false });
}

describe('Feedback preferences synchronization', () => {
  beforeEach(async () => {
    await flushSettingsPersistence();
    await flushLedgerPersistence();
    await AsyncStorage.clear();
    resetStores();
    resetVaultLockFeedbackForTests();
    jest.clearAllMocks();
    impactAsyncMock.mockImplementation(() => Promise.resolve());
    setAudioModeAsyncMock.mockImplementation(() => Promise.resolve());
  });

  afterEach(async () => {
    await flushSettingsPersistence();
    await flushLedgerPersistence();
    resetVaultLockFeedbackForTests();
  });

  it('resolves effective cue mode from cue mode and legacy mute state', () => {
    expect(
      resolveEffectiveCueMode({
        cueMode: 'off',
        feedbackMuted: false,
      })
    ).toBe('off');
    expect(
      resolveEffectiveCueMode({
        cueMode: 'off',
        feedbackMuted: true,
      })
    ).toBe('off');
    expect(
      resolveEffectiveCueMode({
        cueMode: 'haptics-only',
        feedbackMuted: false,
      })
    ).toBe('haptics-only');
    expect(
      resolveEffectiveCueMode({
        cueMode: 'haptics-only',
        feedbackMuted: true,
      })
    ).toBe('haptics-only');
    expect(
      resolveEffectiveCueMode({
        cueMode: 'sound-and-haptics',
        feedbackMuted: true,
      })
    ).toBe('off');
    expect(
      resolveEffectiveCueMode({
        cueMode: 'sound-and-haptics',
        feedbackMuted: false,
      })
    ).toBe('sound-and-haptics');
  });

  it('applies a feedback setting across settings, cue mode, mute state, and storage', async () => {
    applyFeedbackPreference('tactile_only');
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);

    await flushSettingsPersistence();
    expect((await loadSettings())?.feedback).toBe('tactile_only');

    applyFeedbackPreference('sound_and_haptics');
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);

    await flushSettingsPersistence();
    expect((await loadSettings())?.feedback).toBe('sound_and_haptics');
  });

  it('plays vault payoff haptics only in tactile-only mode and respects off/muted', async () => {
    await triggerVaultLockPayoff({ mode: 'haptics-only' });
    expect(impactAsyncMock).toHaveBeenCalledTimes(2);
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();

    jest.clearAllMocks();
    resetVaultLockFeedbackForTests();
    await triggerVaultLockPayoff({ muted: true });
    await triggerVaultLockPayoff({ mode: 'off' });
    await triggerVaultLockPayoff({ mode: 'haptics-only', muted: true });
    expect(impactAsyncMock).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();

    await triggerVaultLockPayoff({ mode: 'sound-and-haptics' });
    expect(impactAsyncMock).toHaveBeenCalledTimes(2);
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    expect(setAudioModeAsyncMock).toHaveBeenCalledTimes(1);
    const audioPlayer = createAudioPlayerMock.mock.results[0].value as {
      play: jest.Mock;
      seekTo: jest.Mock;
    };

    jest.clearAllMocks();
    await triggerVaultLockPayoff();
    expect(impactAsyncMock).toHaveBeenCalledTimes(2);
    expect(audioPlayer.seekTo).toHaveBeenCalledWith(0);
    expect(audioPlayer.play).toHaveBeenCalledTimes(1);
  });

  it('keeps the Settings feedback card and runtime cue state in sync without inline audio toggles', async () => {
    const screen = await renderSettings();

    expect(
      screen.getByTestId('feedback-option-sound_and_haptics').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();

    await fireEvent.press(
      screen.getByTestId('feedback-option-tactile_only')
    );
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    expect(
      screen.getByTestId('feedback-option-tactile_only').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('feedback-option-sound_and_haptics').props
        .accessibilityState
    ).toMatchObject({ selected: false });

    await fireEvent.press(
      screen.getByTestId('feedback-option-sound_and_haptics')
    );
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);
    expect(
      screen.getByTestId('feedback-option-sound_and_haptics').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('feedback-option-tactile_only').props
        .accessibilityState
    ).toMatchObject({ selected: false });
    await screen.unmount();
  });

  it('persists the Settings feedback choice across reloads and restores it into the runtime cue mode', async () => {
    const screen = await renderSettings();
    await fireEvent.press(
      screen.getByTestId('feedback-option-tactile_only')
    );
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    await flushSettingsPersistence();
    await screen.unmount();

    // Simulate a cold start with default runtime stores before hydration.
    useSettingsStore.setState({ feedback: 'sound_and_haptics' });
    usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
    useSessionStore.setState({ feedbackMuted: false });

    await hydrateSettingsFromStorage();

    expect((await loadSettings())?.feedback).toBe('tactile_only');
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    expect(
      resolveEffectiveCueMode({
        cueMode: usePreferencesStore.getState().cueMode,
        feedbackMuted: useSessionStore.getState().feedbackMuted,
      })
    ).toBe('haptics-only');

    const reloaded = await renderSettings();
    expect(
      reloaded.getByTestId('feedback-option-tactile_only').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(reloaded.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(reloaded.queryByTestId('feedback-mute-toggle')).toBeNull();
    await reloaded.unmount();
  });
});
