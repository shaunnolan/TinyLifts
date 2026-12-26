import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { findBannedNotificationTerms } from '../notifications/notificationCopy';
import { NOTIFICATION_CHANNEL_ID } from '../notifications/notificationScheduler';
import {
  buildRestCueNotificationRequest,
  cancelRestCueNotification,
  flushRestCueNotificationQueue,
  REST_CUE_NOTIFICATION_COPY,
  REST_CUE_NOTIFICATION_IDENTIFIER,
  REST_CUE_NOTIFICATION_KIND,
  scheduleRestCueNotification,
} from '../notifications/restCueNotification';
import {
  getRestCueDelaySeconds,
  getRestCueRemainingMs,
  getRestCueTargetAt,
  REST_CUE_LEAD_TIME_MS,
  shouldScheduleRestCue,
} from '../rest/restCueSchedule';
import { REST_DURATION_MS } from '../rest/restTimer';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  clearActiveSessionStorage,
  flushActiveSessionPersistence,
  loadActiveSession,
} from '../storage/activeSessionStorage';

const mockedSchedule = jest.mocked(Notifications.scheduleNotificationAsync);
const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);
const mockedGetPermissions = jest.mocked(Notifications.getPermissionsAsync);
const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

function grantPermission() {
  mockedGetPermissions.mockResolvedValue({
    status: 'granted',
    granted: true,
    canAskAgain: true,
    expires: 'never',
  } as never);
}

function denyPermission() {
  mockedGetPermissions.mockResolvedValue({
    status: 'denied',
    granted: false,
    canAskAgain: false,
    expires: 'never',
  } as never);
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

const restCompletedSets = [
  { liftId: 'squat' as const, role: 'warmup' as const, ordinal: 1, reps: 5, targetReps: 5, targetWeightKg: 30 },
  { liftId: 'squat' as const, role: 'work' as const, ordinal: 1, reps: 5, targetReps: 5, targetWeightKg: 70 },
];

function seedRestState(overrides: Record<string, unknown> = {}) {
  resetStore({
    phase: 'rest',
    battery: 'half',
    completedSets: restCompletedSets,
    loadedPlatesPerSideKg: [25],
    restEndsAt: baseTime + REST_DURATION_MS,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: getRestCueTargetAt(baseTime + REST_DURATION_MS),
    lastSetUndo: {
      context: 'rest',
      set: restCompletedSets[1],
      previousLoadedPlatesPerSideKg: [],
      liveProgressionDelta: null,
    },
    ...overrides,
  });
}

describe('Drift-free rest cue scheduling and cancellation', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    await AsyncStorage.clear();
    await clearActiveSessionStorage();
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: true,
    });
    resetStore();
    jest.clearAllMocks();
    grantPermission();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('derives the T-minus 30s cue target and delay from the saved end timestamp', () => {
    expect(REST_CUE_LEAD_TIME_MS).toBe(30_000);
    expect(getRestCueTargetAt(baseTime + 180_000)).toBe(baseTime + 150_000);
    expect(getRestCueRemainingMs(baseTime + 180_000, baseTime)).toBe(180_000);
    expect(getRestCueRemainingMs(baseTime + 180_000, baseTime + 200_000)).toBe(
      0
    );
    expect(getRestCueDelaySeconds(baseTime + 150_000, baseTime)).toBe(150);
    expect(getRestCueDelaySeconds(baseTime + 150_001, baseTime)).toBe(151);
    expect(getRestCueDelaySeconds(baseTime - 5_000, baseTime)).toBe(1);
  });

  it('schedules only for active Screen 3 work-set rest strictly above 30s remaining and not already fired', () => {
    const base = {
      phase: 'rest' as const,
      restEndsAt: baseTime + 180_000,
      restCuePlayed: false,
      restCueScheduledFor: null,
      now: baseTime,
    };
    expect(shouldScheduleRestCue(base)).toBe(true);
    expect(
      shouldScheduleRestCue({
        ...base,
        restEndsAt: baseTime + 30_001,
      })
    ).toBe(true);
    expect(
      shouldScheduleRestCue({
        ...base,
        restEndsAt: baseTime + 30_000,
      })
    ).toBe(false);
    expect(
      shouldScheduleRestCue({
        ...base,
        restEndsAt: baseTime,
      })
    ).toBe(false);
    expect(
      shouldScheduleRestCue({
        ...base,
        restEndsAt: baseTime - 10_000,
      })
    ).toBe(false);
    expect(
      shouldScheduleRestCue({
        ...base,
        restCuePlayed: true,
      })
    ).toBe(false);
    expect(
      shouldScheduleRestCue({
        ...base,
        isWorkSetRest: false,
      })
    ).toBe(false);
    expect(
      shouldScheduleRestCue({
        ...base,
        restCueScheduledFor: getRestCueTargetAt(base.restEndsAt),
      })
    ).toBe(false);
    expect(
      shouldScheduleRestCue({
        ...base,
        restCueScheduledFor: getRestCueTargetAt(base.restEndsAt) - 30_000,
      })
    ).toBe(true);

    for (const phase of [
      'launch',
      'active',
      'breather',
      'stationShift',
      'banked',
    ] as const) {
      expect(
        shouldScheduleRestCue({
          ...base,
          phase,
        })
      ).toBe(false);
    }
    expect(
      shouldScheduleRestCue({
        ...base,
        restEndsAt: null,
      })
    ).toBe(false);
  });

  it('builds one-time-interval cue requests that honor cue mode and never schedule at 0:00', () => {
    const targetAt = baseTime + 150_000;
    const soundRequest = buildRestCueNotificationRequest({
      targetAt,
      now: baseTime,
      cueMode: 'sound-and-haptics',
    });
    expect(soundRequest).toEqual({
      identifier: REST_CUE_NOTIFICATION_IDENTIFIER,
      content: {
        title: REST_CUE_NOTIFICATION_COPY.title,
        body: REST_CUE_NOTIFICATION_COPY.body,
        sound: true,
        color: expect.any(String),
        data: { kind: REST_CUE_NOTIFICATION_KIND },
      },
      trigger: {
        type: 'timeInterval',
        seconds: 150,
        repeats: false,
        channelId: NOTIFICATION_CHANNEL_ID,
      },
    });
    expect(
      findBannedNotificationTerms(soundRequest?.content.body ?? '')
    ).toEqual([]);

    const hapticsRequest = buildRestCueNotificationRequest({
      targetAt,
      now: baseTime,
      cueMode: 'haptics-only',
    });
    expect(hapticsRequest?.content.sound).toBe(false);

    expect(
      buildRestCueNotificationRequest({
        targetAt,
        now: baseTime,
        cueMode: 'off',
      })
    ).toBeNull();
    expect(
      buildRestCueNotificationRequest({
        targetAt: baseTime,
        now: baseTime,
        cueMode: 'sound-and-haptics',
      })
    ).toBeNull();
    expect(
      buildRestCueNotificationRequest({
        targetAt: baseTime - 1,
        now: baseTime,
        cueMode: 'sound-and-haptics',
      })
    ).toBeNull();
  });

  it('schedules/cancels the local cue by identifier and honors permission and silent mode', async () => {
    await scheduleRestCueNotification({
      targetAt: baseTime + 150_000,
      now: baseTime,
      cueMode: 'sound-and-haptics',
    });
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
    expect(mockedSchedule.mock.calls[0][0].identifier).toBe(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      (
        mockedSchedule.mock.calls[0][0].trigger as {
          seconds?: number;
        }
      ).seconds
    ).toBe(150);

    mockedSchedule.mockClear();
    mockedCancel.mockClear();
    await cancelRestCueNotification();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(mockedSchedule).not.toHaveBeenCalled();

    mockedSchedule.mockClear();
    await scheduleRestCueNotification({
      targetAt: baseTime + 150_000,
      now: baseTime,
      cueMode: 'off',
    });
    expect(mockedSchedule).not.toHaveBeenCalled();

    denyPermission();
    mockedCancel.mockClear();
    await scheduleRestCueNotification({
      targetAt: baseTime + 150_000,
      now: baseTime,
      cueMode: 'sound-and-haptics',
    });
    expect(mockedSchedule).not.toHaveBeenCalled();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
  });

  it('recomputes restEndsAt, persists +30s, cancels/reschedules, caps at 7:00, and re-arms only strictly above 1:00', async () => {
    seedRestState();
    await flushActiveSessionPersistence();
    mockedCancel.mockClear();
    jest.setSystemTime(baseTime + 10_000);
    useSessionStore.getState().extendRest();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();

    let state = useSessionStore.getState();
    expect(state.restEndsAt).toBe(baseTime + REST_DURATION_MS + 30_000);
    expect(state.restDurationMs).toBe(REST_DURATION_MS + 30_000);
    expect(state.restCueScheduledFor).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).toMatchObject({
      restEndsAt: baseTime + REST_DURATION_MS + 30_000,
      restDurationMs: REST_DURATION_MS + 30_000,
      lastActiveAt: baseTime + 10_000,
      restCueScheduledFor: null,
    });

    // Cue already fired, small bumps stay spent until pushed strictly > 1:00.
    seedRestState({
      restEndsAt: baseTime + 15_000,
      restDurationMs: 15_000,
      restCuePlayed: true,
    });
    useSessionStore.getState().extendRest();
    state = useSessionStore.getState();
    expect(state.restEndsAt).toBe(baseTime + 45_000);
    expect(state.restCuePlayed).toBe(true);
    useSessionStore.getState().extendRest();
    state = useSessionStore.getState();
    expect(state.restEndsAt).toBe(baseTime + 75_000);
    expect(state.restCuePlayed).toBe(false);
    expect(state.restCueScheduledFor).toBeNull();

    // 7:00 ceiling.
    jest.setSystemTime(baseTime);
    seedRestState({
      restEndsAt: baseTime + 405_000,
      restDurationMs: 420_000,
      restCueScheduledFor: null,
    });
    useSessionStore.getState().extendRest();
    state = useSessionStore.getState();
    expect(state.restEndsAt).toBe(baseTime + 420_000);
    expect(state.restCuePlayed).toBe(false);
  });

  it('persists cue fired/scheduled transient flags and cancels the pending cue when fired', async () => {
    seedRestState({ restCueScheduledFor: null });
    const targetAt = getRestCueTargetAt(baseTime + REST_DURATION_MS);
    useSessionStore.getState().markRestCueScheduled(targetAt - 1);
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();
    useSessionStore.getState().markRestCueScheduled(targetAt);
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().restCueScheduledFor).toBe(targetAt);
    expect((await loadActiveSession())?.restCueScheduledFor).toBe(targetAt);

    mockedCancel.mockClear();
    useSessionStore.getState().markRestCuePlayed();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().restCuePlayed).toBe(true);
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).toMatchObject({
      restCuePlayed: true,
      restCueScheduledFor: null,
    });

    seedRestState();
    useSessionStore.getState().clearRestCueScheduled();
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();
    expect((await loadActiveSession())?.restCueScheduledFor).toBeNull();
  });

  it('cancels any pending cue on Skip rest, Undo, Save & leave, Discard, Bank today, reset, and Screen 5', async () => {
    // Skip rest
    seedRestState();
    mockedCancel.mockClear();
    useSessionStore.getState().skipRest();
    await flushRestCueNotificationQueue();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();
    expect(useSessionStore.getState().phase).toBe('active');

    // Expiry (finishRest)
    seedRestState();
    mockedCancel.mockClear();
    useSessionStore.getState().finishRest();
    await flushRestCueNotificationQueue();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();

    // Undo
    seedRestState();
    mockedCancel.mockClear();
    useSessionStore.getState().undoLastSet();
    await flushRestCueNotificationQueue();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();

    // Save & leave cancels and clears scheduled flag in snapshot.
    seedRestState();
    mockedCancel.mockClear();
    useSessionStore.getState().saveAndLeaveSession();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      useSessionStore.getState().savedActiveSession?.restCueScheduledFor
    ).toBeNull();
    expect((await loadActiveSession())?.restCueScheduledFor).toBeNull();

    // Discard
    seedRestState();
    mockedCancel.mockClear();
    useSessionStore.getState().discardActiveSession();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).toBeNull();

    // Bank today & head home
    resetStore({
      phase: 'active',
      completedSets: [restCompletedSets[0]],
    });
    mockedCancel.mockClear();
    useSessionStore.getState().bankSession();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().phase).toBe('banked');
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).toBeNull();

    // Reset to Launch
    seedRestState();
    mockedCancel.mockClear();
    useSessionStore.getState().resetToLaunch();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );

    // Reaching Screen 5 (ensureSessionCommitted)
    resetStore({
      phase: 'active',
      completedSets: [restCompletedSets[0]],
    });
    mockedCancel.mockClear();
    useSessionStore.getState().ensureSessionCommitted();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().phase).toBe('banked');
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).toBeNull();
  });

  it('cancels the pending cue when the final set auto-banks into Screen 5', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    for (let guard = 0; guard < 8; guard += 1) {
      const state = useSessionStore.getState();
      if (state.phase === 'breather') {
        state.skipBreather();
        continue;
      }
      if (state.phase === 'active') {
        const next = state.completedSets.length;
        if (next >= 4) {
          break;
        }
        state.completeCurrentSet();
      }
    }
    expect(useSessionStore.getState().phase).toBe('active');
    await flushRestCueNotificationQueue();
    mockedCancel.mockClear();
    useSessionStore.getState().completeCurrentSet();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );

    useSessionStore.getState().finishReducedSession();
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    expect(useSessionStore.getState().phase).toBe('banked');
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).toBeNull();
  });

  it('writes the active-session key under tiny-lifts/active-session/v1', () => {
    expect(ACTIVE_SESSION_STORAGE_KEY).toBe(
      'tiny-lifts/active-session/v1'
    );
  });
});
