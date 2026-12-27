import * as Notifications from 'expo-notifications';
import {
  ACTIVE_REST_COUNTDOWN_COPY,
  ACTIVE_REST_TIMER_CHANNEL_COPY,
  allActiveRestCountdownCopy,
  formatExerciseTransitionCountdownCopy,
  formatPreworkBreatherCountdownCopy,
  formatRestCountdownCopy,
} from '../copy/notificationsCopy';
import {
  BANNED_NOTIFICATION_TERMS,
  allNotificationCopy,
  containsMissedWorkoutCount,
  findBannedNotificationTerms,
} from '../notifications/notificationCopy';
import {
  findDateSuppressionViolations,
} from '../copy/dateSuppressionPolicy';
import { STATION_SHIFT_POLICY } from '../copy/stationShiftCopy';
import {
  ACTIVE_REST_NOTIFICATION_ID,
  ACTIVE_REST_NOTIFICATION_NATIVE_ID,
  ACTIVE_REST_TIMER_CHANNEL_ID,
  TINY_LIFTS_COUNTDOWN_NATIVE_MODULE,
  getTinyLiftsCountdownNativeModule,
  hideActiveRestCountdownNative,
  resetTinyLiftsCountdownNativeModuleCache,
  showActiveRestCountdownNative,
  type TinyLiftsCountdownNativeModule,
} from '../notifications/activeRestCountdownNative';
import {
  clearActiveRestCountdownNotification,
  flushActiveRestCountdownQueue,
  resolveActiveRestCountdown,
  syncActiveRestCountdownNotification,
  type ActiveRestCountdownSessionState,
} from '../notifications/activeRestCountdownNotification';
import { BREATHER_DURATION_MS } from '../breather/breatherTimer';
import {
  expandPlanSets,
  generateSessionPlan,
  type BatteryLevel,
  type CompletedSetRecord,
  type WorkoutId,
} from '../program/programEngine';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentConfig,
} from '../settings/settings';
import type { WorkingWeightsKg } from '../program/liftWeights';

const mockedSchedule = jest.mocked(Notifications.scheduleNotificationAsync);
const baseTime = Date.parse('2026-06-15T12:00:00.000Z');
const fixtureWeights: WorkingWeightsKg = {
  squat: 70,
  'bench-press': 50,
  'barbell-row': 45,
  'overhead-press': 40,
  deadlift: 85,
};

function defaultEquipment(): EquipmentConfig {
  return deriveEquipmentConfig(cloneDefaultSettings().equipment);
}

function planSets(
  workoutId: WorkoutId,
  battery: BatteryLevel,
  liftWeights: WorkingWeightsKg,
  equipmentConfig: EquipmentConfig = defaultEquipment()
) {
  const plan = generateSessionPlan(
    'stronglifts-5x5',
    workoutId,
    battery,
    {
      barWeightKg: equipmentConfig.barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      maxLoadKg: equipmentConfig.maxLoadKg,
    },
    liftWeights
  );
  return expandPlanSets(plan, liftWeights);
}

function completedSetsFrom(
  sets: ReturnType<typeof planSets>,
  count: number
): CompletedSetRecord[] {
  return sets.slice(0, count).map((set) => ({
    liftId: set.liftId,
    role: set.role,
    ordinal: set.ordinal,
    reps: set.reps,
    targetReps: set.reps,
    targetWeightKg: set.weightKg,
  }));
}

function baseState(
  overrides: Partial<ActiveRestCountdownSessionState> = {}
): ActiveRestCountdownSessionState {
  return {
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    sessionExtended: false,
    liftWeights: fixtureWeights,
    completedSets: [],
    loadedPlatesPerSideKg: [],
    restEndsAt: null,
    breatherEndsAt: null,
    equipmentConfig: defaultEquipment(),
    ...overrides,
  };
}

function restStateAfterFirstWorkSet(
  liftWeights: WorkingWeightsKg = fixtureWeights
): ActiveRestCountdownSessionState {
  const equipmentConfig = defaultEquipment();
  const sets = planSets('A', 'full', liftWeights, equipmentConfig);
  const squatWarmups = sets.filter(
    (set) => set.liftId === 'squat' && set.role === 'warmup'
  ).length;
  const completedSets = completedSetsFrom(sets, squatWarmups + 1);
  return baseState({
    phase: 'rest',
    liftWeights,
    equipmentConfig,
    completedSets,
    loadedPlatesPerSideKg: [25],
    restEndsAt: baseTime + REST_DURATION_MS,
  });
}

function transitionRestState(
  liftWeights: WorkingWeightsKg = fixtureWeights
): ActiveRestCountdownSessionState {
  const equipmentConfig = defaultEquipment();
  const sets = planSets('A', 'full', liftWeights, equipmentConfig);
  const squatSets = sets.filter((set) => set.liftId === 'squat').length;
  return baseState({
    phase: 'breather',
    liftWeights,
    equipmentConfig,
    completedSets: completedSetsFrom(sets, squatSets),
    loadedPlatesPerSideKg: [25],
    breatherEndsAt: baseTime + REST_DURATION_MS,
  });
}

function preworkBreatherState(
  liftWeights: WorkingWeightsKg = fixtureWeights
): ActiveRestCountdownSessionState {
  const equipmentConfig = defaultEquipment();
  const sets = planSets('A', 'full', liftWeights, equipmentConfig);
  const squatWarmups = sets.filter(
    (set) => set.liftId === 'squat' && set.role === 'warmup'
  ).length;
  return baseState({
    phase: 'breather',
    liftWeights,
    equipmentConfig,
    completedSets: completedSetsFrom(sets, squatWarmups),
    loadedPlatesPerSideKg: [20],
    breatherEndsAt: baseTime + BREATHER_DURATION_MS,
  });
}

function createNativeModule() {
  const nativeModule: TinyLiftsCountdownNativeModule = {
    showCountdownAsync: jest.fn(() => Promise.resolve(true)),
    hideCountdownAsync: jest.fn(() => Promise.resolve()),
  };
  return nativeModule;
}

describe('Active rest countdown copy', () => {
  it('builds Screen 3 rest copy for work and warm-up sets', () => {
    const work = formatRestCountdownCopy({
      liftName: 'Squat',
      role: 'work',
      ordinal: 2,
      totalInRole: 5,
      reps: 5,
      achievedWeightKg: 70,
    });
    expect(work.title).toBe('Rest · Next: Squat (Set 2 of 5)');
    expect(work.body).toBe('Target: 5 clean reps · 70 kg');

    const warmup = formatRestCountdownCopy({
      liftName: 'Squat',
      role: 'warmup',
      ordinal: 2,
      totalInRole: 4,
      reps: 5,
      achievedWeightKg: 40,
    });
    expect(warmup.title).toBe('Rest · Next: Squat (Warm-up 2)');
    expect(warmup.body).toContain('40 kg');
  });

  it('builds exercise transition and pre-work breather copy including empty bar', () => {
    const transition = formatExerciseTransitionCountdownCopy({
      liftName: 'Bench press',
      role: 'warmup',
      ordinal: 1,
      achievedWeightKg: 30,
      barWeightKg: 20,
      isEmptyBar: false,
    });
    expect(transition.title).toBe(
      'Rest · Next: Bench press (Warm-up 1)'
    );
    expect(transition.body).toBe(
      `30 kg · ${ACTIVE_REST_COUNTDOWN_COPY.restReassurance}`
    );

    const emptyBar = formatExerciseTransitionCountdownCopy({
      liftName: 'Bench press',
      role: 'work',
      ordinal: 1,
      achievedWeightKg: 20,
      barWeightKg: 20,
      isEmptyBar: true,
    });
    expect(emptyBar.body).toBe(
      `Empty bar (20 kg) · ${ACTIVE_REST_COUNTDOWN_COPY.restReassurance}`
    );

    const breather = formatPreworkBreatherCountdownCopy({
      liftName: 'Squat',
      achievedWeightKg: 70,
    });
    expect(breather.title).toBe('Breather · Next: Squat (Work set 1)');
    expect(breather.body).toBe(
      `70 kg · ${ACTIVE_REST_COUNTDOWN_COPY.breatherBodySuffix}`
    );
  });

  it('keeps countdown and channel copy D1A, E1A, tone, and stall-counter compliant', () => {
    const copy = [
      ...allActiveRestCountdownCopy(),
      ...allNotificationCopy(),
    ];
    expect(ACTIVE_REST_TIMER_CHANNEL_COPY.name.trim().length).toBeGreaterThan(0);
    for (const text of copy) {
      expect(findDateSuppressionViolations(text)).toEqual([]);
      expect(findBannedNotificationTerms(text)).toEqual([]);
      expect(containsMissedWorkoutCount(text)).toBe(false);
      expect(text).not.toMatch(STATION_SHIFT_POLICY.bannedHardwarePattern);
      expect(text).not.toMatch(/\b(?:1\/3|2\/3|Try \d of \d)\b/i);
    }
    expect(BANNED_NOTIFICATION_TERMS.length).toBeGreaterThan(0);
  });
});

describe('Active rest countdown resolver', () => {
  it('resolves Screen 3 rest for the upcoming work set with achieved weight', () => {
    const state = restStateAfterFirstWorkSet();
    const payload = resolveActiveRestCountdown(state, baseTime);

    expect(payload).toEqual({
      kind: 'rest',
      title: 'Rest · Next: Squat (Set 2 of 5)',
      body: 'Target: 5 clean reps · 70 kg',
      endsAt: baseTime + REST_DURATION_MS,
      liftId: 'squat',
    });

    const rounded = resolveActiveRestCountdown(
      restStateAfterFirstWorkSet({ squat: 73 }),
      baseTime
    );
    expect(rounded?.title).toBe('Rest · Next: Squat (Set 2 of 5)');
    expect(rounded?.body).toContain('72.5 kg');
  });

  it('resolves warm-up set labels on Screen 3 rest', () => {
    const equipmentConfig = defaultEquipment();
    const sets = planSets('A', 'full', fixtureWeights, equipmentConfig);
    const warmups = sets.filter(
      (set) => set.liftId === 'squat' && set.role === 'warmup'
    );
    const state = baseState({
      phase: 'rest',
      completedSets: completedSetsFrom(sets, 1),
      loadedPlatesPerSideKg: [5],
      restEndsAt: baseTime + REST_DURATION_MS,
    });
    const payload = resolveActiveRestCountdown(state, baseTime);
    expect(payload?.title).toBe('Rest · Next: Squat (Warm-up 2)');
    expect(payload?.body).toContain(`${warmups[1].weightKg} kg`);
  });

  it('resolves loaded and empty-bar Exercise Transition Rest Card copy', () => {
    const payload = resolveActiveRestCountdown(
      transitionRestState(),
      baseTime
    );
    expect(payload?.kind).toBe('transition-rest');
    expect(payload?.title).toBe('Rest · Next: Bench press (Warm-up 1)');
    expect(payload?.body).toBe(
      `Empty bar (20 kg) · ${ACTIVE_REST_COUNTDOWN_COPY.restReassurance}`
    );
    expect(payload?.endsAt).toBe(baseTime + REST_DURATION_MS);

    const loaded = resolveActiveRestCountdown(
      transitionRestState({ ...fixtureWeights, 'bench-press': 70 }),
      baseTime
    );
    expect(loaded?.kind).toBe('transition-rest');
    expect(loaded?.body).toBe(
      `30 kg · ${ACTIVE_REST_COUNTDOWN_COPY.restReassurance}`
    );
  });

  it('resolves Pre-work Set Breather copy', () => {
    const payload = resolveActiveRestCountdown(
      preworkBreatherState(),
      baseTime
    );
    expect(payload).toEqual({
      kind: 'breather',
      title: 'Breather · Next: Squat (Work set 1)',
      body: '70 kg · Take a breath before starting.',
      endsAt: baseTime + BREATHER_DURATION_MS,
      liftId: 'squat',
    });
  });

  it('returns null for non-timer, missing-timestamp, and expired states', () => {
    expect(resolveActiveRestCountdown(baseState(), baseTime)).toBeNull();
    expect(
      resolveActiveRestCountdown(
        restStateAfterFirstWorkSet(),
        baseTime + REST_DURATION_MS
      )
    ).toBeNull();
    expect(
      resolveActiveRestCountdown(
        preworkBreatherState(),
        baseTime + BREATHER_DURATION_MS + 1
      )
    ).toBeNull();
    expect(
      resolveActiveRestCountdown(
        baseState({ phase: 'rest', restEndsAt: null }),
        baseTime
      )
    ).toBeNull();
  });
});

describe('Active rest countdown lifecycle sync', () => {
  beforeEach(async () => {
    await flushActiveRestCountdownQueue();
    jest.clearAllMocks();
  });

  it('posts/updates the countdown for all three timers without scheduling expo-notifications', async () => {
    const nativeModule = createNativeModule();
    const hasPermission = jest.fn(() => Promise.resolve(true));
    const rest = restStateAfterFirstWorkSet();
    const expectedRest = resolveActiveRestCountdown(rest, baseTime)!;

    await expect(
      syncActiveRestCountdownNotification(rest, {
        now: baseTime,
        nativeModule,
        hasPermission,
      })
    ).resolves.toBe(true);
    expect(nativeModule.showCountdownAsync).toHaveBeenCalledWith(
      expectedRest.title,
      expectedRest.body,
      rest.restEndsAt
    );
    expect(mockedSchedule).not.toHaveBeenCalled();

    const transition = transitionRestState();
    const expectedTransition = resolveActiveRestCountdown(
      transition,
      baseTime
    )!;
    await syncActiveRestCountdownNotification(transition, {
      now: baseTime,
      nativeModule,
      hasPermission,
    });
    expect(nativeModule.showCountdownAsync).toHaveBeenLastCalledWith(
      expectedTransition.title,
      expectedTransition.body,
      transition.breatherEndsAt
    );

    const breather = preworkBreatherState();
    const expectedBreather = resolveActiveRestCountdown(breather, baseTime)!;
    await syncActiveRestCountdownNotification(breather, {
      now: baseTime,
      nativeModule,
      hasPermission,
    });
    expect(nativeModule.showCountdownAsync).toHaveBeenLastCalledWith(
      expectedBreather.title,
      expectedBreather.body,
      breather.breatherEndsAt
    );
    expect(nativeModule.showCountdownAsync).toHaveBeenCalledTimes(3);
    expect(nativeModule.hideCountdownAsync).not.toHaveBeenCalled();
  });

  it('replaces silently on +30s with the same countdown payload and updated endsAt', async () => {
    const nativeModule = createNativeModule();
    const hasPermission = () => Promise.resolve(true);
    const rest = restStateAfterFirstWorkSet();
    const extendedEndsAt = rest.restEndsAt! + 30_000;

    await syncActiveRestCountdownNotification(rest, {
      now: baseTime,
      nativeModule,
      hasPermission,
    });
    await syncActiveRestCountdownNotification(
      { ...rest, restEndsAt: extendedEndsAt },
      { now: baseTime, nativeModule, hasPermission }
    );

    const calls = jest.mocked(nativeModule.showCountdownAsync).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toBe(calls[1][0]);
    expect(calls[0][1]).toBe(calls[1][1]);
    expect(calls[0][2]).toBe(rest.restEndsAt);
    expect(calls[1][2]).toBe(extendedEndsAt);
    expect(nativeModule.hideCountdownAsync).not.toHaveBeenCalled();
    expect(ACTIVE_REST_NOTIFICATION_ID).toBe(
      'tinylifts-active-rest-countdown'
    );
    expect(ACTIVE_REST_NOTIFICATION_NATIVE_ID).toBe(1701);
    expect(ACTIVE_REST_TIMER_CHANNEL_ID).toBe(
      'tiny-lifts-active-rest-timer'
    );
    expect(TINY_LIFTS_COUNTDOWN_NATIVE_MODULE).toBe('TinyLiftsCountdown');
  });

  it('cancels on skip/undo/session commit/start-fresh/expiry and foreground reconciliation', async () => {
    const nativeModule = createNativeModule();
    const hasPermission = () => Promise.resolve(true);
    const rest = restStateAfterFirstWorkSet();

    await syncActiveRestCountdownNotification(rest, {
      now: baseTime,
      nativeModule,
      hasPermission,
    });
    expect(nativeModule.showCountdownAsync).toHaveBeenCalledTimes(1);

    // Skip rest / Undo / Screen 5 commit / Start fresh all leave the timer.
    for (const phase of ['active', 'banked', 'launch'] as const) {
      await syncActiveRestCountdownNotification(
        baseState({ phase, restEndsAt: null, breatherEndsAt: null }),
        { now: baseTime, nativeModule, hasPermission }
      );
    }
    expect(nativeModule.hideCountdownAsync).toHaveBeenCalledTimes(3);
    expect(nativeModule.showCountdownAsync).toHaveBeenCalledTimes(1);

    // Foreground reconciliation keeps an active timer and clears expired ones.
    jest.mocked(nativeModule.hideCountdownAsync).mockClear();
    await syncActiveRestCountdownNotification(rest, {
      now: baseTime + 1_000,
      nativeModule,
      hasPermission,
    });
    expect(nativeModule.showCountdownAsync).toHaveBeenCalledTimes(2);
    expect(nativeModule.hideCountdownAsync).not.toHaveBeenCalled();

    await syncActiveRestCountdownNotification(rest, {
      now: rest.restEndsAt!,
      nativeModule,
      hasPermission,
    });
    expect(nativeModule.hideCountdownAsync).toHaveBeenCalledTimes(1);

    await clearActiveRestCountdownNotification({ nativeModule });
    expect(nativeModule.hideCountdownAsync).toHaveBeenCalledTimes(2);
  });

  it('no-ops cleanly when permission is denied, non-Android, or the native module is absent', async () => {
    const deniedModule = createNativeModule();
    const deniedPermission = jest.fn(() => Promise.resolve(false));
    await expect(
      syncActiveRestCountdownNotification(restStateAfterFirstWorkSet(), {
        now: baseTime,
        nativeModule: deniedModule,
        hasPermission: deniedPermission,
      })
    ).resolves.toBe(false);
    expect(deniedModule.showCountdownAsync).not.toHaveBeenCalled();
    expect(deniedModule.hideCountdownAsync).toHaveBeenCalledTimes(1);
    expect(deniedPermission).toHaveBeenCalledTimes(1);

    resetTinyLiftsCountdownNativeModuleCache();
    expect(getTinyLiftsCountdownNativeModule('ios')).toBeNull();
    expect(getTinyLiftsCountdownNativeModule('web')).toBeNull();
    await expect(
      syncActiveRestCountdownNotification(restStateAfterFirstWorkSet(), {
        now: baseTime,
        nativeModule: null,
        hasPermission: () => Promise.resolve(true),
      })
    ).resolves.toBe(false);
    await expect(
      syncActiveRestCountdownNotification(restStateAfterFirstWorkSet(), {
        now: baseTime,
        platformOs: 'ios',
        hasPermission: () => Promise.resolve(true),
      })
    ).resolves.toBe(false);
    await expect(
      clearActiveRestCountdownNotification({ nativeModule: null })
    ).resolves.toBe(false);
  });

  it('bridge helpers return false when the native module is missing or throws', async () => {
    const nativeModule = createNativeModule();
    await expect(
      showActiveRestCountdownNative('Title', 'Body', baseTime, nativeModule)
    ).resolves.toBe(true);
    expect(nativeModule.showCountdownAsync).toHaveBeenCalledWith(
      'Title',
      'Body',
      baseTime
    );
    await expect(
      hideActiveRestCountdownNative(nativeModule)
    ).resolves.toBe(true);

    await expect(
      showActiveRestCountdownNative('Title', 'Body', baseTime, null)
    ).resolves.toBe(false);
    await expect(hideActiveRestCountdownNative(null)).resolves.toBe(false);

    const throwingModule: TinyLiftsCountdownNativeModule = {
      showCountdownAsync: jest.fn(() => Promise.reject(new Error('gone'))),
      hideCountdownAsync: jest.fn(() => Promise.reject(new Error('gone'))),
    };
    await expect(
      showActiveRestCountdownNative('Title', 'Body', baseTime, throwingModule)
    ).resolves.toBe(false);
    await expect(
      hideActiveRestCountdownNative(throwingModule)
    ).resolves.toBe(false);
  });
});
