import {
  DOPAMINE_SNACKS,
  pickDopamineSnack,
} from '../ledger/dopamineSnacks';
import {
  buildNextUp,
  computeBankedKg,
  formatCarryoverSummary,
  formatVaultDetails,
  formatVaultSessionLabel,
  totalCompletedReps,
} from '../ledger/ledgerMath';
import { CompletedSetRecord } from '../program/programEngine';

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

  it('derives the Forward Momentum Bridge from the next workout rotation', () => {
    expect(buildNextUp('stronglifts-5x5', 'A')).toMatchObject({
      workoutId: 'B',
      liftName: 'Squat',
      weightKg: 20,
      reps: 5,
      label: 'Next up: Squat — Empty Bar (20 kg × 5 reps) · Spot saved.',
    });
    expect(buildNextUp('stronglifts-5x5', 'B').workoutId).toBe('A');
    expect(buildNextUp('starting-strength', 'A').label).toBe(
      'Next up: Squat — Empty Bar (20 kg × 5 reps) · Spot saved.'
    );
  });

  it('formats carried-forward effort and note summaries', () => {
    expect(formatCarryoverSummary('solid', '')).toBe('Last time: Solid');
    expect(formatCarryoverSummary('grind', 'Felt heavy but finished')).toBe(
      'Last time: Grind — "Felt heavy but finished"'
    );
    expect(formatCarryoverSummary('easy', '   ')).toBe('Last time: Easy');
  });
});

describe('Dopamine snack affirmation pool', () => {
  it('includes the shame-free affirmations from the design guide', () => {
    expect(DOPAMINE_SNACKS).toContain(
      'Inertia: Defeated. You got under the bar today. Future You says thanks.'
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
