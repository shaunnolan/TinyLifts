import React from 'react';
import { BackHandler } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { PAUSE_WORKOUT_COPY } from '../copy/recoveryCopy';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  getCurrentPlannedSet,
  LIFT_NAMES,
} from '../program/programEngine';
import { formatRestStatusLabel } from '../copy/format';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  hydrateActiveSessionFromStorage,
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  flushActiveSessionPersistence,
  loadActiveSession,
  saveActiveSession,
} from '../storage/activeSessionStorage';
import { flushLedgerPersistence } from '../storage/ledgerStorage';
import { flushProgressionPersistence } from '../storage/progressionStorage';
import { flushRestCueNotificationQueue } from '../notifications/restCueNotification';
import { ThemeProvider } from '../theme/ThemeProvider';

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');
const DAY_MS = 86_400_000;
const liftWeights = { squat: 70 };

type BackPressHandler = () => boolean | null | undefined;
let backHandlers: BackPressHandler[] = [];

function installBackHandlerSpy() {
  backHandlers = [];
  jest
    .spyOn(BackHandler, 'addEventListener')
    .mockImplementation(((_eventName: string, handler: BackPressHandler) => {
      backHandlers.push(handler);
      return {
        remove: () => {
          backHandlers = backHandlers.filter((entry) => entry !== handler);
        },
      };
    }) as never);
}

async function pressHardwareBack(): Promise<boolean> {
  let handled = false;
  await act(async () => {
    for (let index = backHandlers.length - 1; index >= 0; index -= 1) {
      if (backHandlers[index]()) {
        handled = true;
        return;
      }
    }
  });
  return handled;
}

async function renderScreen(theme: 'light' | 'dark' = 'light') {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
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
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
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
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    ...overrides,
  });
}

function reducedPlanSets(
  battery: 'low' | 'half',
  weights: Record<string, number>
) {
  const plan = generateSessionPlan(
    'stronglifts-5x5',
    'A',
    battery,
    undefined,
    weights
  );
  return expandPlanSets(plan, weights);
}

function toCompletedSets(
  sets: ReturnType<typeof reducedPlanSets>
): CompletedSetRecord[] {
  return sets.map((set) => ({
    liftId: set.liftId,
    role: set.role,
    ordinal: set.ordinal,
    reps: set.reps,
    targetReps: set.reps,
    targetWeightKg: set.weightKg,
  }));
}

function seedReducedSessionReadyForChoice() {
  const sets = reducedPlanSets('half', liftWeights);
  const planned = toCompletedSets(sets);
  resetStore({
    phase: 'active',
    battery: 'half',
    liftWeights,
    completedSets: planned.slice(0, -1),
  });
  useSessionStore.getState().completeCurrentSet();
  expect(useSessionStore.getState().phase).toBe('batteryChoice');
  return planned;
}

async function flushAll() {
  await flushActiveSessionPersistence();
  await flushRestCueNotificationQueue();
  await flushLedgerPersistence();
  await flushProgressionPersistence();
}

describe('Integrated batteryChoice progression and recovery behavior', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    installBackHandlerSpy();
    await flushAll();
    await AsyncStorage.clear();
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: false,
    });
    resetStore();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('persists batteryChoice, resumes it fresh, handles stale Launch recovery, and clears on finish', async () => {
    const planned = seedReducedSessionReadyForChoice();
    await flushAll();
    const stored = await loadActiveSession();
    expect(stored).toMatchObject({
      phase: 'batteryChoice',
      battery: 'half',
      sessionExtended: false,
      completedSets: planned,
      restCueScheduledFor: null,
      lastSetUndo: null,
    });

    // Fresh snapshot (<24h) auto-resumes directly into the choice phase.
    resetStore();
    const resumeNow = baseTime + 60_000;
    jest.setSystemTime(resumeNow);
    const fresh = await hydrateActiveSessionFromStorage({ now: resumeNow });
    expect(fresh.status).toBe('resumed');
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    expect(useSessionStore.getState().completedSets).toMatchObject(planned);
    expect(useSessionStore.getState().sessionExtended).toBe(false);

    // Stale snapshot (>=24h) stays on Launch and can be resumed or discarded.
    const stale = {
      ...(stored as NonNullable<typeof stored>),
      lastActiveAt: baseTime - 25 * 60 * 60 * 1000,
    };
    await saveActiveSession(stale);
    await flushAll();
    resetStore();
    const staleResult = await hydrateActiveSessionFromStorage({
      now: baseTime,
    });
    expect(staleResult.status).toBe('stale');
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().savedActiveSession?.phase).toBe(
      'batteryChoice'
    );
    expect(useSessionStore.getState().resumeSavedSession()).toBe(true);
    expect(useSessionStore.getState().phase).toBe('batteryChoice');

    // Finishing the reduced session banks once and clears the snapshot.
    useSessionStore.getState().finishReducedSession();
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('banked');
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().workoutId).toBe('B');
    expect(useSessionStore.getState().sessionExtended).toBe(false);
    expect(await loadActiveSession()).toBeNull();

    await saveActiveSession(stale);
    await flushAll();
    resetStore();
    await hydrateActiveSessionFromStorage({ now: baseTime });
    useSessionStore.getState().discardActiveSession();
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().sessionsBanked).toBe(0);
    expect(useSessionStore.getState().workoutId).toBe('A');
    expect(await loadActiveSession()).toBeNull();
  });

  it('persists keepGoing extension state and resumes the remaining full-plan sets', async () => {
    seedReducedSessionReadyForChoice();
    useSessionStore.getState().keepGoing();
    await flushAll();

    const afterKeepGoing = useSessionStore.getState();
    expect(afterKeepGoing.phase).toBe('active');
    expect(afterKeepGoing.sessionExtended).toBe(true);
    expect(afterKeepGoing.battery).toBe('half');
    const plan = selectSessionPlan(afterKeepGoing);
    expect(plan.exercises.map((exercise) => exercise.workSets)).toEqual([
      5, 5, 5,
    ]);
    expect(
      getCurrentPlannedSet(
        plan,
        afterKeepGoing.completedSets,
        afterKeepGoing.liftWeights
      )
    ).toMatchObject({
      liftId: 'squat',
      role: 'work',
      ordinal: 4,
      weightKg: 70,
    });

    const stored = await loadActiveSession();
    expect(stored).toMatchObject({
      phase: 'active',
      sessionExtended: true,
      battery: 'half',
    });

    resetStore();
    const resumed = await hydrateActiveSessionFromStorage({
      now: baseTime + 5_000,
    });
    expect(resumed.status).toBe('resumed');
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.sessionExtended).toBe(true);
    expect(state.battery).toBe('half');
    expect(
      getCurrentPlannedSet(
        selectSessionPlan(state),
        state.completedSets,
        state.liftWeights
      )
    ).toMatchObject({
      liftId: 'squat',
      role: 'work',
      ordinal: 4,
    });
  });

  it('opens the Pause workout sheet on back during batteryChoice with working Save & leave and Discard', async () => {
    const planned = seedReducedSessionReadyForChoice();
    await flushAll();
    const screen = await renderScreen('light');
    expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();

    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    expect(screen.getByTestId('pause-workout-title')).toHaveTextContent(
      PAUSE_WORKOUT_COPY.title
    );
    await fireEvent.press(screen.getByTestId('pause-keep-lifting-button'));
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');

    expect(await pressHardwareBack()).toBe(true);
    await fireEvent.press(screen.getByTestId('pause-save-leave-button'));
    await flushAll();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.getByTestId('unfinished-workout-card')).toBeTruthy();
    const saved = useSessionStore.getState().savedActiveSession;
    expect(saved).toMatchObject({
      phase: 'batteryChoice',
      battery: 'half',
      sessionExtended: false,
      completedSets: planned,
      restCueScheduledFor: null,
    });
    expect(useSessionStore.getState().sessionsBanked).toBe(0);
    expect(await loadActiveSession()).toEqual(saved);

    await fireEvent.press(screen.getByTestId('unfinished-workout-resume-button'));
    await flushAll();
    expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');

    expect(await pressHardwareBack()).toBe(true);
    await fireEvent.press(screen.getByTestId('pause-discard-button'));
    await fireEvent.press(screen.getByTestId('pause-confirm-discard-button'));
    await flushAll();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().sessionsBanked).toBe(0);
    expect(useSessionStore.getState().workoutId).toBe('A');
    expect(useSessionStore.getState().sessionHistory).toEqual([]);
    expect(await loadActiveSession()).toBeNull();
  });

  it('keeps rest and transition-rest screens populated after keepGoing extends a half session', async () => {
    seedReducedSessionReadyForChoice();
    useSessionStore.getState().keepGoing();
    useSessionStore.getState().completeCurrentSet(5);
    expect(useSessionStore.getState().phase).toBe('rest');

    const screen = await renderScreen('light');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(
      screen.getAllByText(formatRestStatusLabel(LIFT_NAMES.squat)).length
    ).toBeGreaterThan(0);

    await act(async () => {
      useSessionStore.getState().finishRest();
    });
    expect(useSessionStore.getState().phase).toBe('active');
    expect(
      getCurrentPlannedSet(
        selectSessionPlan(useSessionStore.getState()),
        useSessionStore.getState().completedSets,
        useSessionStore.getState().liftWeights
      )
    ).toMatchObject({ liftId: 'squat', role: 'work', ordinal: 5 });
    await act(async () => {
      useSessionStore.getState().completeCurrentSet(5);
      useSessionStore.getState().continueStationShift();
    });
    expect(useSessionStore.getState().phase).toBe('breather');

    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(screen.getByTestId('breather-countdown')).toBeTruthy();
    expect(
      screen.getAllByText(formatRestStatusLabel(LIFT_NAMES['bench-press']))
        .length
    ).toBeGreaterThan(0);
  });

  it('keeps the rest timer populated after keepGoing extends a low session', async () => {
    const sets = reducedPlanSets('low', liftWeights);
    const planned = toCompletedSets(sets);
    resetStore({
      phase: 'active',
      battery: 'low',
      liftWeights,
      completedSets: planned.slice(0, -1),
    });
    useSessionStore.getState().completeCurrentSet(5);
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    useSessionStore.getState().keepGoing();
    expect(
      getCurrentPlannedSet(
        selectSessionPlan(useSessionStore.getState()),
        useSessionStore.getState().completedSets,
        useSessionStore.getState().liftWeights
      )
    ).toMatchObject({ liftId: 'squat', role: 'work', ordinal: 2 });
    useSessionStore.getState().completeCurrentSet(5);
    expect(useSessionStore.getState().phase).toBe('rest');

    const screen = await renderScreen('light');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(screen.getByTestId('rest-timer-display')).toBeTruthy();
    expect(
      screen.getAllByText(formatRestStatusLabel(LIFT_NAMES.squat)).length
    ).toBeGreaterThan(0);
  });
});
