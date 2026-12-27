import React from 'react';
import { StyleSheet, Vibration } from 'react-native';
import * as ExpoAudio from 'expo-audio';
import {
  act,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  formatActiveSetPill,
  formatCueDeliveryLine,
  formatDeltaInstruction,
  formatDeltaPreviewTitle,
  formatRestSnackLine,
  formatRestStatusLabel,
} from '../copy/format';
import {
  CUE_MODE_META,
  REST_EXTEND_LABEL,
  REST_SKIP_LABEL,
  REST_SNACKS,
  SINGLE_CUE_BODY,
  SINGLE_CUE_HEADLINE,
  SINGLE_CUE_SUBTEXT,
} from '../copy/restCopy';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import { resetSingleCueFeedbackForTests } from '../rest/restCueFeedback';
import { generateWarmupRamp } from '../program/programEngine';
import {
  REST_DURATION_MS,
  REST_MAX_DURATION_MS,
} from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { darkPalette, lightPalette } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;

async function renderScreen(
  theme: 'light' | 'dark' = 'light',
  width = 390
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        ...initialMetrics,
        frame: { ...initialMetrics.frame, width },
      }}
    >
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
    // Explicit loaded working weight so the rest delta fixtures use the
    // generated warm-up ramp (StrongLifts day-one defaults sit at the bar).
    liftWeights: { squat: 70 },
    sessionExtended: false,
    sessionsBanked: 0,
    completedSets: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    lastSetUndo: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never);
}

function childTestID(children: ReadonlyArray<unknown>, index: number) {
  const child = children[index];
  if (!child || typeof child === 'string') {
    return undefined;
  }
  return (child as { props?: { testID?: string } }).props?.testID;
}

const afterWarmup = [
  { liftId: 'squat' as const, role: 'warmup' as const, ordinal: 1, reps: 5 },
];

const nextSetAfterWarmup = {
  role: 'warmup' as const,
  ordinal: 2,
  totalInRole: 4,
};

const afterWorkSet = [
  ...generateWarmupRamp(70).map((step, index) => ({
    liftId: 'squat' as const,
    role: 'warmup' as const,
    ordinal: index + 1,
    reps: step.reps,
    targetReps: step.reps,
    targetWeightKg: step.weightKg,
  })),
  {
    liftId: 'squat' as const,
    role: 'work' as const,
    ordinal: 1,
    reps: 5,
    targetReps: 5,
    targetWeightKg: 70,
  },
];

const nextSetAfterWorkSet = {
  role: 'work' as const,
  ordinal: 2,
  totalInRole: 5,
};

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
    expect(
      screen.getByText(formatDeltaPreviewTitle('Squat', nextSetAfterWarmup))
    ).toBeTruthy();
    expect(
      screen.getByTestId('delta-preview-instruction').props.children
    ).toBe(formatDeltaInstruction({ change: 'increase', addPerSideKg: 10 }));
    expect(screen.getByTestId('rest-snack').props.children).toBe(
      formatRestSnackLine(REST_SNACKS[0])
    );

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(screen.getByTestId('rest-snack').props.children).toBe(
      formatRestSnackLine(REST_SNACKS[1])
    );

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(screen.getByTestId('rest-snack').props.children).toBe(
      formatRestSnackLine(REST_SNACKS[2])
    );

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
      completedSets: afterWorkSet,
      restEndsAt: baseTime + REST_DURATION_MS,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    expect(screen.queryByTestId('single-cue-alert')).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(150_250);
    });

    expect(screen.getByTestId('single-cue-alert')).toBeTruthy();
    expect(screen.getByText(SINGLE_CUE_HEADLINE)).toBeTruthy();
    expect(screen.getByText(SINGLE_CUE_BODY)).toBeTruthy();
    expect(screen.getByText(SINGLE_CUE_SUBTEXT)).toBeTruthy();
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
      completedSets: afterWorkSet,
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
    expect(
      screen.getByText(formatActiveSetPill('Squat', nextSetAfterWorkSet))
    ).toBeTruthy();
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
      completedSets: afterWorkSet,
      restEndsAt: baseTime + 31_000,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    await act(async () => {
      jest.advanceTimersByTime(1_250);
    });

    expect(screen.getByTestId('single-cue-alert')).toBeTruthy();
    expect(
      screen.getByText(
        formatCueDeliveryLine(
          CUE_MODE_META['haptics-only'].label,
          'haptics-only'
        )
      )
    ).toBeTruthy();
    expect(vibrateSpy).toHaveBeenCalledWith([0, 70, 50, 70]);
    expect(createAudioPlayerMock).not.toHaveBeenCalled();

    screen.unmount();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'omits inline audio/mute toggles on Launch, Active Set, and Rest and keeps pill rows left-aligned in %s at %spx',
    async (theme, width) => {
      const launch = await renderScreen(theme, width);
      expect(launch.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(launch.queryByTestId('feedback-mute-toggle')).toBeNull();
      expect(launch.getByTestId('settings-entry-button')).toBeTruthy();
      for (const meta of Object.values(CUE_MODE_META)) {
        expect(launch.queryByLabelText(meta.accessibilityLabel)).toBeNull();
      }
      await launch.unmount();

      resetStore({ phase: 'active' });
      const active = await renderScreen(theme, width);
      expect(active.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(active.queryByTestId('feedback-mute-toggle')).toBeNull();
      const activeRow = active.getByTestId('active-set-top-row');
      expect(flattenedStyle(activeRow)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
      });
      expect(activeRow.children).toHaveLength(1);
      await active.unmount();

      resetStore({
        phase: 'rest',
        completedSets: afterWarmup,
        restEndsAt: Date.now() + REST_DURATION_MS,
        restCuePlayed: true,
      });
      const rest = await renderScreen(theme, width);
      expect(rest.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(rest.queryByTestId('feedback-mute-toggle')).toBeNull();
      const restRow = rest.getByTestId('rest-top-row');
      expect(flattenedStyle(restRow)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
      });
      expect(restRow.children).toHaveLength(1);
      expect(
        within(restRow).getByText(formatRestStatusLabel('Squat'))
      ).toBeTruthy();
      for (const meta of Object.values(CUE_MODE_META)) {
        expect(rest.queryByLabelText(meta.accessibilityLabel)).toBeNull();
      }
      await rest.unmount();
    }
  );

  it('renders one horizontal row directly beneath the countdown with +30s left, Skip rest right, and no -30s control', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + REST_DURATION_MS,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    const timerBody = screen.getByTestId('rest-timer-body');
    const row = screen.getByTestId('rest-controls-row');

    expect(childTestID(timerBody.children, 0)).toBe('rest-timer-display');
    expect(childTestID(timerBody.children, 1)).toBe('rest-controls-row');
    expect(flattenedStyle(timerBody).gap).toBe(12);
    expect(flattenedStyle(row).flexDirection).toBe('row');
    expect(childTestID(row.children, 0)).toBe('rest-extend-button');
    expect(childTestID(row.children, 1)).toBe('rest-skip-button');
    expect(screen.getByText(REST_EXTEND_LABEL)).toBeTruthy();
    expect(screen.getByText(REST_SKIP_LABEL)).toBeTruthy();
    expect(row.children).toHaveLength(2);
    expect(within(row).getAllByRole('button')).toHaveLength(2);

    screen.unmount();
  });

  it('extends the countdown by 30 seconds and uses the extended duration for progress', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + REST_DURATION_MS,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '03:00'
    );

    await fireEvent.press(screen.getByTestId('rest-extend-button'));

    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '03:30'
    );
    expect(useSessionStore.getState().restEndsAt).toBe(
      baseTime + REST_DURATION_MS + 30_000
    );
    expect(useSessionStore.getState().restDurationMs).toBe(
      REST_DURATION_MS + 30_000
    );
    expect(
      flattenedStyle(screen.getByTestId('rest-progress-bar')).width
    ).toBe('100%');

    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });

    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '03:00'
    );
    expect(
      flattenedStyle(screen.getByTestId('rest-progress-bar')).width
    ).toBe(`${Math.round((180_000 / 210_000) * 100)}%`);

    screen.unmount();
  });

  it('clamps +30s at 7:00 and disables the control quietly with muted styling', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + 405_000,
      restDurationMs: 420_000,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '06:45'
    );

    await fireEvent.press(screen.getByTestId('rest-extend-button'));

    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '07:00'
    );
    expect(useSessionStore.getState().restEndsAt).toBe(baseTime + 420_000);

    const extendButton = screen.getByTestId('rest-extend-button');
    expect(extendButton.props.accessibilityState).toMatchObject({
      disabled: true,
    });
    const extendStyle = flattenedStyle(extendButton);
    expect(extendStyle.backgroundColor).toBe(lightPalette.card);
    expect(extendStyle.borderColor).toBe(lightPalette.inkMuted);
    expect(extendStyle.opacity).toBeLessThan(1);
    expect(
      flattenedStyle(screen.getByText(REST_EXTEND_LABEL)).color
    ).toBe(lightPalette.inkMuted);

    const endsAtAtCeiling = useSessionStore.getState().restEndsAt;
    await fireEvent.press(extendButton);
    expect(useSessionStore.getState().restEndsAt).toBe(endsAtAtCeiling);

    const row = screen.getByTestId('rest-controls-row');
    expect(row.children).toHaveLength(2);
    expect(within(row).getAllByRole('button')).toHaveLength(2);

    screen.unmount();
  });

  it.each(['light', 'dark'] as const)(
    'renders the quiet No plate change line for unchanged straight work sets in %s theme',
    async (theme) => {
      jest.useFakeTimers();
      jest.setSystemTime(baseTime);
      resetStore({
        phase: 'rest',
        completedSets: afterWorkSet,
        loadedPlatesPerSideKg: [25],
        restEndsAt: baseTime + REST_DURATION_MS,
        restCuePlayed: true,
      });

      const palette = theme === 'light' ? lightPalette : darkPalette;
      const screen = await renderScreen(theme);
      const instruction = screen.getByTestId('delta-preview-instruction');

      expect(instruction).toHaveTextContent(PLATE_CHANGE_COPY.noChange);
      expect(instruction).not.toHaveTextContent(/Keep current weight on bar/);
      expect(flattenedStyle(instruction)).toMatchObject({
        color: palette.inkSecondary,
        fontSize: 13,
        lineHeight: 18,
      });
      expect(screen.queryByTestId('plate-change-each-side')).toBeNull();
      expect(screen.queryByTestId('plate-change-add')).toBeNull();
      expect(screen.queryByTestId('plate-change-remove')).toBeNull();

      screen.unmount();
    }
  );

  it.each(['light', 'dark'] as const)(
    'styles both rest controls with quiet secondary tokens in %s theme',
    async (theme) => {
      jest.useFakeTimers();
      jest.setSystemTime(baseTime);
      resetStore({
        phase: 'rest',
        completedSets: afterWarmup,
        restEndsAt: baseTime + REST_DURATION_MS,
        restCuePlayed: false,
      });

      const palette = theme === 'light' ? lightPalette : darkPalette;
      const screen = await renderScreen(theme);
      const extendButton = screen.getByTestId('rest-extend-button');
      const skipButton = screen.getByTestId('rest-skip-button');

      for (const button of [extendButton, skipButton]) {
        const style = flattenedStyle(button);
        expect(style.backgroundColor).toBe(palette.card);
        expect(style.borderColor).toBe(palette.border);
        expect(style.borderWidth).toBe(1);
        expect(style.borderRadius).toBe(8);
        expect(style.minHeight).toBe(48);
        expect(style.flex).toBe(1);
        expect(style.backgroundColor).not.toBe(palette.accentPrimary);
        expect(style.borderColor).not.toBe(palette.accentPrimary);
        expect(style.borderColor).not.toBe(palette.selectedBorder);
      }

      const extendTextStyle = flattenedStyle(
        screen.getByText(REST_EXTEND_LABEL)
      );
      expect(extendTextStyle.color).toBe(palette.inkSecondary);
      expect(extendTextStyle.fontSize).toBe(14);
      expect(extendTextStyle.fontVariant).toEqual(['tabular-nums']);

      const skipTextStyle = flattenedStyle(screen.getByText(REST_SKIP_LABEL));
      expect(skipTextStyle.color).toBe(palette.inkSecondary);
      expect(skipTextStyle.fontSize).toBe(14);
      expect(skipTextStyle.fontVariant).toBeUndefined();

      screen.unmount();
    }
  );

  it.each(['light', 'dark'] as const)(
    'mutes the disabled +30s control at 7:00 in %s theme without warning UI',
    async (theme) => {
      jest.useFakeTimers();
      jest.setSystemTime(baseTime);
      resetStore({
        phase: 'rest',
        completedSets: afterWarmup,
        restEndsAt: baseTime + REST_MAX_DURATION_MS,
        restDurationMs: REST_MAX_DURATION_MS,
        restCuePlayed: false,
      });

      const palette = theme === 'light' ? lightPalette : darkPalette;
      const screen = await renderScreen(theme);
      const extendButton = screen.getByTestId('rest-extend-button');

      expect(screen.getByTestId('rest-timer-display').props.children).toBe(
        '07:00'
      );
      expect(extendButton.props.accessibilityState).toMatchObject({
        disabled: true,
      });

      const extendStyle = flattenedStyle(extendButton);
      expect(extendStyle.backgroundColor).toBe(palette.card);
      expect(extendStyle.borderColor).toBe(palette.inkMuted);
      expect(extendStyle.opacity).toBeLessThan(1);
      expect(flattenedStyle(screen.getByText(REST_EXTEND_LABEL)).color).toBe(
        palette.inkMuted
      );

      const skipStyle = flattenedStyle(screen.getByTestId('rest-skip-button'));
      expect(skipStyle.borderColor).toBe(palette.border);
      expect(flattenedStyle(screen.getByText(REST_SKIP_LABEL)).color).toBe(
        palette.inkSecondary
      );

      const row = screen.getByTestId('rest-controls-row');
      expect(within(row).getAllByRole('button')).toHaveLength(2);
      expect(row.children).toHaveLength(2);

      screen.unmount();
    }
  );

  it('skips rest directly to Active Set and suppresses the pending T-minus 30s cue', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + REST_DURATION_MS,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '02:50'
    );

    await fireEvent.press(screen.getByTestId('rest-skip-button'));

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().restEndsAt).toBeNull();
    expect(useSessionStore.getState().restCuePlayed).toBe(false);
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('rest-timer-screen')).toBeNull();
    expect(
      screen.getByText(formatActiveSetPill('Squat', nextSetAfterWarmup))
    ).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(300_000);
    });
    expect(useSessionStore.getState().phase).toBe('active');
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();

    screen.unmount();
  });

  it('does not re-fire the cue when +30s bumps remaining from 0:15 to 0:45 after the cue played', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWarmup,
      restEndsAt: baseTime + 15_000,
      restCuePlayed: true,
    });

    const screen = await renderScreen();
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '00:15'
    );

    await fireEvent.press(screen.getByTestId('rest-extend-button'));

    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '00:45'
    );
    expect(useSessionStore.getState().restCuePlayed).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '00:25'
    );
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(useSessionStore.getState().restCuePlayed).toBe(true);

    screen.unmount();
  });

  it('keeps the cue spent when +30s after the cue lands exactly on 1:00', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWorkSet,
      restEndsAt: baseTime + 35_000,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    await act(async () => {
      jest.advanceTimersByTime(5_250);
    });
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    const player = latestPlayer();
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().restCuePlayed).toBe(true);

    await fireEvent.press(screen.getByTestId('rest-extend-button'));

    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '01:00'
    );
    expect(useSessionStore.getState().restCuePlayed).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(35_000);
    });
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '00:25'
    );
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(player.play).toHaveBeenCalledTimes(1);

    screen.unmount();
  });

  it('re-arms and fires the cue once again when +30s pushes remaining strictly above 1:00', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'rest',
      completedSets: afterWorkSet,
      restEndsAt: baseTime + 5_000,
      restCuePlayed: false,
    });

    const screen = await renderScreen();
    expect(useSessionStore.getState().restCuePlayed).toBe(true);
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    const player = latestPlayer();
    expect(player.play).toHaveBeenCalledTimes(1);

    // 0:05 -> 0:35 stays inside the final-minute window, so cue stays spent.
    await fireEvent.press(screen.getByTestId('rest-extend-button'));
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '00:35'
    );
    expect(useSessionStore.getState().restCuePlayed).toBe(true);

    // 0:35 -> 1:05 is strictly above 1:00, so the cue re-arms.
    await fireEvent.press(screen.getByTestId('rest-extend-button'));
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '01:05'
    );
    expect(useSessionStore.getState().restCuePlayed).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(35_000);
    });
    expect(screen.getByTestId('rest-timer-display').props.children).toBe(
      '00:30'
    );
    expect(useSessionStore.getState().restCuePlayed).toBe(true);
    expect(vibrateSpy).toHaveBeenCalledTimes(2);
    expect(player.play).toHaveBeenCalledTimes(2);

    await act(async () => {
      jest.advanceTimersByTime(5_000);
    });
    expect(vibrateSpy).toHaveBeenCalledTimes(2);
    expect(player.play).toHaveBeenCalledTimes(2);

    screen.unmount();
  });
});
