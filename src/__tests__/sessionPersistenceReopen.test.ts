import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as ExpoAudio from 'expo-audio';
import { Vibration } from 'react-native';
import {
  ACTIVE_SESSION_FRESH_MS,
  buildActiveSessionSnapshot,
  PersistedActiveSession,
} from '../session/activeSession';
import {
  REST_CUE_NOTIFICATION_IDENTIFIER,
  flushRestCueNotificationQueue,
} from '../notifications/restCueNotification';
import { getRestRemainingMs, REST_DURATION_MS } from '../rest/restTimer';
import { REST_MISSED_REP_HEADLINE } from '../copy/progressionCopy';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import { getCurrentPlannedSet } from '../program/programEngine';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  hydrateActiveSessionFromStorage,
  selectSessionPlan,
  selectSessionStateForWidget,
  selectUnfinishedWorkoutSession,
  useSessionStore,
} from '../store/sessionStore';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  clearActiveSessionStorage,
  flushActiveSessionPersistence,
  loadActiveSession,
  saveActiveSession,
} from '../storage/activeSessionStorage';
import {
  flushLedgerPersistence,
  loadLifetimeLedger,
} from '../storage/ledgerStorage';
import { flushProgressionPersistence } from '../storage/progressionStorage';
import {
  buildDefaultWidgetSnapshot,
  buildWidgetSnapshot,
  formatWidgetNextAction,
} from '../widget/widgetNextAction';

const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;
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
    if (state.phase === 'stationShift') {
      state.continueStationShift();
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

describe('Active session persistence and reopen behavior', () => {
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
    jest.restoreAllMocks();
  });

  it('persists after start, every set, phase transitions, +30s, Skip rest, single-lift adjust, Save & leave, and clears on Discard/Screen 5', async () => {
    resetStore({ battery: 'half', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    await flushAll();
    let snap = await loadActiveSession();
    expect(snap).toMatchObject({
      phase: 'active',
      completedSets: [],
      lastActiveAt: baseTime,
      restEndsAt: null,
      breatherEndsAt: null,
      lastSetUndo: null,
    });

    let persistedSets = 0;
    for (let guard = 0; guard < 20; guard += 1) {
      const state = useSessionStore.getState();
      if (state.phase === 'rest') {
        state.finishRest();
        await flushAll();
        snap = await loadActiveSession();
        expect(snap?.phase).toBe('active');
        expect(snap?.restEndsAt).toBeNull();
        continue;
      }
      if (state.phase === 'breather') {
        break;
      }
      if (state.phase !== 'active') {
        break;
      }
      state.completeCurrentSet();
      persistedSets += 1;
      await flushAll();
      snap = await loadActiveSession();
      expect(snap?.completedSets).toHaveLength(persistedSets);
      if (useSessionStore.getState().phase === 'breather') {
        break;
      }
    }

    snap = await loadActiveSession();
    expect(snap?.phase).toBe('breather');
    expect(snap?.breatherEndsAt).toBe(baseTime + 60_000);
    expect(snap?.lastSetUndo?.context).toBe('breather');
    expect(snap?.completedSets).toHaveLength(persistedSets);

    useSessionStore.getState().skipBreather();
    await flushAll();
    snap = await loadActiveSession();
    expect(snap?.phase).toBe('active');
    expect(snap?.breatherEndsAt).toBeNull();
    expect(snap?.lastSetUndo).toBeNull();
    expect(snap?.loadedPlatesPerSideKg).toEqual([25]);

    useSessionStore.getState().completeCurrentSet(5);
    await flushAll();
    snap = await loadActiveSession();
    expect(snap?.phase).toBe('rest');
    expect(snap?.restEndsAt).toBe(baseTime + REST_DURATION_MS);
    expect(snap?.lastSetUndo?.context).toBe('rest');
    expect(snap?.completedSets).toHaveLength(persistedSets + 1);

    jest.setSystemTime(baseTime + 10_000);
    useSessionStore.getState().extendRest();
    await flushAll();
    snap = await loadActiveSession();
    expect(snap?.restEndsAt).toBe(baseTime + REST_DURATION_MS + 30_000);
    expect(snap?.restDurationMs).toBe(REST_DURATION_MS + 30_000);
    expect(snap?.lastActiveAt).toBe(baseTime + 10_000);

    useSessionStore.getState().skipRest();
    await flushAll();
    snap = await loadActiveSession();
    expect(snap?.phase).toBe('active');
    expect(snap?.restEndsAt).toBeNull();
    expect(snap?.lastSetFeedback).toBeNull();

    useSessionStore.getState().applyWeightAdjustments({ squat: 72.5 });
    await flushAll();
    snap = await loadActiveSession();
    expect(snap?.liftWeights).toEqual({ squat: 72.5 });

    useSessionStore.getState().saveAndLeaveSession();
    await flushAll();
    const saved = useSessionStore.getState().savedActiveSession;
    expect(saved).not.toBeNull();
    expect(saved).toMatchObject({
      phase: 'active',
      completedSets: snap?.completedSets,
      liftWeights: { squat: 72.5 },
      restCueScheduledFor: null,
      lastActiveAt: baseTime + 10_000,
    });
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().completedSets).toEqual([]);
    expect(await loadActiveSession()).toEqual(saved);
    expect(useSessionStore.getState().resumeSavedSession()).toBe(true);
    await flushAll();
    const resumed = useSessionStore.getState();
    expect(resumed.phase).toBe('active');
    expect(resumed.savedActiveSession).toBeNull();
    expect(resumed.liftWeights).toEqual({ squat: 72.5 });
    expect(resumed.completedSets).toHaveLength((snap?.completedSets ?? []).length);

    useSessionStore.getState().discardActiveSession();
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().savedActiveSession).toBeNull();
    expect(await loadActiveSession()).toBeNull();

    // Screen 5 commit clears the snapshot and cancels pending cues.
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    await flushAll();
    expect(await loadActiveSession()).not.toBeNull();
    mockedCancel.mockClear();
    useSessionStore.getState().ensureSessionCommitted();
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('banked');
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
  });

  it('does not persist an active session snapshot for Launch weight adjustments', async () => {
    resetStore();
    useSessionStore.getState().applyWeightAdjustments({ squat: 62.5 });
    await flushAll();
    expect(await loadActiveSession()).toBeNull();
  });

  it('auto-resumes a fresh (<24h) saved session into its exact phase, set, and remaining countdown', async () => {
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    resetStore({ battery: 'half', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    advanceToWorkSetOneActive();
    useSessionStore.getState().completeCurrentSet(5);
    await flushAll();
    const original = useSessionStore.getState();
    expect(original.phase).toBe('rest');
    expect(original.lastSetUndo?.context).toBe('rest');
    await flushAll();

    resetStore();
    const resumeNow = baseTime + 60_000;
    jest.setSystemTime(resumeNow);
    const result = await hydrateActiveSessionFromStorage({ now: resumeNow });
    expect(result.status).toBe('resumed');

    const resumed = useSessionStore.getState();
    expect(resumed.phase).toBe('rest');
    expect(resumed.completedSets).toEqual(original.completedSets);
    expect(resumed.loadedPlatesPerSideKg).toEqual(
      original.loadedPlatesPerSideKg
    );
    expect(resumed.restEndsAt).toBe(original.restEndsAt);
    expect(resumed.restCuePlayed).toBe(false);
    expect(resumed.restCueScheduledFor).toBeNull();
    expect(resumed.lastSetUndo).toMatchObject({ context: 'rest' });
    expect(resumed.savedActiveSession).toBeNull();
    expect(getRestRemainingMs(resumed.restEndsAt!, resumeNow)).toBe(120_000);
    expect(
      buildWidgetSnapshot(selectSessionStateForWidget(resumed)).nextLabel
    ).toBe(formatWidgetNextAction('Squat', 5, 70, false));

    await flushAll();
    const stored = await loadActiveSession();
    expect(stored).toMatchObject({
      phase: 'rest',
      restEndsAt: original.restEndsAt,
      lastActiveAt: resumeNow,
    });
  });

  it('treats the exact 24-hour boundary as stale and exposes the saved session instead of auto-resuming', async () => {
    resetStore({ battery: 'half', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    await flushAll();
    const stored = (await loadActiveSession()) as PersistedActiveSession;

    const justFresh: PersistedActiveSession = {
      ...stored,
      lastActiveAt: baseTime - (ACTIVE_SESSION_FRESH_MS - 1),
    };
    await saveActiveSession(justFresh);
    await flushAll();
    resetStore();
    let result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().savedActiveSession).toBeNull();

    const stale: PersistedActiveSession = {
      ...justFresh,
      lastActiveAt: baseTime - ACTIVE_SESSION_FRESH_MS,
    };
    await saveActiveSession(stale);
    await flushAll();
    resetStore();
    result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('stale');
    const staleState = useSessionStore.getState();
    expect(staleState.phase).toBe('launch');
    expect(staleState.completedSets).toEqual([]);
    expect(staleState.savedActiveSession).toEqual(stale);
    expect(selectUnfinishedWorkoutSession(staleState)).toEqual(stale);
    expect(
      buildWidgetSnapshot(selectSessionStateForWidget(staleState)).nextLabel
    ).toBe(buildDefaultWidgetSnapshot().nextLabel);
  });

  it('hydrates legacy snapshots missing optional fields safely', async () => {
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify({
        lastActiveAt: baseTime - 60_000,
        phase: 'active',
        programId: 'stronglifts-5x5',
        workoutId: 'B',
        battery: 'low',
        completedSets: [],
      })
    );
    resetStore();
    let result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.workoutId).toBe('B');
    expect(state.battery).toBe('low');
    expect(state.completedSets).toEqual([]);
    expect(state.loadedPlatesPerSideKg).toEqual([]);
    expect(state.lastSetUndo).toBeNull();
    expect(state.pendingStationShift).toBeNull();
    expect(state.restEndsAt).toBeNull();
    expect(state.breatherEndsAt).toBeNull();
    expect(state.lastSetFeedback).toBeNull();
    expect(state.savedActiveSession).toBeNull();

    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify({
        phase: 'active',
        workoutId: 'A',
        completedSets: [],
      })
    );
    resetStore();
    result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('stale');
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().savedActiveSession?.lastActiveAt).toBe(0);
  });

  it('silently catches up an expired rest on resume without retroactive feedback and clears the missed-rep banner', async () => {
    const vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
    const completedSets = [
      { liftId: 'squat' as const, role: 'warmup' as const, ordinal: 1, reps: 5, targetReps: 5, targetWeightKg: 30 },
      { liftId: 'squat' as const, role: 'work' as const, ordinal: 1, reps: 3, targetReps: 5, targetWeightKg: 70 },
    ];
    const snapshot = buildActiveSessionSnapshot(
      {
        phase: 'rest',
        programId: 'stronglifts-5x5',
        workoutId: 'A',
        battery: 'half',
        targetWeightKg: 20,
        liftWeights: {},
        completedSets,
        loadedPlatesPerSideKg: [25],
        restEndsAt: baseTime - 5_000,
        breatherEndsAt: null,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        restCueScheduledFor: baseTime - 35_000,
        pendingStationShift: null,
        lastSetFeedback: {
          liftId: 'squat',
          liftName: 'Squat',
          role: 'work',
          actualReps: 3,
          targetReps: 5,
          message: REST_MISSED_REP_HEADLINE,
        },
        lastSetUndo: {
          context: 'rest',
          set: completedSets[1],
          previousLoadedPlatesPerSideKg: [],
          liveProgressionDelta: null,
        },
        sessionEffort: null,
        sessionNote: '',
        safeBonusEnabled: false,
      },
      baseTime - 60_000
    ) as PersistedActiveSession;
    await saveActiveSession(snapshot);
    await flushAll();
    resetStore();
    mockedCancel.mockClear();
    vibrateSpy.mockClear();
    createAudioPlayerMock.mockClear();

    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.completedSets).toEqual(completedSets);
    expect(state.loadedPlatesPerSideKg).toEqual([25]);
    expect(state.restEndsAt).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(state.restCueScheduledFor).toBeNull();
    expect(state.lastSetFeedback).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    await flushAll();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).toMatchObject({
      phase: 'active',
      lastActiveAt: baseTime,
      restEndsAt: null,
      lastSetFeedback: null,
      lastSetUndo: null,
    });
  });

  it('silently catches up an expired Pre-work Set Breather by committing Work set 1 target plates', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    for (let guard = 0; guard < 8; guard += 1) {
      if (useSessionStore.getState().phase === 'breather') {
        break;
      }
      useSessionStore.getState().completeCurrentSet();
    }
    await flushAll();
    const stored = (await loadActiveSession()) as PersistedActiveSession;
    expect(stored.phase).toBe('breather');
    expect(stored.loadedPlatesPerSideKg).not.toEqual([25]);
    await saveActiveSession({
      ...stored,
      breatherEndsAt: baseTime - 1_000,
      lastActiveAt: baseTime - 5_000,
    });
    await flushAll();

    resetStore();
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.breatherEndsAt).toBeNull();
    expect(state.restEndsAt).toBeNull();
    expect(state.lastSetFeedback).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(state.loadedPlatesPerSideKg).toEqual([25]);
    expect(state.completedSets).toHaveLength(stored.completedSets.length);
    expect(currentPlannedSet()).toMatchObject({
      liftId: 'squat',
      role: 'work',
      ordinal: 1,
      weightKg: 70,
    });
  });

  it('silently catches up an expired exercise transition rest card without pre-committing Lift N+1 plates', async () => {
    resetStore({
      battery: 'full',
      liftWeights: { squat: 70, 'bench-press': 70 },
    });
    useSessionStore.getState().startEmptyBar();
    for (let guard = 0; guard < 120; guard += 1) {
      const state = useSessionStore.getState();
      if (state.phase === 'rest') {
        state.finishRest();
        continue;
      }
      if (state.phase === 'breather') {
        state.skipBreather();
        continue;
      }
      if (state.phase === 'stationShift') {
        break;
      }
      if (state.phase === 'active') {
        state.completeCurrentSet();
      }
    }
    useSessionStore.getState().continueStationShift();
    await flushAll();
    const stored = (await loadActiveSession()) as PersistedActiveSession;
    expect(stored.phase).toBe('breather');
    expect(stored.loadedPlatesPerSideKg).toEqual([25]);
    await saveActiveSession({
      ...stored,
      breatherEndsAt: baseTime - 1_000,
      lastActiveAt: baseTime - 5_000,
    });
    await flushAll();

    resetStore();
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.breatherEndsAt).toBeNull();
    expect(state.restEndsAt).toBeNull();
    expect(state.loadedPlatesPerSideKg).toEqual([25]);
    expect(state.completedSets).toEqual(stored.completedSets);
    expect(state.lastSetUndo).toBeNull();
    expect(currentPlannedSet()).toMatchObject({
      liftId: 'bench-press',
      role: 'warmup',
      ordinal: 1,
    });
  });

  it('suppresses a retroactive in-app cue when returning inside the final 30s after the scheduled cue was due', async () => {
    const restEndsAt = baseTime + 15_000;
    const snapshot = buildActiveSessionSnapshot(
      {
        phase: 'rest',
        programId: 'stronglifts-5x5',
        workoutId: 'A',
        battery: 'half',
        targetWeightKg: 20,
        liftWeights: {},
        completedSets: [
          { liftId: 'squat', role: 'work', ordinal: 1, reps: 5, targetReps: 5, targetWeightKg: 70 },
        ],
        loadedPlatesPerSideKg: [25],
        restEndsAt,
        breatherEndsAt: null,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        restCueScheduledFor: restEndsAt - 30_000,
        pendingStationShift: null,
        lastSetFeedback: null,
        lastSetUndo: null,
        sessionEffort: null,
        sessionNote: '',
        safeBonusEnabled: false,
      },
      baseTime - 60_000
    ) as PersistedActiveSession;
    await saveActiveSession(snapshot);
    await flushAll();

    resetStore();
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    const state = useSessionStore.getState();
    expect(state.phase).toBe('rest');
    expect(state.restEndsAt).toBe(restEndsAt);
    expect(state.restCuePlayed).toBe(true);
    expect(state.restCueScheduledFor).toBeNull();
  });

  it('resumes and discards a stale Launch unfinished-workout session without changing history or rotation', async () => {
    resetStore({ battery: 'half', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    await flushAll();
    const stored = (await loadActiveSession()) as PersistedActiveSession;
    const stale: PersistedActiveSession = {
      ...stored,
      phase: 'rest',
      restEndsAt: baseTime - 10_000,
      restCueScheduledFor: baseTime - 40_000,
      lastActiveAt: baseTime - ACTIVE_SESSION_FRESH_MS - 1,
    };
    await saveActiveSession(stale);
    await flushAll();

    resetStore();
    mockedCancel.mockClear();
    let result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('stale');
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().savedActiveSession).toEqual(stale);

    mockedCancel.mockClear();
    expect(useSessionStore.getState().resumeSavedSession()).toBe(true);
    await flushAll();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.completedSets).toEqual(stale.completedSets);
    expect(state.restEndsAt).toBeNull();
    expect(state.lastSetFeedback).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(state.savedActiveSession).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );

    await saveActiveSession(stale);
    await flushAll();
    resetStore();
    await hydrateActiveSessionFromStorage({ now: baseTime });
    mockedCancel.mockClear();
    useSessionStore.getState().discardActiveSession();
    await flushAll();
    state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.savedActiveSession).toBeNull();
    expect(state.workoutId).toBe('A');
    expect(state.sessionsBanked).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.lastSession).toBeNull();
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(useSessionStore.getState().resumeSavedSession()).toBe(false);
  });

  it('Save & leave persists an active rest session as-is and Resume restores or silently catches it up', async () => {
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    resetStore({ battery: 'half', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    advanceToWorkSetOneActive();
    useSessionStore.getState().completeCurrentSet(5);
    jest.setSystemTime(baseTime + 15_000);
    const restEndsAt = baseTime + REST_DURATION_MS;
    await flushAll();
    const storedBeforeLeave = (await loadActiveSession()) as PersistedActiveSession;
    expect(storedBeforeLeave.phase).toBe('rest');
    expect(storedBeforeLeave.lastSetUndo?.context).toBe('rest');

    mockedCancel.mockClear();
    useSessionStore.getState().saveAndLeaveSession();
    await flushAll();
    const saved = useSessionStore.getState().savedActiveSession;
    expect(saved).toMatchObject({
      phase: 'rest',
      restEndsAt,
      restCueScheduledFor: null,
      lastActiveAt: baseTime + 15_000,
      lastSetUndo: { context: 'rest' },
    });
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().completedSets).toEqual([]);
    expect(useSessionStore.getState().restEndsAt).toBeNull();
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
    let state = useSessionStore.getState();
    expect(state.phase).toBe('rest');
    expect(state.restEndsAt).toBe(restEndsAt);
    expect(state.completedSets).toEqual(storedBeforeLeave.completedSets);
    expect(state.loadedPlatesPerSideKg).toEqual(
      storedBeforeLeave.loadedPlatesPerSideKg
    );
    expect(state.lastSetUndo).toMatchObject({ context: 'rest' });
    expect(state.lastSetFeedback).toBeNull();
    expect(state.savedActiveSession).toBeNull();
    expect(getRestRemainingMs(state.restEndsAt!, baseTime + 15_000)).toBe(
      165_000
    );

    // Save again and reopen after the rest expires while away: silent catch-up.
    useSessionStore.getState().saveAndLeaveSession();
    await flushAll();
    jest.setSystemTime(restEndsAt + 20_000);
    const vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
    createAudioPlayerMock.mockClear();
    expect(useSessionStore.getState().resumeSavedSession()).toBe(true);
    await flushAll();
    state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.restEndsAt).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(state.lastSetFeedback).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(state.completedSets).toEqual(storedBeforeLeave.completedSets);
    expect(state.loadedPlatesPerSideKg).toEqual(
      storedBeforeLeave.loadedPlatesPerSideKg
    );
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
  });

  it('flushes Screen 5 effort/note and closes idempotently without a guard sheet', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().bankSession();
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('banked');
    useSessionStore.getState().setEffort('solid');
    useSessionStore.getState().setSessionNote('Felt smooth');
    await flushAll();
    mockedCancel.mockClear();

    useSessionStore.getState().completeSessionAndReturnToLaunch();
    await flushAll();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.savedActiveSession).toBeNull();
    expect(state.workoutId).toBe('B');
    expect(state.sessionsBanked).toBe(1);
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession).toMatchObject({
      effort: 'solid',
      note: 'Felt smooth',
    });
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );

    useSessionStore.getState().completeSessionAndReturnToLaunch();
    await flushAll();
    state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.workoutId).toBe('B');
    expect(state.sessionsBanked).toBe(1);
    expect(state.sessionHistory).toHaveLength(1);
    const ledger = await loadLifetimeLedger();
    expect(ledger?.sessionsBanked).toBe(1);
    expect(ledger?.lastSession).toMatchObject({
      effort: 'solid',
      note: 'Felt smooth',
    });
  });
});
