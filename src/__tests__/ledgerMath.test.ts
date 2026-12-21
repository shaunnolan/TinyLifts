import {
  DOPAMINE_SNACKS,
  pickDopamineSnack,
} from '../ledger/dopamineSnacks';
import {
  buildNextUp,
  computeBankedKg,
  formatCarryoverSummary,
  formatHeroSessionSummary,
  formatSessionCount,
  formatVaultDetails,
  formatVaultSessionLabel,
  totalCompletedReps,
} from '../ledger/ledgerMath';
import {
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
} from '../program/programEngine';

function set(
  role: CompletedSetRecord['role'],
  reps: number,
  ordinal = 1
): CompletedSetRecord {
  return { liftId: 'squat', role, ordinal, reps };
}

describe('Lifetime ledger math', () => {
  it('sums reps × effective weight for every completed set', () => {
    expect(computeBankedKg([set('warmup', 5)], 70)).toBe(100);
    expect(computeBankedKg([set('warmup', 5), set('work', 5)], 70)).toBe(450);
    expect(
      computeBankedKg(
        [
          set('warmup', 5, 1),
          set('work', 5, 1),
          set('work', 5, 2),
        ],
        70
      )
    ).toBe(800);
    expect(computeBankedKg([], 70)).toBe(0);
  });

  it('rounds fractional plate weights cleanly', () => {
    expect(
      computeBankedKg([{ ...set('work', 3, 1), liftId: 'bench-press' }], 72.5)
    ).toBe(217.5);
  });

  it('builds the vault session label and details from completed sets', () => {
    expect(formatVaultSessionLabel('Squat', 'low')).toBe(
      'Squat — Low Battery Session'
    );
    expect(
      formatVaultDetails([set('warmup', 5), set('work', 5)], 70)
    ).toBe('1 top set of 70 kg • 20 kg warm-up');
    expect(formatVaultDetails([set('work', 5, 1), set('work', 5, 2)], 70)).toBe(
      '2 top sets of 70 kg'
    );
    expect(formatVaultDetails([set('warmup', 5)], 20)).toBe('20 kg warm-up');
    expect(formatVaultDetails([], 20)).toBe('0 logged sets');
  });

  it('counts total reps across completed sets', () => {
    expect(totalCompletedReps([set('warmup', 5), set('work', 5)])).toBe(10);
  });

  it('formats the hero session summary as concise sets × reps @ weight', () => {
    expect(formatHeroSessionSummary([set('warmup', 5)], 20)).toBe(
      'Squat • 1 × 5 @ 20 kg'
    );
    expect(
      formatHeroSessionSummary([set('warmup', 5), set('work', 5)], 70)
    ).toBe('Squat • 2 × 5 @ 20/70 kg');
    expect(
      formatHeroSessionSummary([
        { liftId: 'bench-press', role: 'work', ordinal: 1, reps: 1 },
      ], 20)
    ).toBe('Bench press • 1 × 1 @ 20 kg');
    expect(
      formatHeroSessionSummary(
        [
          set('warmup', 5),
          {
            liftId: 'bench-press',
            role: 'work',
            ordinal: 1,
            reps: 5,
          },
        ],
        20
      )
    ).toBe('Squat 1 × 5 @ 20 kg • Bench press 1 × 5 @ 20 kg');
  });

  it('formats uneven rep counts without slash fractions', () => {
    expect(
      formatHeroSessionSummary(
        [
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 1,
            reps: 1,
            targetReps: 5,
          },
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 2,
            reps: 2,
            targetReps: 5,
          },
        ],
        20
      )
    ).toBe('Squat • 2 sets · 3 reps @ 20 kg');
  });

  it('formats session counts with singular/plural grammar', () => {
    expect(formatSessionCount(0)).toBe('0 sessions');
    expect(formatSessionCount(1)).toBe('1 session');
    expect(formatSessionCount(2)).toBe('2 sessions');
  });

  it('derives the actual next queued lift from completed sets', () => {
    const lowSquatComplete = [
      { liftId: 'squat' as const, role: 'warmup' as const, ordinal: 1, reps: 5 },
      { liftId: 'squat' as const, role: 'work' as const, ordinal: 1, reps: 5 },
    ];
    expect(
      buildNextUp('stronglifts-5x5', 'A', lowSquatComplete, 'low')
    ).toMatchObject({
      workoutId: 'A',
      liftName: 'Bench press',
      weightKg: 20,
      reps: 5,
      label: 'Next up: Bench press — Empty bar (20 kg × 5)',
    });

    // Partial Squat (warm-up only) genuinely repeats Squat next.
    expect(
      buildNextUp('stronglifts-5x5', 'A', [lowSquatComplete[0]], 'full')
    ).toMatchObject({
      workoutId: 'A',
      liftName: 'Squat',
      label: 'Next up: Squat — Empty bar (20 kg × 5)',
    });

    // Finishing all lifts in Workout A advances to Workout B's first lift.
    const fullA = expandPlanSets(
      generateSessionPlan('stronglifts-5x5', 'A', 'full')
    ).map(({ liftId, role, ordinal, reps }) => ({
      liftId,
      role,
      ordinal,
      reps,
    }));
    expect(buildNextUp('stronglifts-5x5', 'A', fullA, 'full')).toMatchObject({
      workoutId: 'B',
      liftName: 'Squat',
      label: 'Next up: Squat — Empty bar (20 kg × 5)',
    });

    // Empty history falls back to the next workout's first lift.
    expect(buildNextUp('stronglifts-5x5', 'B')).toMatchObject({
      workoutId: 'A',
      liftName: 'Squat',
      label: 'Next up: Squat — Empty bar (20 kg × 5)',
    });
  });

  it('formats carried-forward effort and note summaries', () => {
    expect(formatCarryoverSummary('solid', '')).toBe('Last time: Solid');
    expect(formatCarryoverSummary('grind', 'Felt heavy but finished')).toBe(
      'Last time: Grind — "Felt heavy but finished"'
    );
    expect(formatCarryoverSummary('easy', '   ')).toBe('Last time: Easy');
    expect(formatCarryoverSummary(null, '')).toBe('');
    expect(formatCarryoverSummary(null, 'Smooth session')).toBe(
      'Last time: "Smooth session"'
    );
  });
});

describe('Dopamine snack affirmation pool', () => {
  it('includes the shame-free affirmations from the design guide', () => {
    expect(DOPAMINE_SNACKS).toContain(
      'Inertia: defeated. You got under the bar today. Future you says thanks.'
    );
    expect(DOPAMINE_SNACKS).toContain(
      'Even the smallest deposit earns interest. Banked. Go rest.'
    );
  });

  it('picks deterministically with an injectable RNG', () => {
    expect(pickDopamineSnack(() => 0)).toBe(DOPAMINE_SNACKS[0]);
    expect(pickDopamineSnack(() => 0.9999)).toBe(
      DOPAMINE_SNACKS[DOPAMINE_SNACKS.length - 1]
    );
    expect(pickDopamineSnack(() => 1)).toBe(
      DOPAMINE_SNACKS[DOPAMINE_SNACKS.length - 1]
    );
    expect(pickDopamineSnack(() => Number.NaN)).toBe(DOPAMINE_SNACKS[0]);
  });
});
