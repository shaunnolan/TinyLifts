import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { getRestCueTargetAt } from '../rest/restCueSchedule';
import { REST_DURATION_MS } from '../rest/restTimer';
import { REST_CUE_NOTIFICATION_IDENTIFIER, flushRestCueNotificationQueue } from '../notifications/restCueNotification';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  PlannedSet,
  getCurrentPlannedSet,
} from '../program/programEngine';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  selectSessionPlan,
  selectSessionStateForWidget,
  selectUndoableSet,
  useSessionStore,
} from '../store/sessionStore';
import {
  clearActiveSessionStorage,
  flushActiveSessionPersistence,
  loadActiveSession,
} from '../storage/activeSessionStorage';
import {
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
    liftWeights: { squat: 70 },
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

function currentPlannedSet(): PlannedSet | null {
  const state = useSessionStore.getState();
  return getCurrentPlannedSet(
    selectSessionPlan(state),
    state.completedSets,
    state.liftWeights
  );
}

function advanceToWorkSetOne(): PlannedSet {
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

function expectedWidgetLabel(set: PlannedSet): string {
  const state = useSessionStore.getState();
  const weightKg =
    typeof set.weightKg === 'number' ? set.weightKg : state.targetWeightKg;
  if (set.liftId === 'squat' && weightKg === 70) {
    return formatWidgetNextAction('Squat', set.reps, weightKg, false);
  }
  // Fall back to deriving the next label from the shared widget builder.
  return buildWidgetSnapshot(selectSessionStateForWidget(state)).nextLabel;
}

describe('Lightweight single-set Undo', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    await flushActiveSessionPersistence();
    await flushRestCueNotificationQueue();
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

  it('undoes a 5-rep work set on Screen 3, restoring the exact pre-set stack and clearing timer/cue state', async () => {
    resetStore({ battery: 'half' });
    useSessionStore.getState().startEmptyBar();
    const workSetOne = advanceToWorkSetOne();
    const beforeSet = useSessionStore.getState();
    const preSetPlates = [...beforeSet.loadedPlatesPerSideKg];
    const completedBefore = [...beforeSet.completedSets];
    expect(completedBefore.length).toBeGreaterThan(0);
    expect(completedBefore[0]).toMatchObject({
      achievedWeightKg: expect.any(Number),
      batteryMode: 'half',
    });

    useSessionStore.getState().completeCurrentSet(5);
    const restState = useSessionStore.getState();
    expect(restState.phase).toBe('rest');
    expect(restState.lastSetUndo).toMatchObject({
      context: 'rest',
      set: {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 70,
      },
      previousLoadedPlatesPerSideKg: preSetPlates,
      liveProgressionDelta: null,
    });
    expect(restState.completedSets[restState.completedSets.length - 1]).toMatchObject({
      targetWeightKg: 70,
      achievedWeightKg: 70,
      batteryMode: 'half',
    });
    // S3A always runs the breather, which pre-commits Work set 1's target
    // stack; completing a same-weight work set leaves that stack in place.
    expect(restState.loadedPlatesPerSideKg).toEqual(preSetPlates);
    const targetAt = getRestCueTargetAt(restState.restEndsAt!);
    useSessionStore.getState().markRestCueScheduled(targetAt);
    await flushRestCueNotificationQueue();
    mockedCancel.mockClear();

    useSessionStore.getState().undoLastSet();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();

    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toEqual(completedBefore);
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preSetPlates);
    expect(afterUndo.lastSetFeedback).toBeNull();
    expect(afterUndo.restEndsAt).toBeNull();
    expect(afterUndo.breatherEndsAt).toBeNull();
    expect(afterUndo.restCuePlayed).toBe(false);
    expect(afterUndo.restCueScheduledFor).toBeNull();
    expect(afterUndo.pendingStationShift).toBeNull();
    expect(afterUndo.lastSetUndo).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(currentPlannedSet()).toMatchObject({
      liftId: workSetOne.liftId,
      role: 'work',
      ordinal: 1,
      reps: 5,
      weightKg: 70,
    });
    expect(
      buildWidgetSnapshot(selectSessionStateForWidget(afterUndo)).nextLabel
    ).toBe(expectedWidgetLabel(workSetOne));

    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      completedSets: completedBefore,
      loadedPlatesPerSideKg: preSetPlates,
      lastSetUndo: null,
      restEndsAt: null,
      restCueScheduledFor: null,
    });

    // A second Undo tap cannot pop an older set.
    mockedCancel.mockClear();
    useSessionStore.getState().undoLastSet();
    await flushRestCueNotificationQueue();
    expect(useSessionStore.getState().completedSets).toEqual(completedBefore);
    expect(useSessionStore.getState().lastSetUndo).toBeNull();
    expect(mockedCancel).not.toHaveBeenCalled();
  });

  it('undoes a <5-rep work set on Screen 3 and clears transient missed-rep feedback', async () => {
    resetStore({ battery: 'half' });
    useSessionStore.getState().startEmptyBar();
    advanceToWorkSetOne();
    const beforeSet = useSessionStore.getState();
    const preSetPlates = [...beforeSet.loadedPlatesPerSideKg];
    const completedBefore = [...beforeSet.completedSets];

    useSessionStore.getState().completeCurrentSet(3);
    const restState = useSessionStore.getState();
    expect(restState.phase).toBe('rest');
    expect(restState.lastSetFeedback).toMatchObject({
      role: 'work',
      actualReps: 3,
      targetReps: 5,
    });
    expect(restState.completedSets[restState.completedSets.length - 1]).toMatchObject({
      role: 'work',
      reps: 3,
      targetReps: 5,
    });
    expect(restState.lastSetUndo?.context).toBe('rest');

    await flushRestCueNotificationQueue();
    mockedCancel.mockClear();
    useSessionStore.getState().undoLastSet();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();

    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toEqual(completedBefore);
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preSetPlates);
    expect(afterUndo.lastSetFeedback).toBeNull();
    expect(afterUndo.restEndsAt).toBeNull();
    expect(afterUndo.lastSetUndo).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(currentPlannedSet()).toMatchObject({ role: 'work', ordinal: 1 });
  });

  it('undoes the final warm-up set on the Pre-work Set Breather', async () => {
    resetStore({ battery: 'low' });
    useSessionStore.getState().startEmptyBar();
    let preFinalPlates: number[] = [];
    let completedBeforeFinal = 0;
    let finalWarmup: PlannedSet | null = null;
    for (let guard = 0; guard < 12; guard += 1) {
      const state = useSessionStore.getState();
      if (state.phase !== 'active') {
        break;
      }
      const current = currentPlannedSet();
      if (!current || current.role !== 'warmup') {
        break;
      }
      const before = useSessionStore.getState();
      preFinalPlates = [...before.loadedPlatesPerSideKg];
      completedBeforeFinal = before.completedSets.length;
      finalWarmup = current;
      before.completeCurrentSet();
      if (useSessionStore.getState().phase === 'breather') {
        break;
      }
    }

    const breatherState = useSessionStore.getState();
    expect(breatherState.phase).toBe('breather');
    expect(finalWarmup?.role).toBe('warmup');
    expect(breatherState.lastSetUndo).toMatchObject({
      context: 'breather',
      set: {
        role: 'warmup',
        ordinal: finalWarmup?.ordinal,
      },
      previousLoadedPlatesPerSideKg: preFinalPlates,
    });
    expect(breatherState.completedSets).toHaveLength(completedBeforeFinal + 1);
    await flushRestCueNotificationQueue();
    mockedCancel.mockClear();

    useSessionStore.getState().undoLastSet();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();

    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toHaveLength(completedBeforeFinal);
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preFinalPlates);
    expect(afterUndo.breatherEndsAt).toBeNull();
    expect(afterUndo.restEndsAt).toBeNull();
    expect(afterUndo.lastSetFeedback).toBeNull();
    expect(afterUndo.lastSetUndo).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(currentPlannedSet()).toMatchObject({
      role: 'warmup',
      ordinal: finalWarmup?.ordinal,
    });
    if (finalWarmup) {
      expect(
        buildWidgetSnapshot(selectSessionStateForWidget(afterUndo)).nextLabel
      ).toBe(
        formatWidgetNextAction(
          'Squat',
          finalWarmup.reps,
          finalWarmup.weightKg,
          finalWarmup.weightKg <= 20
        )
      );
    }
    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      loadedPlatesPerSideKg: preFinalPlates,
      lastSetUndo: null,
      breatherEndsAt: null,
    });
    expect(persisted?.completedSets).toHaveLength(completedBeforeFinal);

    mockedCancel.mockClear();
    useSessionStore.getState().undoLastSet();
    await flushRestCueNotificationQueue();
    expect(useSessionStore.getState().completedSets).toHaveLength(
      completedBeforeFinal
    );
    expect(mockedCancel).not.toHaveBeenCalled();
  });

  it('undoes Lift N’s final work set on Screen 4 Station Shift and clears the pending shift', async () => {
    resetStore({ battery: 'full' });
    useSessionStore.getState().startEmptyBar();
    let preFinalPlates: number[] = [];
    let completedBeforeFinal = 0;
    let finalWorkSet: PlannedSet | null = null;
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
      if (state.phase !== 'active') {
        break;
      }
      const current = currentPlannedSet();
      if (!current) {
        break;
      }
      const before = useSessionStore.getState();
      const previousPlates = [...before.loadedPlatesPerSideKg];
      const previousCount = before.completedSets.length;
      before.completeCurrentSet();
      if (useSessionStore.getState().phase === 'stationShift') {
        preFinalPlates = previousPlates;
        completedBeforeFinal = previousCount;
        finalWorkSet = current;
        break;
      }
    }

    const stationState = useSessionStore.getState();
    expect(stationState.phase).toBe('stationShift');
    expect(stationState.pendingStationShift).not.toBeNull();
    expect(finalWorkSet?.role).toBe('work');
    expect(stationState.completedSets).toHaveLength(completedBeforeFinal + 1);
    expect(stationState.lastSetUndo).toMatchObject({
      context: 'stationShift',
      set: {
        liftId: 'squat',
        role: 'work',
        ordinal: finalWorkSet?.ordinal,
      },
      previousLoadedPlatesPerSideKg: preFinalPlates,
    });
    await flushRestCueNotificationQueue();
    mockedCancel.mockClear();

    useSessionStore.getState().undoLastSet();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();

    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toHaveLength(completedBeforeFinal);
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preFinalPlates);
    expect(afterUndo.pendingStationShift).toBeNull();
    expect(afterUndo.lastSetUndo).toBeNull();
    expect(afterUndo.restEndsAt).toBeNull();
    expect(afterUndo.breatherEndsAt).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(currentPlannedSet()).toMatchObject({
      liftId: 'squat',
      role: 'work',
      ordinal: finalWorkSet?.ordinal,
      weightKg: 70,
    });
    expect(
      buildWidgetSnapshot(selectSessionStateForWidget(afterUndo)).nextLabel
    ).toBe(expectedWidgetLabel(finalWorkSet as PlannedSet));

    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      loadedPlatesPerSideKg: preFinalPlates,
      pendingStationShift: null,
      lastSetUndo: null,
    });
    expect(persisted?.completedSets).toHaveLength(completedBeforeFinal);

    // Double-undo is a no-op.
    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().completedSets).toHaveLength(
      completedBeforeFinal
    );
  });

  it('offers no Undo on the exercise transition rest card, intermediate warm-ups, or final-warm-up rest fallback', async () => {
    resetStore({ battery: 'full' });
    useSessionStore.getState().startEmptyBar();

    // Intermediate warm-ups advance directly on Screen 2 with no undo marker.
    useSessionStore.getState().completeCurrentSet();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.lastSetUndo).toBeNull();
    expect(selectUndoableSet(state)).toBeNull();
    const afterWarmupCount = state.completedSets.length;
    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().completedSets).toHaveLength(
      afterWarmupCount
    );

    // Finish the warm-up ramp into the breather, then continue into the
    // exercise transition rest card: no undo link there.
    for (let guard = 0; guard < 120; guard += 1) {
      state = useSessionStore.getState();
      if (state.phase === 'stationShift') {
        break;
      }
      if (state.phase === 'rest') {
        state.finishRest();
        continue;
      }
      if (state.phase === 'breather') {
        state.skipBreather();
        continue;
      }
      if (state.phase === 'active') {
        state.completeCurrentSet();
      }
    }
    expect(useSessionStore.getState().phase).toBe('stationShift');
    expect(selectUndoableSet(useSessionStore.getState())?.context).toBe(
      'stationShift'
    );
    useSessionStore.getState().continueStationShift();
    state = useSessionStore.getState();
    expect(state.phase).toBe('breather');
    expect(state.lastSetUndo).toBeNull();
    expect(selectUndoableSet(state)).toBeNull();
    const completedAtTransition = state.completedSets.length;
    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().completedSets).toHaveLength(
      completedAtTransition
    );

    // S3A: legacy breather preference off still opens the breather with Undo.
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    resetStore({ battery: 'low' });
    useSessionStore.getState().startEmptyBar();
    for (let guard = 0; guard < 8; guard += 1) {
      const currentState = useSessionStore.getState();
      if (currentState.phase === 'breather') {
        break;
      }
      const current = currentPlannedSet();
      if (!current) {
        break;
      }
      currentState.completeCurrentSet();
    }
    state = useSessionStore.getState();
    expect(state.phase).toBe('breather');
    expect(state.completedSets[state.completedSets.length - 1]?.role).toBe(
      'warmup'
    );
    expect(selectUndoableSet(state)?.context).toBe('breather');
    const countBeforeUndo = state.completedSets.length;
    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toHaveLength(
      countBeforeUndo - 1
    );
  });

  it('ignores Undo when there is no undoable marker or the phase does not match', () => {
    resetStore({ phase: 'active' });
    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toEqual([]);

    resetStore({ phase: 'rest' });
    expect(selectUndoableSet(useSessionStore.getState())).toBeNull();
    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().phase).toBe('rest');
  });
});
