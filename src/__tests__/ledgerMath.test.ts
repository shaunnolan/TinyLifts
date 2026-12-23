import {
  formatNextUpLabel,
  sentenceCaseLiftName,
} from '../copy/format';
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
  buildHeroLiftRows,
  buildNextUp,
  computeBankedKg,
  effectiveSetWeightKg,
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
  ordinal = 1,
  targetWeightKg?: number,
  liftId: CompletedSetRecord['liftId'] = 'squat'
): CompletedSetRecord {
  return {
    liftId,
    role,
    ordinal,
    reps,
    ...(targetWeightKg === undefined ? {} : { targetWeightKg }),
  };
}

function weightKg(value: number): string {
  return `${formatWeightKg(value)} ${VAULT_COPY.weightUnit}`;
}

function heroWeight(weightKg: number): string {
  return `${formatWeightKg(weightKg)} ${HERO_SUMMARY_COPY.weightUnit}`;
}

function heroUniformSummary(
  sets: number,
  reps: number,
  weightKg: number
): string {
  return `${sets}${HERO_SUMMARY_COPY.timesSeparator}${reps}${
    HERO_SUMMARY_COPY.atSeparator
  }${heroWeight(weightKg)}`;
}

function heroRepsListSummary(
  repsList: readonly number[],
  weightKg: number
): string {
  return `${repsList.join(HERO_SUMMARY_COPY.repsSeparator)}${
    HERO_SUMMARY_COPY.atSeparator
  }${heroWeight(weightKg)}`;
}

function heroTopWeightSummary(
  sets: number,
  totalReps: number,
  topWeightKg: number
): string {
  return `${sets} ${HERO_SUMMARY_COPY.setsWord}${
    HERO_SUMMARY_COPY.setsSeparator
  }${totalReps} ${HERO_SUMMARY_COPY.repPlural}${
    HERO_SUMMARY_COPY.atSeparator
  }${HERO_SUMMARY_COPY.topPrefix} ${heroWeight(topWeightKg)}`;
}

function heroWarmupOnlySummary(sets: number, totalReps: number): string {
  return `${sets} ${
    sets === 1
      ? HERO_SUMMARY_COPY.warmupSetSingular
      : HERO_SUMMARY_COPY.warmupSetPlural
  }${HERO_SUMMARY_COPY.setsSeparator}${totalReps} ${
    totalReps === 1
      ? HERO_SUMMARY_COPY.repSingular
      : HERO_SUMMARY_COPY.repPlural
  }`;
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

  it('prefers each set’s logged target weight and falls back for legacy records', () => {
    expect(
      effectiveSetWeightKg({ role: 'warmup', targetWeightKg: 50 }, 70)
    ).toBe(50);
    expect(effectiveSetWeightKg({ role: 'warmup' }, 70)).toBe(20);
    expect(effectiveSetWeightKg({ role: 'warmup' }, 70, 15)).toBe(15);
    expect(
      effectiveSetWeightKg({ role: 'work', targetWeightKg: 72.5 }, 20)
    ).toBe(72.5);
    expect(effectiveSetWeightKg({ role: 'work' }, 70)).toBe(70);
    expect(
      effectiveSetWeightKg({ role: 'work', targetWeightKg: Number.NaN }, 70)
    ).toBe(70);
    expect(
      effectiveSetWeightKg(
        { role: 'warmup', targetWeightKg: Number.POSITIVE_INFINITY },
        70
      )
    ).toBe(20);
  });

  it('includes warm-up ramp loads in volume at their actual weights', () => {
    const warmupRamp: CompletedSetRecord[] = [
      set('warmup', 5, 1, 20),
      set('warmup', 5, 2, 40),
      set('warmup', 3, 3, 50),
      set('warmup', 2, 4, 60),
    ];
    expect(computeBankedKg(warmupRamp, 20)).toBe(570);
    expect(computeBankedKg(warmupRamp, 20)).not.toBe(300);

    // Low Battery Squat: 570 kg warm-up ramp + 1 × 5 @ 70 kg = 920 kg.
    expect(computeBankedKg([...warmupRamp, set('work', 5, 1, 70)], 20)).toBe(
      920
    );

    // Warm-up-only early exit still counts each warm-up rep at its logged load.
    expect(
      computeBankedKg(
        [set('warmup', 5, 1, 20), set('warmup', 5, 2, 40)],
        70
      )
    ).toBe(300);

    // Half Battery Workout B: Squat 570 + 1,050 kg, Overhead press 300 kg.
    const halfBatteryWorkoutB: CompletedSetRecord[] = [
      ...warmupRamp,
      set('work', 5, 1, 70),
      set('work', 5, 2, 70),
      set('work', 5, 3, 70),
      set('work', 5, 1, 20, 'overhead-press'),
      set('work', 5, 2, 20, 'overhead-press'),
      set('work', 5, 3, 20, 'overhead-press'),
    ];
    expect(computeBankedKg(halfBatteryWorkoutB, 20)).toBe(1920);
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

  it('formats the legacy hero session summary from work-set-only rows', () => {
    expect(formatHeroSessionSummary([set('warmup', 5)], 20)).toBe(
      `${sentenceCaseLiftName('squat')}${
        HERO_SUMMARY_COPY.liftSeparator
      }${heroWarmupOnlySummary(1, 5)}`
    );
    expect(
      formatHeroSessionSummary([set('warmup', 5), set('work', 5)], 70)
    ).toBe(
      `${sentenceCaseLiftName('squat')}${
        HERO_SUMMARY_COPY.liftSeparator
      }${heroUniformSummary(1, 5, 70)}`
    );
    expect(
      formatHeroSessionSummary([
        { liftId: 'bench-press', role: 'work', ordinal: 1, reps: 1 },
      ], 20)
    ).toBe(
      `${sentenceCaseLiftName('bench-press')}${
        HERO_SUMMARY_COPY.liftSeparator
      }${heroUniformSummary(1, 1, 20)}`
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
        `${sentenceCaseLiftName('squat')} ${heroWarmupOnlySummary(1, 5)}`,
        `${sentenceCaseLiftName('bench-press')} ${heroUniformSummary(
          1,
          5,
          20
        )}`,
      ].join(HERO_SUMMARY_COPY.multiLiftSeparator)
    );
    expect(formatHeroSessionSummary([], 20)).toBe(HERO_SUMMARY_COPY.empty);
  });

  it('formats uneven rep counts without slash fractions', () => {
    const summary = formatHeroSessionSummary(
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
    );
    expect(summary).toBe(
      `${sentenceCaseLiftName('squat')}${
        HERO_SUMMARY_COPY.liftSeparator
      }${heroRepsListSummary([1, 2], 20)}`
    );
    expect(summary).not.toMatch(/\d\/\d/);
  });

  it('builds stacked two-column rows per lift in first-logged order', () => {
    const rows = buildHeroLiftRows(
      [
        set('warmup', 5, 1, 20),
        set('warmup', 5, 2, 40),
        set('warmup', 3, 3, 50),
        set('warmup', 2, 4, 60),
        set('work', 5, 1, 70),
        set('work', 5, 2, 70),
        set('work', 5, 3, 70),
        set('work', 5, 1, 20, 'overhead-press'),
        set('work', 5, 2, 20, 'overhead-press'),
        set('work', 5, 3, 20, 'overhead-press'),
      ],
      20
    );
    expect(rows).toEqual([
      {
        liftId: 'squat',
        liftName: sentenceCaseLiftName('squat'),
        summary: heroUniformSummary(3, 5, 70),
      },
      {
        liftId: 'overhead-press',
        liftName: sentenceCaseLiftName('overhead-press'),
        summary: heroUniformSummary(3, 5, 20),
      },
    ]);
    expect(rows[1].liftName).toBe('Overhead press');
    for (const row of rows) {
      expect(row.summary).not.toContain('•');
      expect(row.summary).not.toMatch(/\d\/\d/);
    }
  });

  it('formats uniform and single work sets using only work-set weights', () => {
    expect(buildHeroLiftRows([set('work', 5, 1, 70)], 20)).toEqual([
      {
        liftId: 'squat',
        liftName: sentenceCaseLiftName('squat'),
        summary: heroUniformSummary(1, 5, 70),
      },
    ]);
    const warmupAndWork = buildHeroLiftRows(
      [
        set('warmup', 5, 1, 20),
        set('warmup', 5, 2, 40),
        set('work', 5, 1, 70),
        set('work', 5, 2, 70),
        set('work', 5, 3, 70),
      ],
      20
    );
    expect(warmupAndWork).toHaveLength(1);
    expect(warmupAndWork[0].summary).toBe(heroUniformSummary(3, 5, 70));
    expect(warmupAndWork[0].summary).not.toContain(
      HERO_SUMMARY_COPY.warmupSetSingular
    );

    // Legacy work records without a per-set weight fall back to the session target.
    expect(
      buildHeroLiftRows(
        [set('work', 5, 1), set('work', 5, 2)],
        70
      )[0].summary
    ).toBe(heroUniformSummary(2, 5, 70));
  });

  it('formats uneven work reps as a comma list at the shared weight', () => {
    const missedRepSummary = buildHeroLiftRows(
      [
        set('work', 5, 1, 70),
        set('work', 5, 2, 70),
        set('work', 4, 3, 70),
      ],
      70
    )[0].summary;
    expect(missedRepSummary).toBe(heroRepsListSummary([5, 5, 4], 70));
    expect(missedRepSummary).not.toContain('•');
    expect(missedRepSummary).not.toMatch(/\d\/\d/);
  });

  it('falls back to sets · reps @ top weight when work sets differ in weight', () => {
    const rows = buildHeroLiftRows(
      [
        set('warmup', 5, 1, 20),
        set('work', 5, 1, 70),
        set('work', 5, 2, 75),
        set('work', 4, 3, 72.5),
      ],
      20
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].summary).toBe(heroTopWeightSummary(3, 14, 75));
    expect(rows[0].summary).not.toContain('•');
  });

  it('formats warm-up-only lifts with singular and plural counts', () => {
    expect(
      buildHeroLiftRows(
        [set('warmup', 5, 1, 20), set('warmup', 5, 2, 40)],
        20
      )
    ).toEqual([
      {
        liftId: 'squat',
        liftName: sentenceCaseLiftName('squat'),
        summary: heroWarmupOnlySummary(2, 10),
      },
    ]);
    expect(buildHeroLiftRows([set('warmup', 5, 1, 20)], 20)[0].summary).toBe(
      heroWarmupOnlySummary(1, 5)
    );
    expect(buildHeroLiftRows([], 20)).toEqual([]);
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
