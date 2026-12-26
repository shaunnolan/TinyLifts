import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { DOPAMINE_SNACKS } from '../ledger/dopamineSnacks';
import { buildNextUp, DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  formatActiveSetPill,
  formatProgramWorkoutPill,
  formatSessionCompletePill,
  formatVolumeDeltaKg,
} from '../copy/format';
import { HERO_SUMMARY_COPY } from '../copy/ledgerCopy';
import { SESSION_COMPLETE_COPY } from '../copy/sessionCompleteCopy';
import {
  BATTERY_META,
  LIFT_NAMES,
  PROGRAMS,
} from '../program/programEngine';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
  loadLifetimeLedger,
} from '../storage/ledgerStorage';
import { clearProgressionStorage } from '../storage/progressionStorage';
import {
  hydrateLedgerFromStorage,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';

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
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: {},
    stallCounts: {},
    sessionExtended: false,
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
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

async function finishRest() {
  await act(async () => {
    useSessionStore.getState().finishRest();
  });
}

function heroWarmupOnlySummary(sets: number, totalReps: number): string {
  return `${sets} ${
    sets === 1
      ? HERO_SUMMARY_COPY.warmupSetSingular
      : HERO_SUMMARY_COPY.warmupSetPlural
  }${HERO_SUMMARY_COPY.setsSeparator}${totalReps} ${
    totalReps === 1
      ? HERO_SUMMARY_COPY.repSingular
      : HERO_SUMMARY_COPY.repPlural
  }`;
}

describe('Bank today routing and workout rotation', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it('returns quietly to Launch when exiting with zero logged sets', async () => {
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('bank-today-button'));

    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.queryByTestId('banked-screen')).toBeNull();
    const state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.workoutId).toBe('A');
    expect(state.sessionsBanked).toBe(0);
    expect(state.completedSets).toEqual([]);
    expect(state.lastSession).toBeNull();
    expect(state.sessionHistory).toEqual([]);
  });

  it('banks a Low Battery warm-up-only session into Screen 5, advances Workout A to B once, and persists effort/note without duplicating', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    const screen = await renderScreen();
    const expectedNextUpLabel = buildNextUp(
      'stronglifts-5x5',
      'A',
      undefined,
      undefined,
      20,
      { liftWeights: { squat: 70 } }
    ).label;

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'warmup',
          ordinal: 2,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('bank-today-button'));

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(
      screen.getByText(formatSessionCompletePill(BATTERY_META.low.label, 'A'))
    ).toBeTruthy();
    expect(screen.getByTestId('next-up-label')).toHaveTextContent(
      expectedNextUpLabel
    );
    expect(screen.getByTestId('forward-momentum-subtext')).toHaveTextContent(
      /\S/
    );
    expect(screen.getByTestId('hero-lift-row-squat')).toBeTruthy();
    expect(screen.getByTestId('hero-lift-name-squat')).toHaveTextContent(
      'Squat'
    );
    const warmupSummary = screen.getByTestId('hero-lift-summary-squat');
    expect(warmupSummary).toHaveTextContent(heroWarmupOnlySummary(1, 5));
    expect(warmupSummary).not.toHaveTextContent('•');
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(150)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
    expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.warmupLabel
    );
    expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
    expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
    const displayedIndex =
      useSessionStore.getState().lastSession?.affirmationIndex;
    expect(displayedIndex).toBeGreaterThanOrEqual(0);
    expect(displayedIndex).toBeLessThan(DOPAMINE_SNACKS.length);
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      DOPAMINE_SNACKS[displayedIndex ?? 0]
    );
    expect(screen.queryByText(/Gravity won|Same weight next time/i)).toBeNull();
    for (const effort of ['easy', 'solid', 'grind'] as const) {
      expect(
        screen.getByTestId(`effort-chip-${effort}`).props.accessibilityState
      ).toMatchObject({ selected: false });
    }

    const banked = useSessionStore.getState();
    expect(banked.phase).toBe('banked');
    expect(banked.workoutId).toBe('B');
    expect(banked.sessionsBanked).toBe(1);
    expect(banked.lifetimeBankKg).toBe(150);
    expect(banked.sessionHistory).toHaveLength(1);
    expect(banked.liftWeights).toEqual({ squat: 70 });
    expect(banked.pendingDeloads).toEqual([]);
    expect(banked.lastSetFeedback).toBeNull();
    expect(banked.lastSession).toMatchObject({
      workoutId: 'A',
      nextUpWorkoutId: 'B',
      nextUpLabel: expectedNextUpLabel,
      affirmationIndex: displayedIndex,
      completedSets: [
        {
          liftId: 'squat',
          role: 'warmup',
          ordinal: 1,
          reps: 5,
          targetReps: 5,
        },
      ],
    });

    await fireEvent.press(screen.getByTestId('effort-chip-grind'));
    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Warm-up only'
    );
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'grind',
      note: 'Warm-up only',
    });
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('return-home-button'));
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatProgramWorkoutPill(PROGRAMS['stronglifts-5x5'].name, 'B')
      )
    ).toBeTruthy();
    const afterClose = useSessionStore.getState();
    expect(afterClose.phase).toBe('launch');
    expect(afterClose.workoutId).toBe('B');
    expect(afterClose.sessionsBanked).toBe(1);
    expect(afterClose.sessionHistory).toHaveLength(1);
    expect(afterClose.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Warm-up only',
    });

    await flushLedgerPersistence();
    const stored = await loadLifetimeLedger();
    expect(stored?.sessionsBanked).toBe(1);
    expect(stored?.sessionHistory).toHaveLength(1);
    expect(stored?.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Warm-up only',
    });

    resetStore();
    await hydrateLedgerFromStorage();
    const hydrated = useSessionStore.getState();
    expect(hydrated.sessionsBanked).toBe(1);
    expect(hydrated.sessionHistory).toHaveLength(1);
    expect(hydrated.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Warm-up only',
    });
  });

  it('cycles workout rotation across warm-up-only sessions without touching weights or stall counts', () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });

    for (let session = 1; session <= 3; session += 1) {
      useSessionStore.getState().startEmptyBar();
      useSessionStore.getState().completeCurrentSet(); // warm-up only
      expect(useSessionStore.getState().phase).toBe('active');
      useSessionStore.getState().bankSession();
      const state = useSessionStore.getState();
      expect(state.phase).toBe('banked');
      expect(state.sessionHistory).toHaveLength(session);
      expect(state.liftWeights).toEqual({ squat: 70 });
      expect(state.pendingDeloads).toEqual([]);
      expect(state.workoutId).toBe(session % 2 === 1 ? 'B' : 'A');
      useSessionStore.getState().resetToLaunch();
      expect(useSessionStore.getState().workoutId).toBe(
        session % 2 === 1 ? 'B' : 'A'
      );
    }
  });

  it('advances rotation once when finishing the reduced-session batteryChoice', async () => {
    resetStore({ battery: 'low' });
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'work',
          ordinal: 1,
          totalInRole: 1,
        })
      )
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('done-reps-button'));

    // Low battery never auto-banks: explicit finish from the choice screen.
    expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(0);
    expect(useSessionStore.getState().workoutId).toBe('A');
    await fireEvent.press(screen.getByTestId('battery-choice-finish-button'));

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().workoutId).toBe('B');
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('return-home-button'));
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatProgramWorkoutPill(PROGRAMS['stronglifts-5x5'].name, 'B')
      )
    ).toBeTruthy();
    expect(useSessionStore.getState().workoutId).toBe('B');
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
  });
});
