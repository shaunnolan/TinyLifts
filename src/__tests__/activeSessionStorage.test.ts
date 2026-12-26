import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ACTIVE_SESSION_FRESH_MS,
  buildActiveSessionSnapshot,
  isActiveSessionFresh,
  isActiveSessionStale,
  normalizeActiveSessionSnapshot,
  PersistedActiveSession,
} from '../session/activeSession';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  clearActiveSession,
  clearActiveSessionStorage,
  flushActiveSessionPersistence,
  loadActiveSession,
  saveActiveSession,
} from '../storage/activeSessionStorage';

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

const workSetOne = {
  liftId: 'squat' as const,
  role: 'work' as const,
  ordinal: 1,
  reps: 5,
  targetReps: 5,
  targetWeightKg: 70,
  achievedWeightKg: 70,
  batteryMode: 'full' as const,
};

function sampleSnapshot(
  overrides: Partial<PersistedActiveSession> = {}
): PersistedActiveSession {
  const snapshot = buildActiveSessionSnapshot(
    {
      phase: 'rest',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      targetWeightKg: 20,
      liftWeights: {},
      completedSets: [workSetOne],
      loadedPlatesPerSideKg: [25],
      restEndsAt: baseTime + 120_000,
      breatherEndsAt: null,
      restDurationMs: 180_000,
      restCuePlayed: false,
      restCueScheduledFor: baseTime + 90_000,
      pendingStationShift: null,
      lastSetFeedback: null,
      lastSetUndo: {
        context: 'rest',
        set: workSetOne,
        previousLoadedPlatesPerSideKg: [25],
        liveProgressionDelta: null,
      },
      sessionEffort: null,
      sessionNote: '',
      safeBonusEnabled: false,
    },
    baseTime
  );
  if (!snapshot) {
    throw new Error('Expected a sample active session snapshot');
  }
  return { ...snapshot, ...overrides };
}

describe('Active session storage and normalization', () => {
  beforeEach(async () => {
    await flushActiveSessionPersistence();
    await AsyncStorage.clear();
    await clearActiveSessionStorage();
    jest.clearAllMocks();
  });

  it('round-trips the persisted active session under the v1 storage key', async () => {
    const snapshot = sampleSnapshot();
    await saveActiveSession(snapshot);
    await flushActiveSessionPersistence();

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(snapshot)
    );
    expect(await loadActiveSession()).toEqual(snapshot);
  });

  it('serializes rapid writes so the latest snapshot wins', async () => {
    const first = sampleSnapshot({ restEndsAt: baseTime + 60_000 });
    const second = sampleSnapshot({ restEndsAt: baseTime + 90_000 });
    await Promise.all([
      saveActiveSession(first),
      saveActiveSession(second),
    ]);
    await flushActiveSessionPersistence();

    expect((await loadActiveSession())?.restEndsAt).toBe(baseTime + 90_000);
  });

  it('clears the stored snapshot on clearActiveSession and clearActiveSessionStorage', async () => {
    await saveActiveSession(sampleSnapshot());
    await flushActiveSessionPersistence();
    expect(await loadActiveSession()).not.toBeNull();

    await clearActiveSession();
    await flushActiveSessionPersistence();
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(
      ACTIVE_SESSION_STORAGE_KEY
    );
    expect(await loadActiveSession()).toBeNull();

    await saveActiveSession(sampleSnapshot());
    await flushActiveSessionPersistence();
    await clearActiveSessionStorage();
    expect(await loadActiveSession()).toBeNull();
  });

  it('returns null for missing, corrupt, or unknown-phase payloads', async () => {
    expect(await loadActiveSession()).toBeNull();

    const corruptPayloads = [
      '{not valid json',
      'null',
      '[]',
      '"string"',
      JSON.stringify({ phase: 'launch' }),
      JSON.stringify({ phase: 'unknown' }),
      JSON.stringify({ lastActiveAt: baseTime, phase: 42 }),
    ];
    for (const payload of corruptPayloads) {
      await AsyncStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, payload);
      expect(await loadActiveSession()).toBeNull();
    }
  });

  it('normalizes legacy snapshots missing newer optional fields safely', () => {
    const legacy = normalizeActiveSessionSnapshot({
      lastActiveAt: baseTime,
      phase: 'rest',
      completedSets: [
        {
          liftId: 'squat',
          role: 'warmup',
          ordinal: 1,
          reps: 5,
          targetReps: 5,
          targetWeightKg: 30,
        },
        workSetOne,
      ],
      restEndsAt: baseTime + 60_000,
    });

    expect(legacy).not.toBeNull();
    expect(legacy).toMatchObject({
      version: 1,
      lastActiveAt: baseTime,
      phase: 'rest',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      targetWeightKg: 20,
      liftWeights: {},
      completedSets: [
        expect.objectContaining({ ordinal: 1, reps: 5 }),
        expect.objectContaining({ role: 'work', ordinal: 1, reps: 5 }),
      ],
      loadedPlatesPerSideKg: [],
      restEndsAt: baseTime + 60_000,
      breatherEndsAt: null,
      restDurationMs: 180_000,
      restCuePlayed: false,
      restCueScheduledFor: null,
      pendingStationShift: null,
      lastSetFeedback: null,
      lastSetUndo: null,
      sessionEffort: null,
      sessionNote: '',
      safeBonusEnabled: false,
    });
    expect(legacy?.lastActiveAt).toBe(baseTime);
  });

  it('treats snapshots without a valid lastActiveAt as stale', () => {
    const missingTimestamp = normalizeActiveSessionSnapshot({
      phase: 'active',
      completedSets: [],
    });
    expect(missingTimestamp?.lastActiveAt).toBe(0);
    expect(
      isActiveSessionFresh(missingTimestamp?.lastActiveAt, baseTime)
    ).toBe(false);
    expect(
      isActiveSessionStale(missingTimestamp?.lastActiveAt, baseTime)
    ).toBe(true);
  });

  it('enforces the 24-hour fresh/stale boundary', () => {
    expect(ACTIVE_SESSION_FRESH_MS).toBe(24 * 60 * 60 * 1000);
    expect(isActiveSessionFresh(baseTime, baseTime)).toBe(true);
    expect(
      isActiveSessionFresh(baseTime - (ACTIVE_SESSION_FRESH_MS - 1), baseTime)
    ).toBe(true);
    expect(
      isActiveSessionFresh(baseTime - ACTIVE_SESSION_FRESH_MS, baseTime)
    ).toBe(false);
    expect(
      isActiveSessionStale(baseTime - ACTIVE_SESSION_FRESH_MS, baseTime)
    ).toBe(true);
    expect(isActiveSessionFresh(0, baseTime)).toBe(false);
    expect(isActiveSessionFresh(Number.NaN, baseTime)).toBe(false);
  });

  it('drops corrupt undo markers, timer flags, and station shifts during hydration', () => {
    const mismatchedUndo = normalizeActiveSessionSnapshot({
      lastActiveAt: baseTime,
      phase: 'rest',
      completedSets: [workSetOne],
      restEndsAt: baseTime + 60_000,
      restCuePlayed: 'yes',
      restCueScheduledFor: baseTime + 30_000,
      lastSetFeedback: { junk: true },
      lastSetUndo: {
        context: 'breather',
        set: workSetOne,
        previousLoadedPlatesPerSideKg: [25],
      },
    });
    expect(mismatchedUndo?.restCuePlayed).toBe(false);
    expect(mismatchedUndo?.restCueScheduledFor).toBe(baseTime + 30_000);
    expect(mismatchedUndo?.lastSetUndo).toBeNull();
    expect(mismatchedUndo?.lastSetFeedback).toBeNull();

    const orphanStationShift = normalizeActiveSessionSnapshot({
      lastActiveAt: baseTime,
      phase: 'stationShift',
      completedSets: [workSetOne],
      pendingStationShift: null,
      restEndsAt: baseTime + 10_000,
    });
    expect(orphanStationShift?.phase).toBe('active');
    expect(orphanStationShift?.pendingStationShift).toBeNull();
    expect(orphanStationShift?.restEndsAt).toBeNull();

    const validTransition = normalizeActiveSessionSnapshot({
      lastActiveAt: baseTime,
      phase: 'stationShift',
      completedSets: [workSetOne],
      pendingStationShift: {
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        toWeightKg: 40,
        nextReps: 5,
      },
      lastSetUndo: {
        context: 'stationShift',
        set: workSetOne,
        previousLoadedPlatesPerSideKg: [],
      },
    });
    expect(validTransition?.phase).toBe('stationShift');
    expect(validTransition?.pendingStationShift).toEqual({
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 70,
      toWeightKg: 40,
      nextReps: 5,
    });
    expect(validTransition?.lastSetUndo).toMatchObject({
      context: 'stationShift',
      previousLoadedPlatesPerSideKg: [],
      liveProgressionDelta: null,
    });
  });

  it('never throws when AsyncStorage fails', async () => {
    const getItemMock = AsyncStorage.getItem as jest.Mock;
    getItemMock.mockRejectedValueOnce(new Error('read failed'));
    await expect(loadActiveSession()).resolves.toBeNull();

    const setItemMock = AsyncStorage.setItem as jest.Mock;
    setItemMock.mockRejectedValueOnce(new Error('write failed'));
    await expect(saveActiveSession(sampleSnapshot())).resolves.toBeUndefined();
    await expect(flushActiveSessionPersistence()).resolves.toBeUndefined();

    const removeItemMock = AsyncStorage.removeItem as jest.Mock;
    removeItemMock.mockRejectedValueOnce(new Error('remove failed'));
    await expect(clearActiveSession()).resolves.toBeUndefined();
    await expect(flushActiveSessionPersistence()).resolves.toBeUndefined();
    removeItemMock.mockRejectedValueOnce(new Error('remove failed again'));
    await expect(clearActiveSessionStorage()).resolves.toBeUndefined();
  });
});
