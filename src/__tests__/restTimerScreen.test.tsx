import React from 'react';
import { Vibration } from 'react-native';
import * as ExpoAudio from 'expo-audio';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { resetSingleCueFeedbackForTests } from '../rest/restCueFeedback';
import { REST_DURATION_MS } from '../rest/restTimer';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;

async function renderScreen(theme: 'light' | 'dark' = 'light') {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function resetStore(overrides: Record<string, unknown> = {}) {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    sessionsBanked: 0,
    completedSets: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    restEndsAt: null,
    restCuePlayed: false,
    ...overrides,
  });
}

const afterWarmup = [
  { liftId: 'squat' as const, role: 'warmup' as const, ordinal: 1, reps: 5 },
];

function latestPlayer() {
  const results = createAudioPlayerMock.mock.results;
  return results[results.length - 1]?.value as {
    play: jest.Mock;
    seekTo: jest.Mock;
  };
}

describe('Rest Timer screen', () => {
  let vibrateSpy: jest.SpyInstance;
  const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
    resetSingleCueFeedbackForTests();
    usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
    resetStore();
    vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('derives countdown and rotating snacks from restEndsAt, including after background jumps', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + REST_DURATION_MS,
      restCuePlayed: false,
    });

    const screen = await renderScreen();

    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '03:00'
    );
    expect(screen.getByTestId('delta-preview')).toBeTruthy();
    expect(screen.getByText(/Up next: Squat/)).toBeTruthy();
    expect(
      screen.getByText('Keep current weight on bar for Set 2')
    ).toBeTruthy();
    expect(
      screen.getByText(/💡 Mobility snack: 3 deep bodyweight hip hinges/)
    ).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(
      screen.getByText(/💡 Bar check: Are collars locked\?/)
    ).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(
      screen.getByText(/💡 Focus: Where are your eyes looking on rep 1\?/)
    ).toBeTruthy();

    // Simulate returning from screen lock: wall clock jumped ahead.
    const nowSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValue(baseTime + 130_000);
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '00:50'
    );
    nowSpy.mockRestore();

    screen.unmount();
  });

  it('expands the Single-Cue banner at 00:30 and fires the double pulse and chime exactly once', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + REST_DURATION_MS,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    expect(screen.queryByTestId('single-cue-alert')).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(150_250);
    });

    expect(screen.getByTestId('single-cue-alert')).toBeTruthy();
    expect(screen.getByText('Time to step up')).toBeTruthy();
    expect(
      screen.getByText(
        "Get positioned and lift whenever you're ready — don't wait on the timer."
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Put down phone, set grip, find footing, and lift when braced.'
      )
    ).toBeTruthy();
    expect(screen.queryByTestId('rest-snack-card')).toBeNull();
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(vibrateSpy).toHaveBeenCalledWith([0, 70, 50, 70]);
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    const player = latestPlayer();
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().restCuePlayed).toBe(true);

    // Further ticks inside the final 30s never replay the cue.
    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(player.play).toHaveBeenCalledTimes(1);

    screen.unmount();
  });

  it('transitions to Active Set silently at 0:00 with no extra haptics, audio, or alert', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + 35_000,
      restCuePlayed: false,
    });

    const screen = await renderScreen();

    // Cross 00:30: the one allowed single cue fires.
    await act(async () => {
      jest.advanceTimersByTime(5_250);
    });
    expect(screen.getByTestId('single-cue-alert')).toBeTruthy();
    const player = latestPlayer();
    const vibrationCountAtCue = vibrateSpy.mock.calls.length;
    const audioPlayCountAtCue = player.play.mock.calls.length;
    expect(vibrationCountAtCue).toBe(1);
    expect(audioPlayCountAtCue).toBe(1);

    // Expire the timer: strictly silent transition to Active Set.
    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().restEndsAt).toBeNull();
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('single-cue-alert')).toBeNull();
    expect(screen.getByText('Squat • Work set 1 of 5')).toBeTruthy();
    expect(vibrateSpy.mock.calls.length).toBe(vibrationCountAtCue);
    expect(player.play.mock.calls.length).toBe(audioPlayCountAtCue);

    screen.unmount();
  });

  it('supports tactile-only single cue without audio', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    usePreferencesStore.setState({ cueMode: 'haptics-only' });
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + 31_000,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    await act(async () => {
      jest.advanceTimersByTime(1_250);
    });

    expect(screen.getByTestId('single-cue-alert')).toBeTruthy();
    expect(screen.getByText(/Haptics only/)).toBeTruthy();
    expect(vibrateSpy).toHaveBeenCalledWith([0, 70, 50, 70]);
    expect(createAudioPlayerMock).not.toHaveBeenCalled();

    screen.unmount();
  });

  it('shows the prominent sound/haptics toggle on Launch, Active Set, and Rest screens and cycles modes', async () => {
    const launch = await renderScreen();
    expect(launch.getByTestId('cue-mode-toggle')).toBeTruthy();
    expect(usePreferencesStore.getState().cueMode).toBe('sound-and-haptics');

    await fireEvent.press(launch.getByTestId('cue-mode-toggle'));
    expect(usePreferencesStore.getState().cueMode).toBe('haptics-only');
    expect(
      launch.getByTestId('cue-mode-toggle').props.accessibilityLabel
    ).toContain('Haptics only');

    await fireEvent.press(launch.getByTestId('cue-mode-toggle'));
    expect(usePreferencesStore.getState().cueMode).toBe('off');
    expect(
      launch.getByTestId('cue-mode-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });

    await fireEvent.press(launch.getByTestId('cue-mode-toggle'));
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    await launch.unmount();

    resetStore({ phase: 'active' });
    const active = await renderScreen();
    expect(active.getByTestId('cue-mode-toggle')).toBeTruthy();
    await active.unmount();

    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: Date.now() + REST_DURATION_MS,
      restCuePlayed: true,
    });
    const rest = await renderScreen();
    expect(rest.getByTestId('cue-mode-toggle')).toBeTruthy();
    await rest.unmount();
  });
});
