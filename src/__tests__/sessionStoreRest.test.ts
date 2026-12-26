import { REST_DURATION_MS } from '../rest/restTimer';
import { useSessionStore } from '../store/sessionStore';

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

const afterWarmup = [
  { liftId: 'squat' as const, role: 'warmup' as const, ordinal: 1, reps: 5 },
];

function resetRestState(overrides: Record<string, unknown> = {}) {
  useSessionStore.setState({
    phase: 'rest',
    completedSets: afterWarmup,
    restEndsAt: baseTime + REST_DURATION_MS,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    lastSetUndo: null,
    savedActiveSession: null,
    ...overrides,
  });
}

describe('Session store rest controls', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetRestState();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('extends the wall-clock rest end timestamp by 30 seconds', () => {
    useSessionStore.getState().extendRest();

    expect(useSessionStore.getState().restEndsAt).toBe(
      baseTime + REST_DURATION_MS + 30_000
    );
    expect(useSessionStore.getState().restDurationMs).toBe(
      REST_DURATION_MS + 30_000
    );
    expect(useSessionStore.getState().restCuePlayed).toBe(false);
  });

  it('keeps restEndsAt timestamp-based after time has already elapsed', () => {
    jest.setSystemTime(baseTime + 60_000);

    useSessionStore.getState().extendRest();

    expect(useSessionStore.getState().restEndsAt).toBe(
      baseTime + REST_DURATION_MS + 30_000
    );
    expect(
      (useSessionStore.getState().restEndsAt ?? 0) - Date.now()
    ).toBe(150_000);
  });

  it('clamps extensions at the 7:00 ceiling and ignores taps once there', () => {
    resetRestState({
      restEndsAt: baseTime + 405_000,
      restDurationMs: 420_000,
    });

    useSessionStore.getState().extendRest();

    expect(useSessionStore.getState().restEndsAt).toBe(baseTime + 420_000);
    expect(useSessionStore.getState().restDurationMs).toBe(435_000);

    useSessionStore.getState().extendRest();
    expect(useSessionStore.getState().restEndsAt).toBe(baseTime + 420_000);
    expect(useSessionStore.getState().restDurationMs).toBe(435_000);
  });

  it('keeps the cue spent for small bumps inside the final minute', () => {
    resetRestState({
      restEndsAt: baseTime + 15_000,
      restCuePlayed: true,
    });

    useSessionStore.getState().extendRest();

    expect(useSessionStore.getState().restEndsAt).toBe(baseTime + 45_000);
    expect(useSessionStore.getState().restCuePlayed).toBe(true);
  });

  it('does not re-arm the cue when extension lands exactly on 1:00', () => {
    resetRestState({
      restEndsAt: baseTime + 30_000,
      restCuePlayed: true,
    });

    useSessionStore.getState().extendRest();

    expect(useSessionStore.getState().restEndsAt).toBe(baseTime + 60_000);
    expect(useSessionStore.getState().restCuePlayed).toBe(true);
  });

  it('re-arms the cue when extension pushes remaining strictly above 1:00', () => {
    resetRestState({
      restEndsAt: baseTime + 35_000,
      restCuePlayed: true,
    });

    useSessionStore.getState().extendRest();

    expect(useSessionStore.getState().restEndsAt).toBe(baseTime + 65_000);
    expect(useSessionStore.getState().restCuePlayed).toBe(false);
  });

  it('leaves an unplayed cue unplayed after extending', () => {
    resetRestState({
      restEndsAt: baseTime + 180_000,
      restCuePlayed: false,
    });

    useSessionStore.getState().extendRest();

    expect(useSessionStore.getState().restCuePlayed).toBe(false);
  });

  it('skips rest immediately into the active set and clears pending rest state', () => {
    useSessionStore.getState().skipRest();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.restEndsAt).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(state.restDurationMs).toBe(REST_DURATION_MS);
    expect(state.completedSets).toEqual(afterWarmup);
  });

  it('ignores rest actions outside the rest phase', () => {
    const activeState = {
      phase: 'active' as const,
      restEndsAt: baseTime + 30_000,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
    };
    useSessionStore.setState(activeState);

    useSessionStore.getState().extendRest();
    useSessionStore.getState().skipRest();

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().restEndsAt).toBe(activeState.restEndsAt);
    expect(useSessionStore.getState().restDurationMs).toBe(REST_DURATION_MS);
  });
});
