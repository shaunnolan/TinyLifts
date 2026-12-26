import React from 'react';
import { AppState, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as ExpoAudio from 'expo-audio';
import {
  act,
  cleanup,
  fireEvent,
  render,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  flushRestCueNotificationQueue,
  REST_CUE_NOTIFICATION_IDENTIFIER,
} from '../notifications/restCueNotification';
import {
  expandPlanSets,
  generateWarmupRamp,
  generateSessionPlan,
} from '../program/programEngine';
import { getRestCueTargetAt } from '../rest/restCueSchedule';
import { BREATHER_DURATION_MS } from '../breather/breatherTimer';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');
const mockedSchedule = jest.mocked(Notifications.scheduleNotificationAsync);
const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;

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
    battery: 'half',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 0,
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
    ...overrides,
  });
}

function completedSetsFor(liftId: 'squat', battery: 'low' | 'half' | 'full') {
  const plan = generateSessionPlan('stronglifts-5x5', 'A', battery);
  return expandPlanSets(plan)
    .filter((set) => set.liftId === liftId)
    .map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
      targetReps: set.reps,
      targetWeightKg: set.weightKg,
    }));
}

function lastScheduledSeconds(): number | undefined {
  const calls = mockedSchedule.mock.calls;
  const request = calls[calls.length - 1]?.[0];
  const trigger = request?.trigger as { seconds?: number } | undefined;
  return trigger?.seconds;
}

function restCueCancelCount(): number {
  return mockedCancel.mock.calls.filter(
    ([identifier]) => identifier === REST_CUE_NOTIFICATION_IDENTIFIER
  ).length;
}

describe('Timer screen T-minus 30s local cue wiring', () => {
  let vibrateSpy: jest.SpyInstance;
  let appStateListeners: Array<(state: string) => void>;

  beforeEach(async () => {
    await flushRestCueNotificationQueue();
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    jest.clearAllMocks();
    appStateListeners = [];
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation(((event: string, listener: (state: string) => void) => {
        if (event === 'change') {
          appStateListeners.push(listener);
        }
        return { remove: jest.fn() };
      }) as never);
    vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: true,
    });
    resetStore();
  });

  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('schedules one local cue for Screen 3 work-set rest and reschedules/cancels on +30s and Skip rest', async () => {
    const completedSets = completedSetsFor('squat', 'half');
    resetStore({
      phase: 'rest',
      battery: 'half',
      completedSets,
      loadedPlatesPerSideKg: [25],
      restEndsAt: baseTime + REST_DURATION_MS,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      restCueScheduledFor: null,
    });

    const screen = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
    });

    expect(mockedSchedule).toHaveBeenCalledTimes(1);
    const request = mockedSchedule.mock.calls[0][0];
    expect(request.identifier).toBe(REST_CUE_NOTIFICATION_IDENTIFIER);
    expect(lastScheduledSeconds()).toBe(150);
    expect(useSessionStore.getState().restCueScheduledFor).toBe(
      getRestCueTargetAt(baseTime + REST_DURATION_MS)
    );

    mockedSchedule.mockClear();
    mockedCancel.mockClear();
    await fireEvent.press(screen.getByTestId('rest-extend-button'));
    await act(async () => {
      await flushRestCueNotificationQueue();
    });
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
    expect(lastScheduledSeconds()).toBe(180);
    expect(useSessionStore.getState().restCueScheduledFor).toBe(
      getRestCueTargetAt(baseTime + REST_DURATION_MS + 30_000)
    );

    mockedCancel.mockClear();
    mockedSchedule.mockClear();
    await fireEvent.press(screen.getByTestId('rest-skip-button'));
    await act(async () => {
      await flushRestCueNotificationQueue();
    });
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(mockedSchedule).not.toHaveBeenCalled();
    await screen.unmount();
  });

  it('never schedules a local cue at or inside the final 30s or for an expired rest', async () => {
    resetStore({
      phase: 'rest',
      battery: 'half',
      completedSets: completedSetsFor('squat', 'half'),
      loadedPlatesPerSideKg: [25],
      restEndsAt: baseTime + 30_000,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: true,
      restCueScheduledFor: null,
    });
    const insideWindow = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
    });
    expect(mockedSchedule).not.toHaveBeenCalled();
    await insideWindow.unmount();

    resetStore({
      phase: 'rest',
      battery: 'half',
      completedSets: completedSetsFor('squat', 'half'),
      loadedPlatesPerSideKg: [25],
      restEndsAt: baseTime,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      restCueScheduledFor: null,
    });
    const expired = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
    });
    expect(mockedSchedule).not.toHaveBeenCalled();
    expect(useSessionStore.getState().phase).toBe('active');
    await expired.unmount();
  });

  it('does not cancel the pending cue merely on backgrounding/screen lock', async () => {
    resetStore({
      phase: 'rest',
      battery: 'half',
      completedSets: completedSetsFor('squat', 'half'),
      loadedPlatesPerSideKg: [25],
      restEndsAt: baseTime + REST_DURATION_MS,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      restCueScheduledFor: null,
    });
    const screen = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
    });
    const cancelCountAfterSchedule = restCueCancelCount();
    expect(mockedSchedule).toHaveBeenCalledTimes(1);

    await act(async () => {
      appStateListeners.forEach((listener) => listener('background'));
      appStateListeners.forEach((listener) => listener('active'));
      await flushRestCueNotificationQueue();
    });
    expect(restCueCancelCount()).toBe(cancelCountAfterSchedule);
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().restCueScheduledFor).toBe(
      getRestCueTargetAt(baseTime + REST_DURATION_MS)
    );
    await screen.unmount();
  });

  it('suppresses a duplicate in-app cue when returning inside the final 30s after the local cue was due', async () => {
    const restEndsAt = baseTime + 100_000;
    resetStore({
      phase: 'rest',
      battery: 'half',
      completedSets: completedSetsFor('squat', 'half'),
      loadedPlatesPerSideKg: [25],
      restEndsAt,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      restCueScheduledFor: null,
    });
    const screen = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
    });
    expect(useSessionStore.getState().restCueScheduledFor).toBe(
      getRestCueTargetAt(restEndsAt)
    );

    await act(async () => {
      appStateListeners.forEach((listener) => listener('background'));
    });
    jest.setSystemTime(baseTime + 80_000);
    await act(async () => {
      appStateListeners.forEach((listener) => listener('active'));
      await flushRestCueNotificationQueue();
    });
    await act(async () => {
      jest.advanceTimersByTime(1_000);
    });

    expect(useSessionStore.getState().restCuePlayed).toBe(true);
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    await screen.unmount();
  });

  it('never schedules the T-minus cue on the Pre-work Set Breather or the exercise transition rest card', async () => {
    resetStore({
      phase: 'breather',
      battery: 'low',
      completedSets: completedSetsFor('squat', 'low').filter(
        (set) => set.role === 'warmup'
      ),
      loadedPlatesPerSideKg: [10, 10],
      breatherEndsAt: baseTime + BREATHER_DURATION_MS,
    });
    const breather = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
      jest.advanceTimersByTime(30_250);
    });
    expect(breather.getByTestId('breather-screen')).toBeTruthy();
    expect(mockedSchedule).not.toHaveBeenCalled();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    await breather.unmount();

    resetStore({
      phase: 'breather',
      battery: 'full',
      completedSets: completedSetsFor('squat', 'full'),
      loadedPlatesPerSideKg: [25],
      breatherEndsAt: baseTime + REST_DURATION_MS,
    });
    const transition = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
    });
    expect(transition.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(mockedSchedule).not.toHaveBeenCalled();
    expect(restCueCancelCount()).toBe(0);
    await transition.unmount();
  });

  it('stays silent on the legacy final-warm-up rest fallback', async () => {
    const completedWarmups = generateWarmupRamp(70).map((step, index) => ({
      liftId: 'squat' as const,
      role: 'warmup' as const,
      ordinal: index + 1,
      reps: step.reps,
      targetReps: step.reps,
      targetWeightKg: step.weightKg,
    }));
    resetStore({
      phase: 'rest',
      battery: 'full',
      liftWeights: { squat: 70 },
      completedSets: completedWarmups,
      loadedPlatesPerSideKg: [5, 5, 5, 5],
      restEndsAt: baseTime + 40_000,
      restDurationMs: REST_DURATION_MS,
    });
    const screen = await renderScreen();
    await act(async () => {
      await flushRestCueNotificationQueue();
      jest.advanceTimersByTime(10_250);
    });
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(mockedSchedule).not.toHaveBeenCalled();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(useSessionStore.getState().restCuePlayed).toBe(false);
    expect(useSessionStore.getState().restCueScheduledFor).toBeNull();
  });
});
