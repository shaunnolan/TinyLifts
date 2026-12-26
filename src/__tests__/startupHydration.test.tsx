import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { flushRestCueNotificationQueue } from '../notifications/restCueNotification';
import {
  expandPlanSets,
  generateSessionPlan,
  type CompletedSetRecord,
} from '../program/programEngine';
import { REST_DURATION_MS, formatRestTime } from '../rest/restTimer';
import type { PersistedActiveSession } from '../session/activeSession';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  flushActiveSessionPersistence,
} from '../storage/activeSessionStorage';
import { ThemeProvider } from '../theme/ThemeProvider';

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

function buildFreshRestSnapshot(now: number): PersistedActiveSession {
  const sets = expandPlanSets(
    generateSessionPlan('stronglifts-5x5', 'A', 'half'),
    {}
  );
  const workSetIndex = sets.findIndex(
    (set) =>
      set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1
  );
  const completedSets: CompletedSetRecord[] = sets
    .slice(0, workSetIndex + 1)
    .map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
      targetReps: set.reps,
      targetWeightKg: set.weightKg,
    }));
  const lastSet = completedSets[completedSets.length - 1];
  return {
    version: 1,
    lastActiveAt: now - 5 * 60_000,
    phase: 'rest',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'half',
    targetWeightKg: 20,
    liftWeights: {},
    completedSets,
    loadedPlatesPerSideKg: [25],
    restEndsAt: now + 90_000,
    breatherEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    pendingStationShift: null,
    lastSetFeedback: null,
    lastSetUndo: {
      context: 'rest',
      set: lastSet,
      previousLoadedPlatesPerSideKg: [5, 5, 5, 5],
      liveProgressionDelta: null,
    },
    sessionEffort: null,
    sessionNote: '',
    safeBonusEnabled: false,
  };
}

describe('App startup active-session hydration', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('runs hydrateActiveSessionFromStorage at module load and auto-resumes a fresh snapshot', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    const snapshot = buildFreshRestSnapshot(baseTime);
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(snapshot)
    );

    // Requiring the app entry loads the session store for the first time in
    // this test file, which kicks off active-session hydration alongside the
    // existing ledger/progression/settings hydrations.
    const Screen = (
      require('../../app/index') as typeof import('../../app/index')
    ).default;
    const { useSessionStore } = require('../store/sessionStore') as typeof import('../store/sessionStore');

    await act(async () => {
      for (let index = 0; index < 20; index += 1) {
        await Promise.resolve();
      }
      await flushRestCueNotificationQueue();
      await flushActiveSessionPersistence();
      for (let index = 0; index < 10; index += 1) {
        await Promise.resolve();
      }
      await flushActiveSessionPersistence();
    });

    const resumed = useSessionStore.getState();
    expect(resumed.phase).toBe('rest');
    expect(resumed.savedActiveSession).toBeNull();
    expect(resumed.restEndsAt).toBe(baseTime + 90_000);
    expect(resumed.completedSets).toEqual(snapshot.completedSets);
    expect(resumed.lastSetUndo).not.toBeNull();

    const screen = await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 44, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeProvider initialPreference="light">
          <Screen />
        </ThemeProvider>
      </SafeAreaProvider>
    );
    await act(async () => {
      await flushRestCueNotificationQueue();
      await flushActiveSessionPersistence();
    });

    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(screen.getByTestId('rest-timer-display')).toHaveTextContent(
      formatRestTime(90_000)
    );
    expect(screen.queryByTestId('launch-screen')).toBeNull();
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    expect(screen.getByTestId('rest-undo-button')).toBeTruthy();
    screen.unmount();
  });
});
