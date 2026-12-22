import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  BREATHER_COPY,
  BREATHER_DURATION_MS,
  BREATHER_SKIP_LABEL,
  formatBreatherTime,
  getBreatherRemainingMs,
  isBreatherComplete,
} from '../breather/breatherTimer';
import { expandPlanSets, generateSessionPlan } from '../program/programEngine';
import { buildBreatherDeltaPreview } from '../rest/deltaPreview';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { lightPalette } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference="light">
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
    battery: 'low',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 0,
    completedSets: [],
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: 0,
    restCuePlayed: false,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    ...overrides,
  });
}

describe('Pre-work set breather', () => {
  beforeEach(() => {
    resetStore();
    usePreferencesStore.setState({ preworkBreatherEnabled: true });
    jest.clearAllMocks();
  });

  it('uses a 60-second countdown and updated copy/skip helpers', () => {
    expect(BREATHER_DURATION_MS).toBe(60_000);
    expect(formatBreatherTime(60_000)).toBe('1:00');
    expect(formatBreatherTime(30_000)).toBe('0:30');
    expect(getBreatherRemainingMs(60_000, 15_000)).toBe(45_000);
    expect(isBreatherComplete(0)).toBe(true);
    expect(BREATHER_COPY).toBe(
      'Catch your breath and load up for Work set 1.'
    );
    expect(BREATHER_SKIP_LABEL).toBe('Skip to set');
  });

  it('appears after the final warm-up with 1:00 countdown and solver delta preview', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    const plan = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    const warmupCount = expandPlanSets(plan).filter(
      (set) => set.role === 'warmup'
    ).length;
    for (let index = 0; index < warmupCount; index += 1) {
      await fireEvent.press(getByTestId('done-reps-button'));
      if (index < warmupCount - 1) {
        expect(useSessionStore.getState().phase).toBe('active');
      }
    }

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(getByTestId('breather-countdown').props.children).toBe('1:00');
    expect(getByText(BREATHER_COPY)).toBeTruthy();
    expect(getByTestId('breather-card')).toBeTruthy();
    expect(
      StyleSheet.flatten(getByTestId('breather-card').props.style)
        .backgroundColor
    ).toBe(lightPalette.warningTint);

    const deltaInstruction = getByTestId('breather-delta-instruction');
    expect(deltaInstruction.props.children).toMatch(/^Next change: /);
    expect(deltaInstruction.props.children).not.toMatch(/Keep current weight/);
    expect(queryByText(/Keep current weight/)).toBeNull();

    await fireEvent.press(getByTestId('breather-skip-button'));
    expect(useSessionStore.getState().phase).toBe('active');
    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(getByText('Squat • Work set 1 of 1')).toBeTruthy();
    expect(getByText('5 reps × 70 kg')).toBeTruthy();
  });

  it('never falls back to Keep current weight in a breather delta preview', () => {
    const preview = buildBreatherDeltaPreview({
      upcomingSet: {
        liftName: 'Squat',
        role: 'work',
        ordinal: 1,
        totalInRole: 1,
        reps: 5,
      },
      setNumber: 5,
      currentWeightKg: 70,
      nextWeightKg: 70,
      currentPlatesPerSideKg: [20, 15],
    });
    expect(preview.instruction).not.toMatch(/Keep current weight/);
    expect(preview.instruction).toMatch(/^Next change: /);
  });

  it('goes straight to Work set 1 when working weight equals the bar weight', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 20 } });
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    expect(screen.getByText('Squat • Work set 1 of 1')).toBeTruthy();
    expect(screen.getByText('5 reps × 20 kg')).toBeTruthy();
    expect(screen.queryByTestId('breather-screen')).toBeNull();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
  });

  it('falls back to the standard rest timer when the breather preference is disabled', async () => {
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    const screen = await renderScreen();
    const plan = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    const warmupCount = expandPlanSets(plan).filter(
      (set) => set.role === 'warmup'
    ).length;

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    for (let index = 0; index < warmupCount; index += 1) {
      await fireEvent.press(screen.getByTestId('done-reps-button'));
    }
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(screen.queryByTestId('breather-screen')).toBeNull();

    await act(async () => {
      useSessionStore.getState().finishRest();
    });
    expect(screen.getByText('Squat • Work set 1 of 1')).toBeTruthy();
  });
});
