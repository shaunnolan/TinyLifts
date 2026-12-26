import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  REST_CUE_NOTIFICATION_IDENTIFIER,
  flushRestCueNotificationQueue,
} from '../notifications/restCueNotification';
import { getCurrentPlannedSet } from '../program/programEngine';
import { REST_DURATION_MS } from '../rest/restTimer';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  resolveSessionBackDecision,
  selectSessionPlan,
  selectSessionStateForWidget,
  selectUnfinishedWorkoutSession,
  useSessionStore,
} from '../store/sessionStore';
import {
  clearActiveSessionStorage,
  flushActiveSessionPersistence,
  loadActiveSession,
} from '../storage/activeSessionStorage';
import { flushLedgerPersistence } from '../storage/ledgerStorage';
import { flushProgressionPersistence } from '../storage/progressionStorage';
import {
  buildDefaultWidgetSnapshot,
  buildWidgetSnapshot,
  formatWidgetNextAction,
} from '../widget/widgetNextAction';

const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);
const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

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
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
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

function currentPlannedSet() {
  const state = useSessionStore.getState();
  return getCurrentPlannedSet(
    selectSessionPlan(state),
    state.completedSets,
    state.liftWeights
  );
}

function advanceToWorkSetOneActive() {
  for (let guard = 0; guard < 80; guard += 1) {
    const state = useSessionStore.getState();
    if (state.phase === 'rest') {
      state.finishRest();
      continue;
    }
    if (state.phase === 'breather') {
      state.skipBreather();
      continue;
    }
    if (state.phase !== 'active') {
      break;
    }
    const current = currentPlannedSet();
    if (!current) {
      break;
    }
    if (current.role === 'work') {
      return current;
    }
    state.completeCurrentSet();
  }
  throw new Error('Could not reach Work set 1');
}

async function flushAll() {
  await flushActiveSessionPersistence();
  await flushRestCueNotificationQueue();
  await flushProgressionPersistence();
  await flushLedgerPersistence();
}

describe('Back-button decision matrix and safe-exit store actions', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    await flushAll();
    await AsyncStorage.clear();
    await clearActiveSessionStorage();
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: true,
    });
    resetStore();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('maps every phase to the intended back decision', () => {
    const set = (completedSets: number) =>
      Array.from({ length: completedSets }, (_, index) => ({
        liftId: 'squat' as const,
        role: 'warmup' as const,
        ordinal: index + 1,
        reps: 5,
      }));

    expect(
      resolveSessionBackDecision({ phase: 'launch', completedSets: [] })
    ).toEqual({ kind: 'none' });
    expect(
      resolveSessionBackDecision({ phase: 'active', completedSets: [] })
    ).toEqual({ kind: 'exit-to-launch' });
    expect(
      resolveSessionBackDecision({ phase: 'active', completedSets: set(1) })
    ).toEqual({ kind: 'pause-sheet' });
    expect(
      resolveSessionBackDecision({ phase: 'breather', completedSets: set(1) })
    ).toEqual({ kind: 'pause-sheet' });
    expect(
      resolveSessionBackDecision({ phase: 'rest', completedSets: set(1) })
    ).toEqual({ kind: 'pause-sheet' });
    expect(
      resolveSessionBackDecision({
        phase: 'stationShift',
        completedSets: set(1),
      })
    ).toEqual({ kind: 'pause-sheet' });
    expect(
      resolveSessionBackDecision({
        phase: 'batteryChoice',
        completedSets: set(1),
      })
    ).toEqual({ kind: 'pause-sheet' });
    expect(
      resolveSessionBackDecision({ phase: 'banked', completedSets: set(2) })
    ).toEqual({ kind: 'finish-session-complete' });
  });

  it('exits Screen 2 with 0 logged sets straight to Launch without recording or advancing', async () => {
    useSessionStore.getState().startEmptyBar();
    await flushAll();
    expect(await loadActiveSession()).not.toBeNull();
    mockedCancel.mockClear();

    useSessionStore.getState().discardActiveSession();
    await flushAll();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.completedSets).toEqual([]);
    expect(state.lastSetUndo).toBeNull();
    expect(state.savedActiveSession).toBeNull();
    expect(state.workoutId).toBe('A');
    expect(state.sessionsBanked).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.lastSession).toBeNull();
    expect(state.liftWeights).toEqual({});
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      buildWidgetSnapshot(
        selectSessionStateForWidget(useSessionStore.getState())
      ).nextLabel
    ).toBe(buildDefaultWidgetSnapshot().nextLabel);
  });

  it('saves and leaves an active session with logged sets, then resumes it exactly', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    const beforeLeave = useSessionStore.getState();
    expect(beforeLeave.completedSets).toHaveLength(1);
    expect(beforeLeave.phase).toBe('active');
    const completedBefore = beforeLeave.completedSets;
    const platesBefore = beforeLeave.loadedPlatesPerSideKg;
    mockedCancel.mockClear();

    useSessionStore.getState().saveAndLeaveSession();
    await flushAll();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.completedSets).toEqual([]);
    expect(state.loadedPlatesPerSideKg).toEqual([]);
    expect(state.workoutId).toBe('A');
    expect(state.sessionsBanked).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.lastSession).toBeNull();
    const saved = selectUnfinishedWorkoutSession(state);
    expect(saved).toMatchObject({
      phase: 'active',
      completedSets: completedBefore,
      loadedPlatesPerSideKg: platesBefore,
    });
    expect(await loadActiveSession()).toEqual(saved);
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      buildWidgetSnapshot(
        selectSessionStateForWidget(useSessionStore.getState())
      ).nextLabel
    ).toBe(formatWidgetNextAction('Squat', 5, 30, false));

    expect(useSessionStore.getState().resumeSavedSession()).toBe(true);
    await flushAll();
    state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.completedSets).toEqual(completedBefore);
    expect(state.loadedPlatesPerSideKg).toEqual(platesBefore);
    expect(state.savedActiveSession).toBeNull();
    expect(
      buildWidgetSnapshot(selectSessionStateForWidget(state)).nextLabel
    ).toBe(formatWidgetNextAction('Squat', 5, 40, false));
  });

  it('discards an active or resting session without touching history, volume, weights, or rotation', async () => {
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    resetStore({ battery: 'half', liftWeights: { squat: 72.5 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().completeCurrentSet();
    await flushAll();
    mockedCancel.mockClear();

    useSessionStore.getState().discardActiveSession();
    await flushAll();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.completedSets).toEqual([]);
    expect(state.sessionsBanked).toBe(0);
    expect(state.lifetimeBankKg).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.lastSession).toBeNull();
    expect(state.workoutId).toBe('A');
    expect(state.liftWeights).toEqual({ squat: 72.5 });
    expect(state.savedActiveSession).toBeNull();
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      buildWidgetSnapshot(
        selectSessionStateForWidget(useSessionStore.getState())
      ).nextLabel
    ).toBe(formatWidgetNextAction('Squat', 5, 30, false));

    // Discard from a resting state clears timers/feedback/undo/cues too.
    resetStore({ battery: 'half' });
    useSessionStore.getState().startEmptyBar();
    advanceToWorkSetOneActive();
    useSessionStore.getState().completeCurrentSet(3);
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(useSessionStore.getState().lastSetFeedback).not.toBeNull();
    expect(useSessionStore.getState().lastSetUndo).not.toBeNull();
    const restTargetAt = useSessionStore.getState().restEndsAt;
    useSessionStore
      .getState()
      .markRestCueScheduled((restTargetAt ?? 0) - 30_000);
    await flushAll();
    mockedCancel.mockClear();

    useSessionStore.getState().discardActiveSession();
    await flushAll();
    state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.completedSets).toEqual([]);
    expect(state.restEndsAt).toBeNull();
    expect(state.breatherEndsAt).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(state.restCueScheduledFor).toBeNull();
    expect(state.lastSetFeedback).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(state.sessionsBanked).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.workoutId).toBe('A');
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
  });

  it('matches Done from Screen 5: flushes effort/note and closes idempotently with no guard sheet', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().bankSession();
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('banked');
    useSessionStore.getState().setEffort('grind');
    useSessionStore.getState().setSessionNote('Tough but done');
    await flushAll();

    useSessionStore.getState().completeSessionAndReturnToLaunch();
    await flushAll();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.savedActiveSession).toBeNull();
    expect(state.workoutId).toBe('B');
    expect(state.sessionsBanked).toBe(1);
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Tough but done',
    });
    expect(await loadActiveSession()).toBeNull();

    useSessionStore.getState().completeSessionAndReturnToLaunch();
    await flushAll();
    state = useSessionStore.getState();
    expect(state.workoutId).toBe('B');
    expect(state.sessionsBanked).toBe(1);
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Tough but done',
    });
  });

  it('ignores safe-exit actions when there is no active or saved session', async () => {
    resetStore();
    useSessionStore.getState().saveAndLeaveSession();
    useSessionStore.getState().discardActiveSession();
    useSessionStore.getState().completeSessionAndReturnToLaunch();
    expect(useSessionStore.getState().resumeSavedSession()).toBe(false);
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().savedActiveSession).toBeNull();

    resetStore({ phase: 'breather' });
    useSessionStore.getState().completeSessionAndReturnToLaunch();
    expect(useSessionStore.getState().phase).toBe('breather');
  });
});
