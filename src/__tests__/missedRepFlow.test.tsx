import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  DELOAD_MESSAGE,
  SHORT_SET_MESSAGE,
} from '../program/progression';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
} from '../storage/progressionStorage';
import {
  hydrateLedgerFromStorage,
  hydrateProgressionFromStorage,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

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
    liftWeights: {},
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    ...overrides,
  });
}

function minHeightOf(style: unknown): number | undefined {
  return StyleSheet.flatten(style as never)?.minHeight;
}

function minWidthOf(style: unknown): number | undefined {
  return StyleSheet.flatten(style as never)?.minWidth;
}

async function finishRest() {
  await act(async () => {
    useSessionStore.getState().finishRest();
  });
}

describe('Neutral missed-rep logging flow', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it('opens the neutral 1-4 rep grid, logs the short set, and shows supportive copy without banned labels', async () => {
    const { getByTestId, getByText, queryByText } = await renderScreen();

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(getByText('Squat • Warm-up • Set 1 of 1')).toBeTruthy();
    expect(queryByText(/failed|missed|stalled/i)).toBeNull();
    expect(getByTestId('hit-fewer-reps-button')).toBeTruthy();

    await fireEvent.press(getByTestId('hit-fewer-reps-button'));
    expect(getByTestId('neutral-rep-grid')).toBeTruthy();
    for (const reps of [1, 2, 3, 4]) {
      const option = getByTestId(`rep-option-${reps}`);
      expect(minHeightOf(option.props.style)).toBeGreaterThanOrEqual(48);
      expect(minWidthOf(option.props.style)).toBeGreaterThanOrEqual(48);
      expect(option).toHaveTextContent(String(reps));
    }
    expect(queryByText(/failed|missed|stalled/i)).toBeNull();

    await fireEvent.press(getByTestId('rep-option-3'));

    expect(useSessionStore.getState().completedSets[0]).toMatchObject({
      liftId: 'squat',
      role: 'warmup',
      ordinal: 1,
      reps: 3,
      targetReps: 5,
      targetWeightKg: 20,
    });
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(getByTestId('rest-timer-screen')).toBeTruthy();
    await finishRest();

    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();
    expect(getByTestId('short-set-outcome')).toBeTruthy();
    expect(getByText(SHORT_SET_MESSAGE)).toBeTruthy();
    expect(
      getByText('3 of 5 reps logged. Same weight next time.')
    ).toBeTruthy();
    expect(queryByText(/failed|missed|stalled/i)).toBeNull();
  });

  it('repeats the same working weight next session after a short set', async () => {
    const { getByTestId, getByText } = await renderScreen();

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    await finishRest();

    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();
    expect(getByText('5 reps × 70 kg')).toBeTruthy();
    await fireEvent.press(getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(getByTestId('rep-option-4'));

    expect(useSessionStore.getState().completedSets[1]).toMatchObject({
      liftId: 'squat',
      role: 'work',
      ordinal: 1,
      reps: 4,
      targetReps: 5,
      targetWeightKg: 70,
    });
    expect(useSessionStore.getState().lastSetFeedback).toMatchObject({
      actualReps: 4,
      targetReps: 5,
      message: SHORT_SET_MESSAGE,
    });
    await finishRest();
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(useSessionStore.getState().liftWeights.squat).toBeUndefined();
    expect(useSessionStore.getState().lastSession?.completedSets).toMatchObject([
      { reps: 5, targetReps: 5, targetWeightKg: 20 },
      { reps: 4, targetReps: 5, targetWeightKg: 70 },
    ]);

    await fireEvent.press(getByTestId('return-home-button'));
    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    await finishRest();

    // Next session still uses the same 70 kg working weight.
    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();
    expect(getByText('5 reps × 70 kg')).toBeTruthy();
    expect(useSessionStore.getState().liftWeights.squat).toBeUndefined();
  });

  it('triggers a 10% deload after three stalls, renders speed framing, persists it, and uses the new weight next session', async () => {
    resetStore({ battery: 'low' });

    // Complete three Low Battery sessions, each with a short top work set (3/5).
    for (let session = 1; session <= 3; session += 1) {
      useSessionStore.getState().startEmptyBar();
      useSessionStore.getState().completeCurrentSet(); // warm-up 5 reps
      useSessionStore.getState().finishRest();
      useSessionStore.getState().completeCurrentSet(3); // short work set
      expect(useSessionStore.getState().phase).toBe('banked');
      expect(useSessionStore.getState().sessionHistory).toHaveLength(session);
      if (session < 3) {
        expect(useSessionStore.getState().pendingDeloads).toEqual([]);
        expect(useSessionStore.getState().liftWeights.squat).toBeUndefined();
        useSessionStore.getState().resetToLaunch();
      }
    }

    await flushLedgerPersistence();
    await flushProgressionPersistence();

    const stateAfter = useSessionStore.getState();
    expect(stateAfter.pendingDeloads).toEqual([
      {
        liftId: 'squat',
        liftName: 'Squat',
        previousWeightKg: 70,
        newWeightKg: 62.5,
        message: DELOAD_MESSAGE,
      },
    ]);
    expect(stateAfter.liftWeights.squat).toBe(62.5);
    expect(await loadProgressionState()).toMatchObject({
      liftWeights: { squat: 62.5 },
      pendingDeloads: [{ liftId: 'squat', newWeightKg: 62.5 }],
    });

    // Banked screen renders positive speed-focused framing.
    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('deload-message-squat')).toBeTruthy();
    expect(screen.getByText(DELOAD_MESSAGE)).toBeTruthy();
    expect(screen.getByText('Squat: 70 kg → 62.5 kg')).toBeTruthy();
    expect(screen.getByText(SHORT_SET_MESSAGE)).toBeTruthy();
    expect(screen.queryByText(/failed|missed|stalled/i)).toBeNull();

    // The next session starts at the deloaded working weight.
    await fireEvent.press(screen.getByTestId('return-home-button'));
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await finishRest();
    expect(screen.getByText('Squat • Work set 1 of 1')).toBeTruthy();
    expect(screen.getByText('5 reps × 62.5 kg')).toBeTruthy();

    // Simulated restart restores the history and deloaded weight.
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    resetStore();
    await act(async () => {
      await hydrateLedgerFromStorage();
      await hydrateProgressionFromStorage();
    });
    const hydrated = useSessionStore.getState();
    expect(hydrated.sessionHistory).toHaveLength(3);
    expect(hydrated.sessionHistory[2].completedSets[1]).toMatchObject({
      liftId: 'squat',
      role: 'work',
      reps: 3,
      targetReps: 5,
      targetWeightKg: 70,
    });
    expect(hydrated.liftWeights.squat).toBe(62.5);
    // The one-time deload banner was dismissed when closing Session Complete.
    expect(hydrated.pendingDeloads).toEqual([]);
  });
});
