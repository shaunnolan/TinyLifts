import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import { expandPlanSets } from '../program/programEngine';
import { getReentryTier } from '../program/reentry';
import { DEFAULT_STATION_ENVIRONMENT } from '../program/stationShift';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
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
  clearReentryDismissalStorage,
  flushReentryDismissalPersistence,
  loadReentryDismissal,
  REENTRY_DISMISSAL_STORAGE_KEY,
  saveReentryDismissal,
} from '../storage/reentryDismissalStorage';
import {
  hydrateReentryDismissalFromStorage,
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';

function makeLastSession(id = 'session-2') {
  return {
    id,
    programId: 'stronglifts-5x5' as const,
    workoutId: 'A' as const,
    battery: 'full' as const,
    completedSets: [
      {
        liftId: 'squat' as const,
        role: 'work' as const,
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 70,
      },
    ],
    addedKg: 350,
    effort: 'solid' as const,
    note: '',
    safeBonus: false,
    nextUpWorkoutId: 'B' as const,
    nextUpLabel: 'up-next',
    bankedAt: '2026-01-01T10:00:00.000Z',
  };
}

const samplePendingDeload = {
  liftId: 'bench-press' as const,
  liftName: 'Bench press',
  previousWeightKg: 50,
  newWeightKg: 45,
  message: 'deload',
};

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
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    stationEnvironment: DEFAULT_STATION_ENVIRONMENT,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

describe('Re-entry dismissal storage', () => {
  beforeEach(async () => {
    await flushReentryDismissalPersistence();
    await AsyncStorage.clear();
    await clearReentryDismissalStorage();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('round-trips a dismissed session id through AsyncStorage', async () => {
    await saveReentryDismissal('session-2');
    await flushReentryDismissalPersistence();

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      REENTRY_DISMISSAL_STORAGE_KEY,
      JSON.stringify({ dismissedReentryForSessionId: 'session-2' })
    );
    expect(await loadReentryDismissal()).toBe('session-2');
  });

  it('serializes rapid writes so the latest dismissal wins', async () => {
    await Promise.all([
      saveReentryDismissal('session-1'),
      saveReentryDismissal('session-2'),
    ]);
    await flushReentryDismissalPersistence();

    expect(await loadReentryDismissal()).toBe('session-2');
  });

  it('clears the stored dismissal when saving null', async () => {
    await saveReentryDismissal('session-2');
    await flushReentryDismissalPersistence();
    expect(await loadReentryDismissal()).toBe('session-2');

    await saveReentryDismissal(null);
    await flushReentryDismissalPersistence();

    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(
      REENTRY_DISMISSAL_STORAGE_KEY
    );
    expect(await loadReentryDismissal()).toBeNull();
  });

  it('clears dismissal storage directly', async () => {
    await saveReentryDismissal('session-3');
    await flushReentryDismissalPersistence();

    await clearReentryDismissalStorage();

    expect(await loadReentryDismissal()).toBeNull();
  });

  it('returns null for missing, corrupt, or non-string payloads', async () => {
    expect(await loadReentryDismissal()).toBeNull();

    const corruptPayloads = [
      '{not valid json',
      '{"dismissedReentryForSessionId": 42}',
      '{"dismissedReentryForSessionId": "   "}',
      '{"dismissedReentryForSessionId": null}',
      'null',
      '[]',
      '"unterminated',
    ];
    for (const payload of corruptPayloads) {
      await AsyncStorage.setItem(REENTRY_DISMISSAL_STORAGE_KEY, payload);
      expect(await loadReentryDismissal()).toBeNull();
    }
  });

  it('accepts canonical, JSON-string, and legacy plain-string payloads', async () => {
    await AsyncStorage.setItem(
      REENTRY_DISMISSAL_STORAGE_KEY,
      JSON.stringify({ dismissedReentryForSessionId: ' session-4 ' })
    );
    expect(await loadReentryDismissal()).toBe('session-4');

    await AsyncStorage.setItem(
      REENTRY_DISMISSAL_STORAGE_KEY,
      JSON.stringify('session-5')
    );
    expect(await loadReentryDismissal()).toBe('session-5');

    await AsyncStorage.setItem(REENTRY_DISMISSAL_STORAGE_KEY, 'session-6');
    expect(await loadReentryDismissal()).toBe('session-6');
  });

  it('never throws when AsyncStorage fails', async () => {
    const getItemSpy = jest
      .spyOn(AsyncStorage, 'getItem')
      .mockRejectedValueOnce(new Error('read failed'));
    await expect(loadReentryDismissal()).resolves.toBeNull();
    getItemSpy.mockRestore();

    const setItemSpy = jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('write failed'));
    await expect(saveReentryDismissal('session-9')).resolves.toBeUndefined();
    await expect(flushReentryDismissalPersistence()).resolves.toBeUndefined();
    setItemSpy.mockRestore();

    const removeItemSpy = jest
      .spyOn(AsyncStorage, 'removeItem')
      .mockRejectedValueOnce(new Error('remove failed'));
    await expect(saveReentryDismissal(null)).resolves.toBeUndefined();
    await expect(clearReentryDismissalStorage()).resolves.toBeUndefined();
    removeItemSpy.mockRestore();
  });
});

describe('Session store weight adjustments and re-entry dismissal', () => {
  beforeEach(async () => {
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    await flushReentryDismissalPersistence();
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    await clearReentryDismissalStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it('merges adjusted weights, persists progression, and preserves session state', async () => {
    const lastSession = makeLastSession();
    const pendingDeloads = [samplePendingDeload];
    const completedSets = [
      {
        liftId: 'squat' as const,
        role: 'warmup' as const,
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 30,
      },
    ];
    resetStore({
      phase: 'active',
      liftWeights: { squat: 70, 'bench-press': 40, deadlift: 60 },
      completedSets,
      lastSession,
      sessionHistory: [lastSession],
      pendingDeloads,
      dismissedReentryForSessionId: 'session-1',
    });

    useSessionStore.getState().applyWeightAdjustments({
      squat: 62.5,
      'bench-press': 32.5,
      'barbell-row': 27.5,
      'overhead-press': 22.5,
      deadlift: 52.5,
    });

    const expectedWeights = {
      squat: 62.5,
      'bench-press': 32.5,
      'barbell-row': 27.5,
      'overhead-press': 22.5,
      deadlift: 52.5,
    };
    const state = useSessionStore.getState();
    expect(state.liftWeights).toEqual(expectedWeights);
    expect(state.completedSets).toEqual(completedSets);
    expect(state.lastSession).toEqual(lastSession);
    expect(state.sessionHistory).toEqual([lastSession]);
    expect(state.pendingDeloads).toEqual(pendingDeloads);
    // No dismissal option: in-memory and stored dismissal are untouched.
    expect(state.dismissedReentryForSessionId).toBe('session-1');

    await flushProgressionPersistence();
    await flushReentryDismissalPersistence();
    expect(await loadProgressionState()).toEqual({
      version: 1,
      liftWeights: expectedWeights,
      pendingDeloads,
    });
    expect(await loadReentryDismissal()).toBeNull();
  });

  it('ignores invalid weight entries and preserves unspecified lifts', () => {
    resetStore({
      liftWeights: { squat: 70, 'barbell-row': 20 },
    });

    useSessionStore.getState().applyWeightAdjustments({
      squat: 62.5,
      'bench-press': 0,
      deadlift: Number.NaN,
      'overhead-press': -10,
      'power-clean': Number.POSITIVE_INFINITY,
    });

    expect(useSessionStore.getState().liftWeights).toEqual({
      squat: 62.5,
      'barbell-row': 20,
    });
  });

  it('derives updated uncompleted work-set weights while completed sets stay untouched', () => {
    const completedSets = [
      {
        liftId: 'squat' as const,
        role: 'warmup' as const,
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 30,
      },
    ];
    resetStore({ phase: 'active', completedSets });

    useSessionStore.getState().applyWeightAdjustments({
      squat: 62,
      'bench-press': 27.5,
      'barbell-row': 27.5,
      'overhead-press': 27.5,
      deadlift: 52.5,
      'power-clean': 37.5,
    });

    const state = useSessionStore.getState();
    const summarizeWorkSets = (workoutId: 'A' | 'B') =>
      Array.from(
        new Set(
          expandPlanSets(
            selectSessionPlan({ ...state, workoutId }),
            state.liftWeights
          )
            .filter((set) => set.role === 'work')
            .map((set) => `${set.liftId}:${set.weightKg}`)
        )
      );

    expect(summarizeWorkSets('A')).toEqual([
      'squat:62',
      'bench-press:27.5',
      'barbell-row:27.5',
    ]);
    expect(summarizeWorkSets('B')).toEqual([
      'squat:62',
      'overhead-press:27.5',
      'deadlift:52.5',
    ]);
    expect(state.completedSets).toEqual(completedSets);
  });

  it('sets and clears the dismissed session id via applyWeightAdjustments options', async () => {
    const lastSession = makeLastSession('session-2');
    resetStore({
      lastSession,
      dismissedReentryForSessionId: 'session-old',
    });

    useSessionStore.getState().applyWeightAdjustments(
      { squat: 62.5 },
      { dismissedReentryForSessionId: lastSession.id }
    );
    await flushReentryDismissalPersistence();
    await flushProgressionPersistence();

    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-2'
    );
    expect(await loadReentryDismissal()).toBe('session-2');
    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 62.5 });
    expect(await loadProgressionState()).toMatchObject({
      version: 1,
      liftWeights: { squat: 62.5 },
    });

    // An own `dismissedReentryForSessionId: null` property clears the flag.
    useSessionStore.getState().applyWeightAdjustments(
      { squat: 65 },
      { dismissedReentryForSessionId: null }
    );
    await flushReentryDismissalPersistence();
    await flushProgressionPersistence();

    expect(useSessionStore.getState().dismissedReentryForSessionId).toBeNull();
    expect(await loadReentryDismissal()).toBeNull();
    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 65 });
  });

  it('persists and clears dismissal via setReentryDismissal', async () => {
    useSessionStore.getState().setReentryDismissal('session-7');
    await flushReentryDismissalPersistence();

    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-7'
    );
    expect(await loadReentryDismissal()).toBe('session-7');
    expect(useSessionStore.getState().liftWeights).toEqual({});

    useSessionStore.getState().setReentryDismissal(null);
    await flushReentryDismissalPersistence();

    expect(useSessionStore.getState().dismissedReentryForSessionId).toBeNull();
    expect(await loadReentryDismissal()).toBeNull();
  });

  it('hydrates the dismissal from storage across a simulated reload', async () => {
    useSessionStore.getState().setReentryDismissal('session-2');
    await flushReentryDismissalPersistence();

    resetStore();
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBeNull();

    const restored = await hydrateReentryDismissalFromStorage();
    expect(restored).toBe('session-2');
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-2'
    );
  });

  it('does not overwrite in-memory dismissal with a missing or stale stored value', async () => {
    resetStore({ dismissedReentryForSessionId: 'session-fresh' });
    expect(await hydrateReentryDismissalFromStorage()).toBeNull();
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-fresh'
    );

    await saveReentryDismissal('session-old');
    await flushReentryDismissalPersistence();

    await hydrateReentryDismissalFromStorage();
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-fresh'
    );
  });

  it('dismisses the re-entry tier for the current last session id', async () => {
    const lastSession = {
      ...makeLastSession('session-2'),
      bankedAt: new Date(Date.now() - 21 * 86_400_000).toISOString(),
    };
    resetStore({ lastSession, sessionsBanked: 1 });
    const tierInput = () => {
      const state = useSessionStore.getState();
      return {
        lastSession: state.lastSession,
        sessionsBanked: state.sessionsBanked,
        dismissedReentryForSessionId: state.dismissedReentryForSessionId,
        now: Date.now(),
      };
    };

    expect(getReentryTier(tierInput())).toEqual({
      id: 'couple-of-weeks',
      dropPct: 0.1,
    });

    useSessionStore.getState().setReentryDismissal(lastSession.id);
    await flushReentryDismissalPersistence();

    expect(getReentryTier(tierInput())).toBeNull();
  });

  it('keeps the dismissal for the same last session across resetToLaunch', async () => {
    const lastSession = makeLastSession('session-2');
    resetStore({ lastSession });
    useSessionStore.getState().setReentryDismissal(lastSession.id);
    await flushReentryDismissalPersistence();

    useSessionStore.getState().resetToLaunch();
    await flushLedgerPersistence();
    await flushProgressionPersistence();

    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-2'
    );
    expect(await loadReentryDismissal()).toBe('session-2');
  });
});
