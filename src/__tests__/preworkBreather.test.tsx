import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  BREATHER_DURATION_MS,
  formatBreatherTime,
  getBreatherRemainingMs,
  isBreatherComplete,
} from '../breather/breatherTimer';
import {
  formatActiveSetPill,
  formatDeltaInstruction,
  formatKeepCurrentWeightInstruction,
  formatSetPrescription,
  NEXT_CHANGE_PREFIX,
} from '../copy/format';
import { BREATHER_COPY, BREATHER_SKIP_LABEL } from '../copy/restCopy';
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

const workSetOne = {
  role: 'work' as const,
  ordinal: 1,
  totalInRole: 1,
};

describe('Pre-work set breather', () => {
  beforeEach(() => {
    resetStore();
    usePreferencesStore.setState({ preworkBreatherEnabled: true });
    jest.clearAllMocks();
  });

  it('uses a 60-second countdown and time helpers', () => {
    expect(BREATHER_DURATION_MS).toBe(60_000);
    expect(formatBreatherTime(60_000)).toBe('1:00');
    expect(formatBreatherTime(30_000)).toBe('0:30');
    expect(getBreatherRemainingMs(60_000, 15_000)).toBe(45_000);
    expect(isBreatherComplete(0)).toBe(true);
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
    expect(getByText(BREATHER_SKIP_LABEL)).toBeTruthy();
    expect(getByTestId('breather-card')).toBeTruthy();
    expect(
      StyleSheet.flatten(getByTestId('breather-card').props.style)
        .backgroundColor
    ).toBe(lightPalette.warningTint);

    const deltaInstruction = getByTestId('breather-delta-instruction');
    const keepFallback = formatKeepCurrentWeightInstruction(warmupCount + 1);
    expect(String(deltaInstruction.props.children)).toContain(
      NEXT_CHANGE_PREFIX
    );
    expect(String(deltaInstruction.props.children)).not.toContain(keepFallback);
    expect(queryByText(keepFallback)).toBeNull();

    await fireEvent.press(getByTestId('breather-skip-button'));
    expect(useSessionStore.getState().phase).toBe('active');
    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(getByText(formatActiveSetPill('Squat', workSetOne))).toBeTruthy();
    expect(getByText(formatSetPrescription(5, 70))).toBeTruthy();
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
      currentPlatesPerSideKg: [20, 5],
    });
    expect(preview.change).toBe('increase');
    expect(preview.instruction).toBe(
      formatDeltaInstruction({ change: 'increase', addPerSideKg: 0 })
    );
    expect(preview.instruction).not.toBe(formatKeepCurrentWeightInstruction(5));
  });

  it('goes straight to Work set 1 when working weight equals the bar weight', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 20 } });
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    expect(
      screen.getByText(formatActiveSetPill('Squat', workSetOne))
    ).toBeTruthy();
    expect(screen.getByText(formatSetPrescription(5, 20))).toBeTruthy();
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
    expect(
      screen.getByText(formatActiveSetPill('Squat', workSetOne))
    ).toBeTruthy();
  });
});
