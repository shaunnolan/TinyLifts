import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  cloneDefaultSettings,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  expandPlanSets,
  getCurrentPlannedSet,
  type CompletedSetRecord,
  type WorkoutId,
} from '../program/programEngine';
import { getWorkingWeightKg, type WorkingWeightsKg } from '../program/liftWeights';
import {
  DELOAD_MESSAGE,
  evaluateSessionProgression,
  type LiftStallCounts,
} from '../program/progression';
import { getReentryProgramSuggestions } from '../program/reentryLifts';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
  PROGRESSION_STORAGE_KEY,
} from '../storage/progressionStorage';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
} from '../storage/ledgerStorage';
import { clearReentryDismissalStorage } from '../storage/reentryDismissalStorage';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  hydrateProgressionFromStorage,
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';

function resetStore(overrides: Record<string, unknown> = {}) {
  const defaults = cloneDefaultSettings();
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: true,
  });
  usePreferencesStore.setState({
    cueMode: 'sound-and-haptics',
    preworkBreatherEnabled: false,
  });
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    equipmentConfig: deriveEquipmentConfig(defaults.equipment),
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
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    sessionEffort: null,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    ...overrides,
  });
}

function workSet(
  liftId: CompletedSetRecord['liftId'],
  ordinal: number,
  reps: number,
  targetWeightKg: number,
  targetReps = 5
): CompletedSetRecord {
  return {
    liftId,
    role: 'work',
    ordinal,
    reps,
    targetReps,
    targetWeightKg,
  };
}

function workSetsForPlan(
  battery: 'full' | 'half' | 'low',
  workoutId: WorkoutId = 'A'
): CompletedSetRecord[] {
  const state = useSessionStore.getState();
  const plan = selectSessionPlan({
    programId: state.programId,
    workoutId,
    battery,
    equipmentConfig: state.equipmentConfig,
    liftWeights: state.liftWeights,
  });
  return expandPlanSets(plan, state.liftWeights)
    .filter((set) => set.role === 'work')
    .map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
      targetReps: set.reps,
      targetWeightKg: set.weightKg,
    }));
}

function driveSessionToChoiceOrBank(): void {
  for (let guard = 0; guard < 250; guard += 1) {
    const state = useSessionStore.getState();
    if (state.phase === 'batteryChoice' || state.phase === 'banked') {
      return;
    }
    switch (state.phase) {
      case 'active':
        state.completeCurrentSet();
        break;
      case 'rest':
        state.finishRest();
        break;
      case 'breather':
        state.skipBreather();
        break;
      case 'stationShift':
        state.continueStationShift();
        break;
      default:
        return;
    }
  }
  throw new Error('Session did not reach a terminal phase within guard limit');
}

describe('Session progression, stall persistence, and reduced-session choice', () => {
  beforeEach(async () => {
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    await clearReentryDismissalStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it('advances full-battery completes and logs per-lift outcomes on bank', () => {
    const liftWeights = {
      squat: 100,
      'bench-press': 50,
      'barbell-row': 40,
    };
    resetStore({
      phase: 'active',
      battery: 'full',
      workoutId: 'A',
      liftWeights,
    });
    const completedSets = workSetsForPlan('full');
    expect(completedSets).toHaveLength(15);
    useSessionStore.setState({ completedSets });

    useSessionStore.getState().bankSession();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.liftWeights).toEqual({
      squat: 102.5,
      'bench-press': 52.5,
      'barbell-row': 42.5,
    });
    expect(state.stallCounts).toEqual({});
    expect(state.pendingDeloads).toEqual([]);
    expect(state.lastSession?.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'full',
        targetWeight: 100,
        prescribedSets: 5,
        completedReps: [5, 5, 5, 5, 5],
        outcome: 'complete',
      },
      {
        liftId: 'bench-press',
        batteryMode: 'full',
        targetWeight: 50,
        prescribedSets: 5,
        completedReps: [5, 5, 5, 5, 5],
        outcome: 'complete',
      },
      {
        liftId: 'barbell-row',
        batteryMode: 'full',
        targetWeight: 40,
        prescribedSets: 5,
        completedReps: [5, 5, 5, 5, 5],
        outcome: 'complete',
      },
    ]);
    expect(state.lastSession?.completedSets[0]).toMatchObject({
      batteryMode: 'full',
    });
    const workSets = state.lastSession?.completedSets.filter(
      (set) => set.role === 'work'
    );
    expect(workSets?.every((set) => set.outcome === 'complete')).toBe(true);
  });

  it('increments full shortfall stalls, deloads on the third, resets stalls, and keeps maintenance holds', () => {
    const shortSquatSets = [1, 2, 3, 4, 5].map((ordinal) =>
      workSet('squat', ordinal, 4, 100)
    );
    resetStore({
      phase: 'active',
      battery: 'full',
      workoutId: 'A',
      liftWeights: { squat: 100 },
      completedSets: shortSquatSets,
    });
    useSessionStore.getState().bankSession();
    let state = useSessionStore.getState();
    expect(state.liftWeights.squat).toBe(100);
    expect(state.stallCounts).toEqual({ squat: 1 });
    expect(state.pendingDeloads).toEqual([]);
    expect(state.lastSession?.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'full',
        targetWeight: 100,
        prescribedSets: 5,
        completedReps: [4, 4, 4, 4, 4],
        outcome: 'shortfall',
      },
    ]);

    useSessionStore.getState().resetToLaunch();
    useSessionStore.setState({
      phase: 'active',
      battery: 'full',
      workoutId: 'A',
      completedSets: shortSquatSets,
    });
    useSessionStore.getState().bankSession();
    state = useSessionStore.getState();
    expect(state.liftWeights.squat).toBe(100);
    expect(state.stallCounts).toEqual({ squat: 2 });
    expect(state.pendingDeloads).toEqual([]);
    expect(state.lastSession?.liftLogs?.[0].outcome).toBe('shortfall');

    useSessionStore.getState().resetToLaunch();
    useSessionStore.setState({
      phase: 'active',
      battery: 'full',
      workoutId: 'A',
      completedSets: shortSquatSets,
    });
    useSessionStore.getState().bankSession();
    state = useSessionStore.getState();
    expect(state.liftWeights.squat).toBe(90);
    expect(state.stallCounts).toEqual({});
    expect(state.pendingDeloads).toEqual([
      {
        liftId: 'squat',
        liftName: 'Squat',
        previousWeightKg: 100,
        newWeightKg: 90,
        message: DELOAD_MESSAGE,
      },
    ]);
    expect(state.lastSession?.liftLogs?.[0].outcome).toBe('deload_triggered');
    expect(state.sessionsBanked).toBe(3);

    // Half complete and low shortfall both hold weight and pause the stall
    // count (no deload even at stallCount 2).
    resetStore({
      phase: 'active',
      battery: 'half',
      workoutId: 'A',
      liftWeights: { squat: 100 },
      stallCounts: { squat: 2 },
      completedSets: [
        workSet('squat', 1, 5, 100),
        workSet('squat', 2, 5, 100),
        workSet('squat', 3, 5, 100),
      ],
    });
    useSessionStore.getState().bankSession();
    state = useSessionStore.getState();
    expect(state.liftWeights.squat).toBe(100);
    expect(state.stallCounts).toEqual({ squat: 2 });
    expect(state.pendingDeloads).toEqual([]);
    expect(state.lastSession?.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'half',
        targetWeight: 100,
        prescribedSets: 3,
        completedReps: [5, 5, 5],
        outcome: 'complete',
      },
    ]);

    resetStore({
      phase: 'active',
      battery: 'low',
      workoutId: 'A',
      liftWeights: { squat: 100 },
      stallCounts: { squat: 2 },
      completedSets: [workSet('squat', 1, 3, 100)],
    });
    useSessionStore.getState().bankSession();
    state = useSessionStore.getState();
    expect(state.liftWeights.squat).toBe(100);
    expect(state.stallCounts).toEqual({ squat: 2 });
    expect(state.pendingDeloads).toEqual([]);
    expect(state.lastSession?.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'low',
        targetWeight: 100,
        prescribedSets: 1,
        completedReps: [3],
        outcome: 'shortfall',
      },
    ]);
  });

  it('logs deload_triggered and resets stallCount at the empty-bar floor', () => {
    resetStore({
      phase: 'active',
      battery: 'full',
      workoutId: 'A',
      liftWeights: { squat: 20 },
      stallCounts: { squat: 2 },
      completedSets: [1, 2, 3, 4, 5].map((ordinal) =>
        workSet('squat', ordinal, 4, 20)
      ),
    });
    useSessionStore.getState().bankSession();
    const state = useSessionStore.getState();
    expect(state.liftWeights.squat).toBe(20);
    expect(state.stallCounts).toEqual({});
    expect(state.pendingDeloads).toHaveLength(1);
    expect(state.pendingDeloads[0]).toMatchObject({
      liftId: 'squat',
      previousWeightKg: 20,
      newWeightKg: 20,
    });
    expect(state.lastSession?.liftLogs?.[0].outcome).toBe('deload_triggered');
  });

  it('pauses the stall streak for an interleaved half/low sequence evaluated through the pure matrix', () => {
    const steps: Array<['full' | 'half' | 'low', 'complete' | 'shortfall']> = [
      ['full', 'shortfall'],
      ['half', 'complete'],
      ['low', 'shortfall'],
      ['full', 'shortfall'],
      ['half', 'shortfall'],
      ['full', 'shortfall'],
    ];
    let weights: WorkingWeightsKg = { squat: 100 };
    let stallCounts: LiftStallCounts = {};
    const outcomes: string[] = [];
    for (const [batteryMode, sessionResult] of steps) {
      const reps = sessionResult === 'shortfall' ? 4 : 5;
      const evaluation = evaluateSessionProgression({
        completedSets: [workSet('squat', 1, reps, 100)],
        batteryMode,
        liftWeights: weights,
        stallCounts,
        emptyBarWeightKg: 20,
        inventory: {
          availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
        },
        prescribedWorkSetsByLift: { squat: 1 },
      });
      outcomes.push(evaluation.liftLogs[0].outcome);
      weights = evaluation.liftWeights;
      stallCounts = evaluation.stallCounts;
    }
    expect(outcomes).toEqual([
      'shortfall',
      'complete',
      'shortfall',
      'shortfall',
      'shortfall',
      'deload_triggered',
    ]);
    expect(stallCounts).toEqual({});
    expect(weights).toEqual({ squat: 90 });
  });

  it('marks the end of low battery with batteryChoice, supports keep going into the full workout, and banks once', () => {
    resetStore({
      battery: 'low',
      phase: 'launch',
      workoutId: 'A',
      liftWeights: { squat: 100 },
    });
    useSessionStore.getState().startEmptyBar();
    driveSessionToChoiceOrBank();

    let state = useSessionStore.getState();
    expect(state.phase).toBe('batteryChoice');
    expect(state.sessionExtended).toBe(false);
    expect(state.battery).toBe('low');
    expect(state.sessionsBanked).toBe(0);
    expect(state.workoutId).toBe('A');
    expect(state.lastSession).toBeNull();
    expect(state.sessionHistory).toEqual([]);
    expect(
      getCurrentPlannedSet(
        selectSessionPlan(state),
        state.completedSets,
        state.liftWeights
      )
    ).toBeNull();

    // Finishing from active is a no-op; keepGoing extends the plan.
    useSessionStore.getState().keepGoing();
    state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.sessionExtended).toBe(true);
    expect(state.battery).toBe('low');
    const extendedPlan = selectSessionPlan(state);
    expect(extendedPlan.battery).toBe('full');
    expect(
      extendedPlan.exercises.map((exercise) => [
        exercise.liftId,
        exercise.workSets,
      ])
    ).toEqual([
      ['squat', 5],
      ['bench-press', 5],
      ['barbell-row', 5],
    ]);
    expect(
      getCurrentPlannedSet(extendedPlan, state.completedSets, state.liftWeights)
    ).toMatchObject({
      liftId: 'squat',
      role: 'work',
      ordinal: 2,
      totalInRole: 5,
      weightKg: 100,
    });

    driveSessionToChoiceOrBank();
    state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionExtended).toBe(false);
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession?.battery).toBe('low');
    const squatLog = state.lastSession?.liftLogs?.find(
      (entry) => entry.liftId === 'squat'
    );
    expect(squatLog).toEqual({
      liftId: 'squat',
      batteryMode: 'low',
      targetWeight: 100,
      prescribedSets: 5,
      completedReps: [5, 5, 5, 5, 5],
      outcome: 'complete',
    });
    // Maintenance battery mode holds the weight even after the full plan.
    expect(state.liftWeights.squat).toBe(100);
    expect(state.stallCounts).toEqual({});

    useSessionStore.getState().finishReducedSession();
    useSessionStore.getState().keepGoing();
    useSessionStore.getState().ensureSessionCommitted();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);
    expect(useSessionStore.getState().workoutId).toBe('B');
  });

  it('extends half battery with the remaining full-plan sets while preserving the stall pause and bank idempotency', () => {
    resetStore({
      battery: 'half',
      phase: 'launch',
      workoutId: 'A',
      liftWeights: { squat: 40 },
      stallCounts: { squat: 1 },
    });
    useSessionStore.getState().startEmptyBar();
    driveSessionToChoiceOrBank();

    let state = useSessionStore.getState();
    expect(state.phase).toBe('batteryChoice');
    const workBefore = state.completedSets.filter(
      (set) => set.role === 'work'
    );
    expect(workBefore).toHaveLength(9);

    useSessionStore.getState().keepGoing();
    state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.sessionExtended).toBe(true);
    const fullPlan = selectSessionPlan(state);
    const doneKeys = new Set(
      state.completedSets.map(
        (set) => `${set.liftId}:${set.role}:${set.ordinal}`
      )
    );
    const remaining = expandPlanSets(fullPlan, state.liftWeights)
      .filter((set) => !doneKeys.has(set.key))
      .map((set) => [set.liftId, set.role, set.ordinal]);
    expect(remaining).toEqual([
      ['squat', 'work', 4],
      ['squat', 'work', 5],
      ['bench-press', 'work', 4],
      ['bench-press', 'work', 5],
      ['barbell-row', 'work', 4],
      ['barbell-row', 'work', 5],
    ]);

    driveSessionToChoiceOrBank();
    state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.lastSession?.battery).toBe('half');
    expect(state.stallCounts).toEqual({ squat: 1 });
    expect(state.liftWeights.squat).toBe(40);
    expect(
      state.lastSession?.liftLogs?.find((entry) => entry.liftId === 'squat')
    ).toMatchObject({
      batteryMode: 'half',
      targetWeight: 40,
      prescribedSets: 5,
      completedReps: [5, 5, 5, 5, 5],
      outcome: 'complete',
    });
    expect(state.sessionHistory).toHaveLength(1);
  });

  it('finishes a reduced battery session explicitly once without double banking', () => {
    resetStore({
      battery: 'low',
      phase: 'launch',
      workoutId: 'A',
      liftWeights: { squat: 70 },
    });
    useSessionStore.getState().startEmptyBar();
    driveSessionToChoiceOrBank();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    expect(useSessionStore.getState().sessionsBanked).toBe(0);

    useSessionStore.getState().finishReducedSession();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.lastSession?.battery).toBe('low');
    expect(state.lastSession?.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'low',
        targetWeight: 70,
        prescribedSets: 1,
        completedReps: [5],
        outcome: 'complete',
      },
    ]);
    expect(state.liftWeights.squat).toBe(70);
    expect(state.sessionHistory).toHaveLength(1);

    useSessionStore.getState().finishReducedSession();
    useSessionStore.getState().ensureSessionCommitted();
    state = useSessionStore.getState();
    expect(state.sessionsBanked).toBe(1);
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.workoutId).toBe('B');
  });

  it('resets stall counts only for lifts whose target weight actually changes', () => {
    resetStore({
      liftWeights: { squat: 80, 'bench-press': 40, deadlift: 60 },
      stallCounts: { squat: 2, 'bench-press': 1, deadlift: 1 },
    });
    useSessionStore.getState().applyWeightAdjustments({
      squat: 82.5,
      'bench-press': 40,
    });
    expect(useSessionStore.getState().stallCounts).toEqual({
      'bench-press': 1,
      deadlift: 1,
    });

    // A manual decrease also resets the changed lift only.
    useSessionStore.getState().applyWeightAdjustments({ deadlift: 55 });
    expect(useSessionStore.getState().stallCounts).toEqual({
      'bench-press': 1,
    });

    // No-op saves against default bar-relative weights preserve streaks.
    resetStore({
      liftWeights: {},
      stallCounts: { squat: 2, 'barbell-row': 1 },
    });
    useSessionStore.getState().applyWeightAdjustments({
      squat: 20,
      'barbell-row': 30,
    });
    expect(useSessionStore.getState().stallCounts).toEqual({
      squat: 2,
      'barbell-row': 1,
    });

    // Increase resets too.
    resetStore({
      liftWeights: { squat: 80, deadlift: 60 },
      stallCounts: { squat: 2, deadlift: 1 },
    });
    useSessionStore.getState().applyWeightAdjustments({
      squat: 82.5,
      deadlift: 60,
    });
    expect(useSessionStore.getState().stallCounts).toEqual({ deadlift: 1 });
  });

  it('resets stalls only for re-entry ease-back lifts that changed and persists stall counts', async () => {
    const liftWeights = {
      squat: 20,
      'bench-press': 40,
      'barbell-row': 30,
      'overhead-press': 25,
      deadlift: 60,
    };
    const equipmentConfig = deriveEquipmentConfig(
      cloneDefaultSettings().equipment
    );
    const suggestions = getReentryProgramSuggestions('stronglifts-5x5', {
      liftWeights,
      equipmentConfig,
      dropPct: 0.1,
    });
    const adjustedWeights: WorkingWeightsKg = {};
    for (const suggestion of suggestions) {
      adjustedWeights[suggestion.liftId] = suggestion.suggestedWeightKg;
    }
    resetStore({
      liftWeights,
      equipmentConfig,
      stallCounts: {
        squat: 2,
        'bench-press': 2,
        'barbell-row': 2,
        'overhead-press': 2,
        deadlift: 2,
      },
    });
    useSessionStore.getState().applyWeightAdjustments(adjustedWeights, {
      dismissedReentryForSessionId: 'session-1',
    });
    expect(useSessionStore.getState().stallCounts).toEqual({ squat: 2 });
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-1'
    );

    await flushProgressionPersistence();
    expect(await loadProgressionState()).toMatchObject({
      version: 1,
      liftWeights: adjustedWeights,
      stallCounts: { squat: 2 },
    });

    resetStore();
    await hydrateProgressionFromStorage();
    expect(useSessionStore.getState().liftWeights).toEqual(adjustedWeights);
    expect(useSessionStore.getState().stallCounts).toEqual({ squat: 2 });
  });

  it('hydrates persisted stall counts and tolerates legacy progression payloads', async () => {
    resetStore({
      liftWeights: { squat: 82.5 },
      stallCounts: { squat: 2, deadlift: 1 },
    });
    useSessionStore.getState().applyWeightAdjustments({
      'bench-press': 25,
    });
    await flushProgressionPersistence();
    expect(await loadProgressionState()).toMatchObject({
      version: 1,
      liftWeights: { squat: 82.5, 'bench-press': 25 },
      stallCounts: { squat: 2, deadlift: 1 },
      pendingDeloads: [],
    });

    resetStore();
    await hydrateProgressionFromStorage();
    expect(useSessionStore.getState().liftWeights).toEqual({
      squat: 82.5,
      'bench-press': 25,
    });
    expect(useSessionStore.getState().stallCounts).toEqual({
      squat: 2,
      deadlift: 1,
    });

    await AsyncStorage.setItem(
      PROGRESSION_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        liftWeights: { squat: 70 },
        pendingDeloads: [],
      })
    );
    resetStore();
    await hydrateProgressionFromStorage();
    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 70 });
    expect(useSessionStore.getState().stallCounts).toEqual({});
    expect(useSessionStore.getState().pendingDeloads).toEqual([]);
    // Sanity check default working weight resolution used by no-op compare.
    expect(
      getWorkingWeightKg('squat', {}, { barWeightKg: 20 })
    ).toBe(20);
  });
});
