import { formatNextUpLabel } from '../copy/format';
import {
  CARRYOVER_COPY,
  EFFORT_COPY,
  HERO_SUMMARY_COPY,
  VAULT_COPY,
} from '../copy/ledgerCopy';
import { formatWeightKg } from '../copy/weight';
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
import { findBannedNotificationTerms } from '../notifications/notificationCopy';
import {
  BATTERY_META,
  CompletedSetRecord,
} from '../program/programEngine';

function set(
  role: CompletedSetRecord['role'],
  reps: number,
  ordinal = 1
): CompletedSetRecord {
  return { liftId: 'squat', role, ordinal, reps };
}

function weightKg(value: number): string {
  return `${formatWeightKg(value)} ${VAULT_COPY.weightUnit}`;
}

function heroWeight(weights: readonly number[]): string {
  return `${weights
    .map(formatWeightKg)
    .join(HERO_SUMMARY_COPY.weightJoin)} ${HERO_SUMMARY_COPY.weightUnit}`;
}

function heroRepsStats(
  sets: number,
  reps: number,
  weights: readonly number[]
): string {
  return `${sets}${HERO_SUMMARY_COPY.timesSeparator}${reps}${HERO_SUMMARY_COPY.atSeparator}${heroWeight(
    weights
  )}`;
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
      `Squat${VAULT_COPY.sessionSeparator}${BATTERY_META.low.label} ${VAULT_COPY.sessionSuffix}`
    );
    expect(
      formatVaultDetails([set('warmup', 5), set('work', 5)], 70)
    ).toBe(
      `1 ${VAULT_COPY.topSetSingular} ${VAULT_COPY.topSetOf} ${weightKg(
        70
      )}${VAULT_COPY.detailSeparator}${weightKg(20)} ${VAULT_COPY.warmupLabel}`
    );
    expect(formatVaultDetails([set('work', 5, 1), set('work', 5, 2)], 70)).toBe(
      `2 ${VAULT_COPY.topSetPlural} ${VAULT_COPY.topSetOf} ${weightKg(70)}`
    );
    expect(formatVaultDetails([set('warmup', 5)], 20)).toBe(
      `${weightKg(20)} ${VAULT_COPY.warmupLabel}`
    );
    expect(formatVaultDetails([], 20)).toBe(
      `0 ${VAULT_COPY.loggedSetPlural}`
    );
  });

  it('counts total reps across completed sets', () => {
    expect(totalCompletedReps([set('warmup', 5), set('work', 5)])).toBe(10);
  });

  it('formats the hero session summary as concise sets × reps @ weight', () => {
    expect(formatHeroSessionSummary([set('warmup', 5)], 20)).toBe(
      `Squat${HERO_SUMMARY_COPY.liftSeparator}${heroRepsStats(1, 5, [20])}`
    );
    expect(
      formatHeroSessionSummary([set('warmup', 5), set('work', 5)], 70)
    ).toBe(
      `Squat${HERO_SUMMARY_COPY.liftSeparator}${heroRepsStats(2, 5, [20, 70])}`
    );
    expect(
      formatHeroSessionSummary([
        { liftId: 'bench-press', role: 'work', ordinal: 1, reps: 1 },
      ], 20)
    ).toBe(
      `Bench press${HERO_SUMMARY_COPY.liftSeparator}${heroRepsStats(
        1,
        1,
        [20]
      )}`
    );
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
    ).toBe(
      [
        `Squat ${heroRepsStats(1, 5, [20])}`,
        `Bench press ${heroRepsStats(1, 5, [20])}`,
      ].join(HERO_SUMMARY_COPY.multiLiftSeparator)
    );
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
    ).toBe(
      `Squat${HERO_SUMMARY_COPY.liftSeparator}2 ${
        HERO_SUMMARY_COPY.setsWord
      }${HERO_SUMMARY_COPY.setsSeparator}3 ${
        HERO_SUMMARY_COPY.repPlural
      }${HERO_SUMMARY_COPY.atSeparator}${heroWeight([20])}`
    );
  });

  it('formats session counts with singular/plural grammar', () => {
    expect(formatSessionCount(0)).toBe('0 sessions');
    expect(formatSessionCount(1)).toBe('1 session');
    expect(formatSessionCount(2)).toBe('2 sessions');
  });

  it('derives the upcoming workout label and its first lift', () => {
    expect(buildNextUp('stronglifts-5x5', 'A')).toMatchObject({
      workoutId: 'B',
      liftName: 'Squat',
      weightKg: 20,
      reps: 5,
      label: formatNextUpLabel({
        workoutId: 'B',
        liftName: 'Squat',
        reps: 5,
        weightKg: 20,
      }),
    });
    expect(buildNextUp('stronglifts-5x5', 'B')).toMatchObject({
      workoutId: 'A',
      liftName: 'Squat',
      label: formatNextUpLabel({
        workoutId: 'A',
        liftName: 'Squat',
        reps: 5,
        weightKg: 20,
      }),
    });
    expect(buildNextUp('starting-strength', 'A')).toMatchObject({
      workoutId: 'B',
      liftName: 'Squat',
      label: formatNextUpLabel({
        workoutId: 'B',
        liftName: 'Squat',
        reps: 5,
        weightKg: 20,
      }),
    });
  });

  it('formats carried-forward effort and note summaries', () => {
    expect(formatCarryoverSummary('solid', '')).toBe(
      `${CARRYOVER_COPY.prefix} ${EFFORT_COPY.solid}`
    );
    expect(formatCarryoverSummary('grind', 'Felt heavy but finished')).toBe(
      `${CARRYOVER_COPY.prefix} ${EFFORT_COPY.grind}${CARRYOVER_COPY.effortSeparator}${CARRYOVER_COPY.quote}Felt heavy but finished${CARRYOVER_COPY.quote}`
    );
    expect(formatCarryoverSummary('easy', '   ')).toBe(
      `${CARRYOVER_COPY.prefix} ${EFFORT_COPY.easy}`
    );
    expect(formatCarryoverSummary(null, '')).toBe('');
    expect(formatCarryoverSummary(null, 'Smooth session')).toBe(
      `${CARRYOVER_COPY.prefix} ${CARRYOVER_COPY.quote}Smooth session${CARRYOVER_COPY.quote}`
    );
  });
});

describe('Dopamine snack affirmation pool', () => {
  it('provides a non-empty pool of unique, shame-free affirmations', () => {
    expect(DOPAMINE_SNACKS.length).toBeGreaterThanOrEqual(2);
    expect(new Set(DOPAMINE_SNACKS).size).toBe(DOPAMINE_SNACKS.length);
    for (const affirmation of DOPAMINE_SNACKS) {
      expect(affirmation.trim().length).toBeGreaterThan(0);
      expect(findBannedNotificationTerms(affirmation)).toEqual([]);
    }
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
