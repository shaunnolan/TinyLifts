import { BankedSessionLog, buildNextUp } from '../ledger/ledgerMath';
import {
  PROGRESSION_COPY,
  PROGRESSION_POLICY,
} from '../copy/progressionCopy';
import { CompletedSetRecord, LIFT_NAMES } from '../program/programEngine';
import {
  calculateDeloadWeight,
  DELOAD_MESSAGE,
  evaluateDeloads,
  formatRestMissedRepDetail,
  formatVaultMissedRepAffirmation,
  getConsecutiveUnderTargetCount,
  getLastMissedWorkSet,
  normalizeProgressionState,
  REST_MISSED_REP_HEADLINE,
  SHORT_SET_MESSAGE,
  STALL_THRESHOLD,
} from '../program/progression';

function set(
  reps: number,
  targetReps = 5,
  targetWeightKg = 100,
  ordinal = 1,
  role: CompletedSetRecord['role'] = 'work',
  liftId: CompletedSetRecord['liftId'] = 'squat'
): CompletedSetRecord {
  return { liftId, role, ordinal, reps, targetReps, targetWeightKg };
}

function log(
  id: string,
  sets: CompletedSetRecord[],
  workoutId: BankedSessionLog['workoutId'] = 'A'
): BankedSessionLog {
  return {
    id,
    programId: 'stronglifts-5x5',
    workoutId,
    battery: 'full',
    completedSets: sets,
    addedKg: 0,
    effort: null,
    note: '',
    safeBonus: false,
    nextUpWorkoutId: 'B',
    nextUpLabel: buildNextUp('stronglifts-5x5', 'A').label,
    bankedAt: '2026-01-01T10:00:00.000Z',
  };
}

describe('Shame-free missed-rep progression', () => {
  it('reduces working weight by 10% rounded down to a loadable weight', () => {
    expect(STALL_THRESHOLD).toBe(3);
    expect(SHORT_SET_MESSAGE).toBe(PROGRESSION_COPY.shortSetMessage);
    expect(DELOAD_MESSAGE).toBe(PROGRESSION_COPY.deloadMessage);
    expect(SHORT_SET_MESSAGE).not.toMatch(
      new RegExp(PROGRESSION_POLICY.bannedShameTerms.join('|'), 'i')
    );
    expect(calculateDeloadWeight(100)).toBe(90);
    expect(calculateDeloadWeight(70)).toBe(62.5);
    expect(calculateDeloadWeight(60)).toBe(52.5);
    expect(calculateDeloadWeight(20)).toBe(20);
  });

  it('formats calm rest notices and vault affirmations without repeating "next time"', () => {
    expect(REST_MISSED_REP_HEADLINE).toBe(
      PROGRESSION_COPY.restMissedRepHeadline
    );
    expect(REST_MISSED_REP_HEADLINE).not.toMatch(
      new RegExp(
        PROGRESSION_POLICY.restMissedRepHeadlineBannedPhrases.join('|'),
        'i'
      )
    );
    expect(formatRestMissedRepDetail({ reps: 3, targetReps: 5 })).toBe(
      `3 of 5${PROGRESSION_COPY.restMissedRepDetailTail}`
    );
    const vaultCopy = formatVaultMissedRepAffirmation({
      reps: 3,
      targetReps: 5,
    });
    expect(vaultCopy).toBe(
      `${PROGRESSION_COPY.vaultMissedRepAffirmationPrefix}3 of 5${PROGRESSION_COPY.vaultMissedRepLoggedSuffix}${PROGRESSION_COPY.vaultMissedRepAffirmationRecovery}`
    );
    expect(vaultCopy).not.toMatch(
      new RegExp(
        PROGRESSION_POLICY.vaultAffirmationBannedPhrases.join('|'),
        'i'
      )
    );
  });

  it('selects only missed WORK sets for missed-rep messaging', () => {
    const warmupOnly = [set(2, 5, 20, 1, 'warmup')];
    expect(getLastMissedWorkSet(warmupOnly)).toBeNull();
    expect(formatVaultMissedRepAffirmation(set(2, 5, 20, 1, 'warmup'))).toContain(
      '2 of 5'
    );

    const mixed = [
      set(3, 5, 70, 1, 'work', 'squat'),
      set(4, 5, 70, 2, 'work', 'squat'),
      set(2, 5, 20, 1, 'warmup', 'squat'),
    ];
    expect(getLastMissedWorkSet(mixed)).toMatchObject({
      role: 'work',
      ordinal: 2,
      reps: 4,
      targetReps: 5,
    });
  });

  it('counts consecutive under-target sessions at the same weight and resets on met/different weight', () => {
    const history = [
      log('s1', [set(3, 5, 100)]),
      log('s2', [set(4, 5, 100)]),
      log('s3', [set(2, 5, 100)]),
    ];

    expect(getConsecutiveUnderTargetCount(history, 'squat', 100)).toBe(3);

    const metLast = [...history, log('s4', [set(5, 5, 100)])];
    expect(getConsecutiveUnderTargetCount(metLast, 'squat', 100)).toBe(0);

    const weightChanged = [...history, log('s4', [set(3, 5, 90)])];
    expect(getConsecutiveUnderTargetCount(weightChanged, 'squat', 100)).toBe(0);
    expect(getConsecutiveUnderTargetCount(weightChanged, 'squat', 90)).toBe(1);

    const warmupShort = [
      log('s1', [set(3, 5, 100)]),
      log('s2', [set(3, 5, 100)]),
      log('s3', [
        set(3, 5, 20, 1, 'warmup'),
        set(5, 5, 100, 1, 'work'),
      ]),
    ];
    // Short warm-up sets are ignored; the work set met target so the streak resets.
    expect(getConsecutiveUnderTargetCount(warmupShort, 'squat', 100)).toBe(0);
  });

  it('does not trigger a deload before three consecutive stalls', () => {
    const history = [
      log('s1', [set(3, 5, 100)]),
      log('s2', [set(3, 5, 100)]),
    ];
    const evaluation = evaluateDeloads({
      history,
      liftWeights: {},
    });

    expect(evaluation.deloads).toEqual([]);
    expect(evaluation.liftWeights).toEqual({});
  });

  it('automatically triggers a 10% deload after the third consecutive stall', () => {
    const history = [
      log('s1', [set(3, 5, 100)]),
      log('s2', [set(3, 5, 100)]),
      log('s3', [set(2, 5, 100)]),
    ];
    const result = evaluateDeloads({ history, liftWeights: {} });

    expect(result.liftWeights.squat).toBe(90);
    expect(result.deloads).toEqual([
      {
        liftId: 'squat',
        liftName: LIFT_NAMES.squat,
        previousWeightKg: 100,
        newWeightKg: 90,
        message: DELOAD_MESSAGE,
      },
    ]);
  });

  it('evaluates only lifts trained in the latest session and respects prior deload overrides', () => {
    const history = [
      log('s1', [
        set(3, 5, 70, 1, 'work', 'squat'),
        set(5, 5, 20, 1, 'work', 'bench-press'),
      ]),
      log('s2', [
        set(3, 5, 70, 1, 'work', 'squat'),
        set(5, 5, 20, 1, 'work', 'bench-press'),
      ]),
      log('s3', [
        set(3, 5, 70, 1, 'work', 'squat'),
        set(5, 5, 20, 1, 'work', 'bench-press'),
      ]),
    ];
    const result = evaluateDeloads({ history, liftWeights: {} });
    expect(result.deloads.map((event) => event.liftId)).toEqual(['squat']);
    expect(result.liftWeights.squat).toBe(62.5);

    // Re-evaluating the same history with the deload already applied must not
    // apply it twice.
    const replayed = evaluateDeloads({
      history,
      liftWeights: result.liftWeights,
    });
    expect(replayed.deloads).toEqual([]);
    expect(replayed.liftWeights.squat).toBe(62.5);
  });

  it('normalizes persisted progression state defensively', () => {
    expect(normalizeProgressionState(null)).toEqual({
      version: 1,
      liftWeights: {},
      stallCounts: {},
      pendingDeloads: [],
    });
    expect(
      normalizeProgressionState({
        version: 2,
        liftWeights: { squat: 90 },
      })
    ).toEqual({
      version: 1,
      liftWeights: {},
      stallCounts: {},
      pendingDeloads: [],
    });
    expect(
      normalizeProgressionState({
        version: 1,
        liftWeights: { squat: 62.5, 'bad-lift': 100, 'bench-press': -5 },
        pendingDeloads: [
          {
            liftId: 'squat',
            previousWeightKg: 70,
            newWeightKg: 62.5,
            message: DELOAD_MESSAGE,
          },
          { liftId: 'nope', previousWeightKg: 70, newWeightKg: 60 },
        ],
      })
    ).toEqual({
      version: 1,
      liftWeights: { squat: 62.5 },
      stallCounts: {},
      pendingDeloads: [
        {
          liftId: 'squat',
          liftName: LIFT_NAMES.squat,
          previousWeightKg: 70,
          newWeightKg: 62.5,
          message: DELOAD_MESSAGE,
        },
      ],
    });
  });

  it('loads legacy progression payloads without stallCounts and sanitizes counters', () => {
    expect(
      normalizeProgressionState({
        version: 1,
        liftWeights: { squat: 82.5 },
        pendingDeloads: [],
      })
    ).toEqual({
      version: 1,
      liftWeights: { squat: 82.5 },
      stallCounts: {},
      pendingDeloads: [],
    });

    expect(
      normalizeProgressionState({
        version: 1,
        liftWeights: {},
        stallCounts: {
          squat: 2,
          'bench-press': 0,
          deadlift: -1,
          'bad-lift': 2,
          'barbell-row': 'two',
        },
        pendingDeloads: [],
      }).stallCounts
    ).toEqual({ squat: 2 });
  });
});
