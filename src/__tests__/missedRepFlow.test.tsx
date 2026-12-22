import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  expandPlanSets,
  generateSessionPlan,
  generateWarmupRamp,
} from '../program/programEngine';
import {
  DELOAD_MESSAGE,
  formatVaultMissedRepAffirmation,
  REST_MISSED_REP_HEADLINE,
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
import { lightPalette } from '../theme/tokens';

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

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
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

async function finishRemainingWarmups(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  const state = useSessionStore.getState();
  const plan = generateSessionPlan(
    state.programId,
    state.workoutId,
    state.battery
  );
  const warmupTotal = expandPlanSets(plan, state.liftWeights).filter(
    (set) => set.role === 'warmup'
  ).length;
  const warmupDone = state.completedSets.filter(
    (set) => set.role === 'warmup'
  ).length;
  const remaining = Math.max(0, warmupTotal - warmupDone);
  for (let index = 0; index < remaining; index += 1) {
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    const phase = useSessionStore.getState().phase;
    if (phase === 'rest') {
      await finishRest();
    } else if (phase === 'breather') {
      await act(async () => {
        useSessionStore.getState().skipBreather();
      });
    }
  }
}

describe('Neutral missed-rep logging flow', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it('shows only Done and a quiet exit link on warm-up sets and blocks warm-up missed-rep state', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(getByText('Squat • Warm-up • Set 1 of 4')).toBeTruthy();

    expect(getByTestId('done-reps-button')).toHaveTextContent('Done');
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(queryByTestId('neutral-rep-grid')).toBeNull();

    const exitLink = getByTestId('bank-today-button');
    expect(exitLink).toHaveTextContent('Bank today & head home');
    const exitStyle = flattenedStyle(exitLink);
    expect(exitStyle.minHeight).toBeGreaterThanOrEqual(44);
    expect(exitStyle.minHeight).toBeLessThanOrEqual(48);
    expect(exitStyle.borderWidth).toBeUndefined();
    expect(exitStyle.backgroundColor).toBeUndefined();
    expect(
      flattenedStyle(getByText('Bank today & head home')).color
    ).toBe(lightPalette.inkSecondary);

    // Even a direct short-rep call on a warm-up set cannot log a missed set.
    await act(async () => {
      useSessionStore.getState().completeCurrentSet(3);
    });
    expect(useSessionStore.getState().completedSets[0]).toMatchObject({
      role: 'warmup',
      reps: 5,
      targetReps: 5,
    });
    expect(useSessionStore.getState().lastSetFeedback).toBeNull();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(getByText('Squat • Warm-up • Set 2 of 4')).toBeTruthy();
    expect(queryByTestId('short-set-outcome')).toBeNull();
  });

  it('uses a 3-tier work-set footer, shows the calm notice only during rest, and clears it on finish or skip', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId, queryByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByText('Squat • Warm-up • Set 2 of 4')).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    await finishRemainingWarmups(screen);

    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();
    expect(queryByText(/failed|missed|stalled/i)).toBeNull();

    // Tier 1: primary Done.
    const doneButton = getByTestId('done-reps-button');
    expect(doneButton).toHaveTextContent('Done — 5 reps');
    expect(flattenedStyle(doneButton).backgroundColor).toBe(
      lightPalette.accentPrimary
    );
    expect(flattenedStyle(doneButton).minHeight).toBeGreaterThanOrEqual(52);

    // Tier 2: neutral outline Hit fewer button.
    const fewerButton = getByTestId('hit-fewer-reps-button');
    expect(fewerButton).toHaveTextContent('Hit fewer than 5 reps');
    expect(flattenedStyle(fewerButton).backgroundColor).toBe(lightPalette.card);
    expect(flattenedStyle(fewerButton).borderColor).toBe(lightPalette.border);
    expect(flattenedStyle(fewerButton).borderWidth).toBe(1);
    expect(flattenedStyle(fewerButton).minHeight).toBe(48);
    expect(
      flattenedStyle(getByText('Hit fewer than 5 reps')).color
    ).toBe(lightPalette.inkSecondary);

    // Tier 3: centered borderless exit link.
    const exitLink = getByTestId('bank-today-button');
    expect(flattenedStyle(exitLink).minHeight).toBeGreaterThanOrEqual(44);
    expect(flattenedStyle(exitLink).minHeight).toBeLessThanOrEqual(48);
    expect(flattenedStyle(exitLink).borderWidth).toBeUndefined();
    expect(flattenedStyle(exitLink).backgroundColor).toBeUndefined();
    expect(
      flattenedStyle(getByText('Bank today & head home')).color
    ).toBe(lightPalette.inkSecondary);

    await fireEvent.press(fewerButton);
    expect(getByTestId('neutral-rep-grid')).toBeTruthy();
    for (const reps of [1, 2, 3, 4]) {
      const option = getByTestId(`rep-option-${reps}`);
      expect(minHeightOf(option.props.style)).toBeGreaterThanOrEqual(48);
      expect(minWidthOf(option.props.style)).toBeGreaterThanOrEqual(48);
      expect(option).toHaveTextContent(String(reps));
    }
    expect(queryByText(/failed|missed|stalled/i)).toBeNull();

    await fireEvent.press(getByTestId('rep-option-3'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(getByTestId('rest-missed-rep-notice')).toBeTruthy();
    expect(getByText(REST_MISSED_REP_HEADLINE)).toBeTruthy();
    expect(
      getByText('3 of 5 reps logged. Same weight next time.')
    ).toBeTruthy();
    expect(queryByText(/failed|missed|stalled/i)).toBeNull();
    const notice = getByTestId('rest-missed-rep-notice');
    expect(flattenedStyle(notice).backgroundColor).toBe(
      lightPalette.surfaceTint
    );
    expect(flattenedStyle(notice).borderColor).toBe(lightPalette.border);

    // Finishing rest clears the notice before rendering the next active set.
    await finishRest();
    expect(getByText('Squat • Work set 2 of 5')).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(queryByTestId('short-set-outcome')).toBeNull();
    expect(useSessionStore.getState().lastSetFeedback).toBeNull();

    // Skipping rest clears the transient notice immediately as well.
    await fireEvent.press(getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(getByTestId('rep-option-4'));
    expect(getByTestId('rest-missed-rep-notice')).toBeTruthy();
    await fireEvent.press(getByTestId('rest-skip-button'));
    expect(getByText('Squat • Work set 3 of 5')).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(queryByTestId('short-set-outcome')).toBeNull();
    expect(useSessionStore.getState().lastSetFeedback).toBeNull();
  });

  it('repeats the same working weight next session and uses end-of-session copy in the vault affirmation', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await finishRemainingWarmups(screen);

    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();
    expect(getByText('5 reps × 70 kg')).toBeTruthy();
    await fireEvent.press(getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(getByTestId('rep-option-4'));
    expect(useSessionStore.getState().lastSetFeedback).toMatchObject({
      role: 'work',
      actualReps: 4,
      targetReps: 5,
      message: REST_MISSED_REP_HEADLINE,
    });
    await finishRest();
    expect(queryByTestId('short-set-outcome')).toBeNull();
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(queryByTestId('short-set-outcome')).toBeNull();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(getByTestId('hero-session-summary')).toHaveTextContent(
      'Squat • 5 sets · 19 reps @ 20 kg'
    );
    expect(getByTestId('affirmation-text')).toHaveTextContent(
      formatVaultMissedRepAffirmation({ reps: 4, targetReps: 5 })
    );
    expect(useSessionStore.getState().liftWeights.squat).toBeUndefined();
    expect(useSessionStore.getState().lastSession?.completedSets).toMatchObject([
      { role: 'warmup', ordinal: 1, reps: 5, targetReps: 5, targetWeightKg: 20 },
      { role: 'warmup', ordinal: 2, reps: 5, targetReps: 5, targetWeightKg: 35 },
      { role: 'warmup', ordinal: 3, reps: 3, targetReps: 3, targetWeightKg: 50 },
      { role: 'warmup', ordinal: 4, reps: 2, targetReps: 2, targetWeightKg: 60 },
      { role: 'work', ordinal: 1, reps: 4, targetReps: 5, targetWeightKg: 70 },
    ]);

    await fireEvent.press(getByTestId('return-home-button'));
    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await finishRemainingWarmups(screen);

    // Next session still uses the same 70 kg working weight.
    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();
    expect(getByText('5 reps × 70 kg')).toBeTruthy();
    expect(useSessionStore.getState().liftWeights.squat).toBeUndefined();
  });

  it('formats uneven rep counts on the vault hero without slash fractions and removes the standalone banner', async () => {
    resetStore({
      phase: 'banked',
      battery: 'low',
      targetWeightKg: 20,
      sessionsBanked: 1,
      lifetimeBankKg: 60,
      completedSets: [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 1,
          targetReps: 5,
          targetWeightKg: 20,
        },
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 2,
          reps: 2,
          targetReps: 5,
          targetWeightKg: 20,
        },
      ],
    });

    const screen = await renderScreen('dark');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('hero-session-summary')).toHaveTextContent(
      'Squat • 2 sets · 3 reps @ 20 kg'
    );
    expect(screen.queryByText(/1\/2/)).toBeNull();
    expect(screen.queryByTestId('short-set-outcome')).toBeNull();
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      'Gravity won a rep today — 2 of 5 logged. Same weight next time; bank it and recover.'
    );
    expect(screen.queryByText(/rest up/i)).toBeNull();
  });

  it('triggers a 10% deload after three stalls, renders speed framing, persists it, and uses the new weight next session', async () => {
    resetStore({ battery: 'low' });

    // Complete three Low Battery sessions, each with a short top work set (3/5).
    for (let session = 1; session <= 3; session += 1) {
      useSessionStore.getState().startEmptyBar();
      const warmupCount = generateWarmupRamp(70).length;
      for (let ordinal = 0; ordinal < warmupCount; ordinal += 1) {
        useSessionStore.getState().completeCurrentSet();
        if (useSessionStore.getState().phase === 'breather') {
          useSessionStore.getState().skipBreather();
        }
        if (useSessionStore.getState().phase === 'rest') {
          useSessionStore.getState().finishRest();
        }
      }
      expect(useSessionStore.getState().phase).toBe('active');
      useSessionStore.getState().completeCurrentSet(3); // short work set
      expect(useSessionStore.getState().phase).toBe('banked');
      expect(useSessionStore.getState().sessionHistory).toHaveLength(session);
      expect(useSessionStore.getState().lastSetFeedback).toBeNull();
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

    // Banked screen renders positive speed-focused framing and vault copy.
    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('deload-message-squat')).toBeTruthy();
    expect(screen.getByText(DELOAD_MESSAGE)).toBeTruthy();
    expect(screen.getByText('Squat: 70 kg → 62.5 kg')).toBeTruthy();
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      'Gravity won a rep today — 3 of 5 logged. Same weight next time; bank it and recover.'
    );
    expect(screen.queryByTestId('short-set-outcome')).toBeNull();
    expect(screen.queryByText(/failed|missed|stalled/i)).toBeNull();

    // The next session starts at the deloaded working weight.
    await fireEvent.press(screen.getByTestId('return-home-button'));
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await finishRemainingWarmups(screen);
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
    expect(hydrated.sessionHistory[2].completedSets[4]).toMatchObject({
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
