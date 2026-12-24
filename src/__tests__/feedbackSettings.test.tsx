import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as ExpoAudio from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { CueModeToggle } from '../components/CueModeToggle';
import { FeedbackMuteToggle } from '../components/FeedbackMuteToggle';
import { RootSettingsScreen } from '../components/settings/RootSettingsScreen';
import { formatMuteToggleLabel } from '../copy/format';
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
  cycleCueModeFromUi,
  toggleFeedbackMuteFromUi,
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

async function renderHarness() {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference="light">
        <>
          <RootSettingsScreen />
          <CueModeToggle />
        </>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

async function renderMuteToggle() {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference="light">
        <FeedbackMuteToggle />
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

  it('toggles audio mute both ways with the speaker semantics', () => {
    toggleFeedbackMuteFromUi();
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);

    toggleFeedbackMuteFromUi();
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);

    // Legacy muted state: sound cue mode with the audio-mute flag set.
    useSessionStore.setState({ feedbackMuted: true });
    usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
    toggleFeedbackMuteFromUi();
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);

    // Non-sound cue modes also unmute to full sound.
    useSessionStore.setState({ feedbackMuted: false });
    usePreferencesStore.setState({ cueMode: 'off' });
    toggleFeedbackMuteFromUi();
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);
  });

  it('cycles the three cue modes while syncing the persisted feedback setting', () => {
    cycleCueModeFromUi();
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');

    cycleCueModeFromUi();
    expect(usePreferencesStore.getState().cueMode).toBe('off');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');

    cycleCueModeFromUi();
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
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

  it('keeps the settings feedback card and cue toggle in sync in both directions', async () => {
    const screen = await renderHarness();

    expect(
      screen.getByTestId('feedback-option-sound_and_haptics').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('cue-mode-toggle').props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(
      screen.getByTestId('feedback-mute-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(
      screen.getByTestId('feedback-mute-toggle').props.accessibilityLabel
    ).toBe(formatMuteToggleLabel(false));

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
    expect(
      screen.getByTestId('feedback-mute-toggle').props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(
      screen.getByTestId('feedback-mute-toggle').props.accessibilityLabel
    ).toBe(formatMuteToggleLabel(true));

    await fireEvent.press(screen.getByTestId('feedback-mute-toggle'));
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
      screen.getByTestId('feedback-mute-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(
      screen.getByTestId('feedback-mute-toggle').props.accessibilityLabel
    ).toBe(formatMuteToggleLabel(false));
    await screen.unmount();
  });

  it('updates the settings feedback selection when cycling the outer cue toggle', async () => {
    const screen = await renderHarness();

    await fireEvent.press(screen.getByTestId('cue-mode-toggle'));
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(
      screen.getByTestId('feedback-option-tactile_only').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('cue-mode-toggle').props.accessibilityState
    ).toMatchObject({ checked: true });

    await fireEvent.press(screen.getByTestId('cue-mode-toggle'));
    expect(usePreferencesStore.getState().cueMode).toBe('off');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(
      screen.getByTestId('cue-mode-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(
      screen.getByTestId('feedback-option-tactile_only').props
        .accessibilityState
    ).toMatchObject({ selected: true });

    await fireEvent.press(screen.getByTestId('cue-mode-toggle'));
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
    expect(
      screen.getByTestId('feedback-option-sound_and_haptics').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('cue-mode-toggle').props.accessibilityState
    ).toMatchObject({ checked: true });
    await screen.unmount();
  });

  it('uses the coordinated mute semantics in FeedbackMuteToggle', async () => {
    const screen = await renderMuteToggle();
    const button = screen.getByTestId('feedback-mute-toggle');
    expect(button.props.accessibilityLabel).toBe(formatMuteToggleLabel(false));

    await fireEvent.press(button);
    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    expect(
      screen.getByTestId('feedback-mute-toggle').props.accessibilityLabel
    ).toBe(formatMuteToggleLabel(true));

    await fireEvent.press(screen.getByTestId('feedback-mute-toggle'));
    expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(useSessionStore.getState().feedbackMuted).toBe(false);
    expect(
      screen.getByTestId('feedback-mute-toggle').props.accessibilityLabel
    ).toBe(formatMuteToggleLabel(false));
    await screen.unmount();
  });

  it('restores persisted tactile-only feedback into the runtime cue mode', async () => {
    useSettingsStore.getState().setFeedback('tactile_only');
    await flushSettingsPersistence();

    // Simulate a cold start with default runtime stores before hydration.
    useSettingsStore.setState({ feedback: 'sound_and_haptics' });
    usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
    useSessionStore.setState({ feedbackMuted: false });

    await hydrateSettingsFromStorage();

    expect(useSettingsStore.getState().feedback).toBe('tactile_only');
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    expect(
      resolveEffectiveCueMode({
        cueMode: usePreferencesStore.getState().cueMode,
        feedbackMuted: useSessionStore.getState().feedbackMuted,
      })
    ).toBe('haptics-only');
  });
});
