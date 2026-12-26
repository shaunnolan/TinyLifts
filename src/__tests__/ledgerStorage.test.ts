import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildNextUp,
  DEFAULT_EFFORT_LEVEL,
  EMPTY_LIFETIME_LEDGER,
  LifetimeBankLedger,
} from '../ledger/ledgerMath';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
  LIFETIME_LEDGER_STORAGE_KEY,
  loadLifetimeLedger,
  normalizeLifetimeLedger,
  saveLifetimeLedger,
} from '../storage/ledgerStorage';
import {
  hydrateLedgerFromStorage,
  useSessionStore,
} from '../store/sessionStore';

function resetStore() {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: {},
    stallCounts: {},
    sessionExtended: false,
    lastSetUndo: null,
    savedActiveSession: null,
    restCueScheduledFor: null,
    restEndsAt: null,
    breatherEndsAt: null,
    restCuePlayed: false,
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
  });
}

const sampleLedger: LifetimeBankLedger = {
  lifetimeBankKg: 450,
  sessionsBanked: 2,
  feedbackMuted: true,
  lastSession: {
    id: 'session-2',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'low',
    completedSets: [
      { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      { liftId: 'squat', role: 'work', ordinal: 1, reps: 5 },
    ],
    addedKg: 450,
    effort: 'grind',
    note: 'Heavy but done',
    nextUpWorkoutId: 'B',
    nextUpLabel: buildNextUp('stronglifts-5x5', 'A').label,
    bankedAt: '2026-01-01T10:00:00.000Z',
  },
  sessionHistory: [],
};
sampleLedger.sessionHistory = [sampleLedger.lastSession!];

describe('Ledger persistence storage', () => {
  beforeEach(async () => {
    await clearLifetimeLedgerStorage();
    await AsyncStorage.clear();
    resetStore();
    jest.clearAllMocks();
  });

  it('round-trips a ledger through AsyncStorage', async () => {
    await saveLifetimeLedger(sampleLedger);
    await flushLedgerPersistence();

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      LIFETIME_LEDGER_STORAGE_KEY,
      JSON.stringify(sampleLedger)
    );
    expect(await loadLifetimeLedger()).toEqual(sampleLedger);
  });

  it('returns null for missing or corrupt payloads', async () => {
    expect(await loadLifetimeLedger()).toBeNull();

    await AsyncStorage.setItem(LIFETIME_LEDGER_STORAGE_KEY, '{not valid json');
    expect(await loadLifetimeLedger()).toBeNull();
  });

  it('normalizes partial payloads and invalid fields defensively', () => {
    expect(normalizeLifetimeLedger(null)).toEqual(EMPTY_LIFETIME_LEDGER);
    expect(
      normalizeLifetimeLedger({
        lifetimeBankKg: -40,
        sessionsBanked: 'nope',
        feedbackMuted: true,
        sessionHistory: [
          {
            id: 7,
            workoutId: 'Z',
            battery: 'turbo',
            effort: 'wild',
            completedSets: [
              { liftId: 'squat', role: 'work', ordinal: 'bad', reps: 5 },
              { role: 'unknown' },
            ],
          },
        ],
      })
    ).toMatchObject({
      lifetimeBankKg: 0,
      sessionsBanked: 0,
      feedbackMuted: true,
      lastSession: {
        programId: 'stronglifts-5x5',
        workoutId: 'A',
        battery: 'full',
        effort: null,
        completedSets: [{ role: 'work', ordinal: 1, reps: 5 }],
      },
    });
  });

  it('preserves achievedWeightKg on completed sets and tolerates legacy sets without it', () => {
    const normalized = normalizeLifetimeLedger({
      lastSession: {
        id: 'session-rounded',
        completedSets: [
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 1,
            reps: 5,
            targetReps: 5,
            targetWeightKg: 73,
            achievedWeightKg: 72.5,
          },
          {
            liftId: 'squat',
            role: 'warmup',
            ordinal: 1,
            reps: 5,
            targetWeightKg: 30,
          },
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 2,
            reps: 5,
            targetWeightKg: 70,
            achievedWeightKg: 'bad',
          },
        ],
      },
    });
    expect(normalized.lastSession?.completedSets[0]).toMatchObject({
      targetWeightKg: 73,
      achievedWeightKg: 72.5,
    });
    expect(normalized.lastSession?.completedSets[1]).not.toHaveProperty(
      'achievedWeightKg'
    );
    expect(normalized.lastSession?.completedSets[2]).not.toHaveProperty(
      'achievedWeightKg'
    );
  });

  it('hydrates optional affirmationIndex tolerantly, dropping missing or invalid values', () => {
    const normalized = normalizeLifetimeLedger({
      sessionHistory: [
        { id: 'valid', affirmationIndex: 7, completedSets: [] },
        { id: 'out-of-range', affirmationIndex: 99, completedSets: [] },
        { id: 'wrong-type', affirmationIndex: '3', completedSets: [] },
        { id: 'fractional', affirmationIndex: 2.5, completedSets: [] },
        { id: 'legacy', completedSets: [] },
      ],
    });
    expect(normalized.sessionHistory[0].affirmationIndex).toBe(7);
    expect(normalized.sessionHistory[1]).not.toHaveProperty('affirmationIndex');
    expect(normalized.sessionHistory[2]).not.toHaveProperty('affirmationIndex');
    expect(normalized.sessionHistory[3]).not.toHaveProperty('affirmationIndex');
    expect(normalized.sessionHistory[4]).not.toHaveProperty('affirmationIndex');
  });

  it('ignores legacy safeBonus fields on persisted session records without failing hydration', () => {
    const normalized = normalizeLifetimeLedger({
      lastSession: {
        id: 'legacy-bonus',
        completedSets: [],
        safeBonus: true,
        affirmationIndex: 3,
      },
      sessionHistory: [
        { id: 'legacy-bonus', completedSets: [], safeBonus: true },
        { id: 'legacy-corrupt-bonus', completedSets: [], safeBonus: 'yes' },
      ],
    });
    expect(normalized.lastSession).toMatchObject({
      id: 'legacy-bonus',
      affirmationIndex: 3,
    });
    expect(normalized.lastSession).not.toHaveProperty('safeBonus');
    expect(normalized.sessionHistory).toHaveLength(2);
    expect(normalized.sessionHistory[0]).not.toHaveProperty('safeBonus');
    expect(normalized.sessionHistory[1]).not.toHaveProperty('safeBonus');
  });

  it('preserves achievedWeightKg and legacy targetWeightKg-only completed sets', () => {
    const normalized = normalizeLifetimeLedger({
      lifetimeBankKg: 1000.25,
      sessionsBanked: 2,
      lastSession: {
        id: 'legacy-session',
        completedSets: [
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 1,
            reps: 5,
            targetWeightKg: 73,
            achievedWeightKg: 72.5,
          },
          {
            liftId: 'squat',
            role: 'warmup',
            ordinal: 1,
            reps: 5,
            targetWeightKg: 30,
          },
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 2,
            reps: 5,
            achievedWeightKg: Number.NaN,
          },
        ],
      },
    });

    expect(normalized.lifetimeBankKg).toBe(1000.25);
    expect(normalized.lastSession?.completedSets).toEqual([
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 73,
        achievedWeightKg: 72.5,
      },
      {
        liftId: 'squat',
        role: 'warmup',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 30,
      },
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 2,
        reps: 5,
      },
    ]);
  });

  it('loads legacy entries missing batteryMode, outcome, and liftLogs safely', () => {
    const legacySession = {
      id: 'legacy-session',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      completedSets: [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetReps: 5,
          targetWeightKg: 70,
        },
      ],
      addedKg: 350,
      effort: null,
      note: '',
      safeBonus: false,
      nextUpWorkoutId: 'B',
      nextUpLabel: 'Next up',
      bankedAt: '2026-01-01T10:00:00.000Z',
    };
    const legacyLedger = {
      lifetimeBankKg: 350,
      sessionsBanked: 1,
      feedbackMuted: false,
      lastSession: legacySession,
      sessionHistory: [legacySession],
    };
    const normalized = normalizeLifetimeLedger(legacyLedger);
    expect(normalized.sessionHistory).toHaveLength(1);
    expect(normalized.lastSession?.id).toBe('legacy-session');
    expect(normalized.lastSession?.liftLogs).toBeUndefined();
    expect(normalized.lastSession?.completedSets[0]).toEqual({
      liftId: 'squat',
      role: 'work',
      ordinal: 1,
      reps: 5,
      targetReps: 5,
      targetWeightKg: 70,
    });

    const sessionWithLogs = {
      ...legacySession,
      liftLogs: [
        {
          liftId: 'squat',
          targetWeight: 70,
          prescribedSets: 1,
          completedReps: [5],
          batteryMode: 'turbo',
          outcome: 'unknown',
        },
        { liftId: 'bad-lift' },
      ],
    };
    const sanitizedLiftLogs = normalizeLifetimeLedger({
      ...legacyLedger,
      lastSession: sessionWithLogs,
      sessionHistory: [sessionWithLogs],
    });
    expect(sanitizedLiftLogs.lastSession?.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'full',
        targetWeight: 70,
        prescribedSets: 1,
        completedReps: [5],
        outcome: 'complete',
      },
    ]);
  });
});

describe('Session store ledger + session log persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it('persists a banked workout and restores it across a simulated restart', async () => {
    useSessionStore.setState({ liftWeights: { squat: 70 } });
    const expectedNextUpLabel = buildNextUp(
      'stronglifts-5x5',
      'A',
      undefined,
      undefined,
      20,
      { liftWeights: { squat: 70 } }
    ).label;
    const store = useSessionStore.getState();
    store.startEmptyBar();
    useSessionStore.getState().completeCurrentSet(); // warm-up 5 × 30 = 150 kg
    useSessionStore.getState().finishRest();
    useSessionStore.getState().bankSession();
    expect(useSessionStore.getState().lastSession?.effort).toBeNull();
    useSessionStore.getState().setEffort('grind');
    useSessionStore.getState().setSessionNote('  Last rep was a grind  ');
    await flushLedgerPersistence();

    expect(useSessionStore.getState().lifetimeBankKg).toBe(150);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().lastSession).toMatchObject({
      workoutId: 'A',
      battery: 'full',
      addedKg: 150,
      effort: 'grind',
      note: 'Last rep was a grind',
      nextUpWorkoutId: 'B',
      nextUpLabel: expectedNextUpLabel,
      completedSets: [
        { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      ],
    });

    // Simulate a cold app start: wipe memory, keep disk, hydrate.
    resetStore();
    expect(useSessionStore.getState().sessionsBanked).toBe(0);
    const restored = await hydrateLedgerFromStorage();

    expect(restored).not.toBeNull();
    const hydrated = useSessionStore.getState();
    expect(hydrated.workoutId).toBe('B');
    expect(hydrated.lifetimeBankKg).toBe(150);
    expect(hydrated.sessionsBanked).toBe(1);
    expect(hydrated.lastSession?.effort).toBe('grind');
    expect(hydrated.lastSession?.note).toBe('Last rep was a grind');
    expect(hydrated.lastSession?.nextUpLabel).toBe(
      expectedNextUpLabel
    );
    expect(hydrated.lastSession?.completedSets).toHaveLength(1);
    expect(hydrated.sessionHistory).toHaveLength(1);
  });

  it('accumulates lifetime bank and sessions across consecutive sessions', async () => {
    useSessionStore.setState({ liftWeights: { squat: 70 } });
    const expectedNextUpLabel = buildNextUp(
      'stronglifts-5x5',
      'B',
      undefined,
      undefined,
      20,
      { liftWeights: { squat: 70 } }
    ).label;
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().finishRest();
    useSessionStore.getState().bankSession();
    await flushLedgerPersistence();

    useSessionStore.getState().resetToLaunch();
    expect(useSessionStore.getState().workoutId).toBe('B');

    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().finishRest();
    useSessionStore.getState().bankSession();
    await flushLedgerPersistence();

    const state = useSessionStore.getState();
    expect(state.lifetimeBankKg).toBe(300);
    expect(state.sessionsBanked).toBe(2);
    expect(state.sessionHistory).toHaveLength(2);
    expect(state.lastSession?.workoutId).toBe('B');
    expect(state.lastSession?.nextUpWorkoutId).toBe('A');
    expect(state.lastSession?.nextUpLabel).toBe(
      expectedNextUpLabel
    );

    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().lifetimeBankKg).toBe(300);
    expect(useSessionStore.getState().sessionsBanked).toBe(2);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(2);
  });

  it('persists when all scheduled lifts are finished without an early bank tap', async () => {
    // Low Battery uses the full warm-up ramp plus one top work set.
    useSessionStore.setState({
      battery: 'low',
      phase: 'launch',
      workoutId: 'A',
      liftWeights: { squat: 70 },
      stallCounts: {},
      sessionExtended: false,
    });
    useSessionStore.getState().startEmptyBar();
    for (let ordinal = 0; ordinal < 4; ordinal += 1) {
      useSessionStore.getState().completeCurrentSet();
      if (useSessionStore.getState().phase === 'breather') {
        useSessionStore.getState().skipBreather();
      }
      if (useSessionStore.getState().phase === 'rest') {
        useSessionStore.getState().finishRest();
      }
    }
    expect(useSessionStore.getState().phase).toBe('active');
    useSessionStore.getState().completeCurrentSet();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    expect(useSessionStore.getState().sessionsBanked).toBe(0);
    expect(useSessionStore.getState().lastSession).toBeNull();
    useSessionStore.getState().finishReducedSession();
    await flushLedgerPersistence();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    // Warm-up ramp 30×5 + 40×5 + 50×3 + 60×2 = 620 kg, plus 70 kg × 5 reps.
    expect(state.lifetimeBankKg).toBe(970);
    expect(state.lastSession?.completedSets).toHaveLength(5);
    expect(state.lastSession?.addedKg).toBe(970);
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
    expect(await loadLifetimeLedger()).toMatchObject({
      lifetimeBankKg: 970,
      sessionsBanked: 1,
    });
  });

  it('persists mute preference changes across restarts', async () => {
    useSessionStore.getState().toggleFeedbackMuted();
    await flushLedgerPersistence();

    expect(useSessionStore.getState().feedbackMuted).toBe(true);
    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
  });

  it('records achievedWeightKg for nearest-available work loads and banks that volume', async () => {
    useSessionStore.setState({
      battery: 'low',
      liftWeights: { squat: 73 },
    });
    useSessionStore.getState().startEmptyBar();

    // Four warm-ups at 30/40/50/60 kg (620 kg total) then one work set planned
    // at 73 kg, which the default plates load as the nearest achievable 72.5 kg.
    for (let index = 0; index < 4; index += 1) {
      useSessionStore.getState().completeCurrentSet();
      const phase = useSessionStore.getState().phase;
      if (phase === 'breather') {
        useSessionStore.getState().skipBreather();
      } else if (phase === 'rest') {
        useSessionStore.getState().finishRest();
      }
    }
    useSessionStore.getState().completeCurrentSet();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    useSessionStore.getState().finishReducedSession();
    await flushLedgerPersistence();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    const workSet = state.lastSession?.completedSets.find(
      (set) => set.role === 'work'
    );
    expect(workSet).toMatchObject({
      liftId: 'squat',
      role: 'work',
      ordinal: 1,
      reps: 5,
      targetWeightKg: 73,
      achievedWeightKg: 72.5,
    });
    expect(state.lastSession?.addedKg).toBe(982.5);
    expect(state.lifetimeBankKg).toBe(982.5);
  });

  it('hydrates fractional legacy lifetime volume and accumulates without migration loss', async () => {
    await saveLifetimeLedger({
      ...sampleLedger,
      lifetimeBankKg: 1000.25,
      sessionsBanked: 2,
    });
    await flushLedgerPersistence();
    resetStore();
    await hydrateLedgerFromStorage();

    expect(useSessionStore.getState().lifetimeBankKg).toBe(1000.25);
    expect(useSessionStore.getState().sessionsBanked).toBe(2);

    useSessionStore.getState().startEmptyBar();
    useSessionStore.setState({ liftWeights: { squat: 70 } });
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().finishRest();
    useSessionStore.getState().bankSession();
    await flushLedgerPersistence();

    expect(useSessionStore.getState().lifetimeBankKg).toBe(1150.25);
    const stored = await loadLifetimeLedger();
    expect(stored?.lifetimeBankKg).toBe(1150.25);
  });

  it('does not let a stale storage read overwrite a fresher in-memory session', async () => {
    await saveLifetimeLedger({ ...sampleLedger, sessionsBanked: 1 });
    await flushLedgerPersistence();

    useSessionStore.setState({ sessionsBanked: 3, lifetimeBankKg: 900 });
    await hydrateLedgerFromStorage();

    expect(useSessionStore.getState().sessionsBanked).toBe(3);
    expect(useSessionStore.getState().lifetimeBankKg).toBe(900);
  });
});
