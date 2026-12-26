import {
  formatLocalizedNumber,
  formatNextUpLabel,
  formatVolumeNumber,
  formatVolumeDeltaKg,
  formatWeightKgLabel,
  roundVolumeKg,
  sentenceCaseLiftName,
} from '../copy/format';
import { FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  CARRYOVER_COPY,
  EFFORT_COPY,
  HERO_SUMMARY_COPY,
  VAULT_COPY,
} from '../copy/ledgerCopy';
import { formatWeightKg } from '../copy/weight';
import {
  DOPAMINE_SNACKS,
  normalizeAffirmationIndex,
  pickDopamineSnack,
  previousAffirmationIndex,
  selectAffirmationIndex,
  selectSessionAffirmationIndex,
} from '../ledger/dopamineSnacks';
import {
  BankedSessionLog,
  buildHeroLiftRows,
  buildNextUp,
  buildTopLiftSummary,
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
  liftId: CompletedSetRecord['liftId'] = 'squat',
  achievedWeightKg?: number
): CompletedSetRecord {
  return {
    liftId,
    role,
    ordinal,
    reps,
    ...(targetWeightKg === undefined ? {} : { targetWeightKg }),
    ...(achievedWeightKg === undefined ? {} : { achievedWeightKg }),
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
  repsLabel: string,
  topWeightKg: number
): string {
  return `${repsLabel}${HERO_SUMMARY_COPY.atSeparator}${
    HERO_SUMMARY_COPY.topPrefix
  } ${heroWeight(topWeightKg)}`;
}

function heroTopWeightUniformSummary(
  sets: number,
  reps: number,
  topWeightKg: number
): string {
  return heroTopWeightSummary(
    `${sets}${HERO_SUMMARY_COPY.timesSeparator}${reps}`,
    topWeightKg
  );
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

  it('uses each set’s achieved loaded weight for nearest-available rounding', () => {
    expect(
      effectiveSetWeightKg(
        { role: 'work', targetWeightKg: 73, achievedWeightKg: 72.5 },
        70
      )
    ).toBe(72.5);
    expect(
      effectiveSetWeightKg({ role: 'work', targetWeightKg: 73 }, 70)
    ).toBe(73);
    expect(
      effectiveSetWeightKg(
        { role: 'work', targetWeightKg: 73, achievedWeightKg: undefined },
        70
      )
    ).toBe(73);
    expect(
      effectiveSetWeightKg(
        { role: 'work', targetWeightKg: 73, achievedWeightKg: Number.NaN },
        70
      )
    ).toBe(73);
    expect(
      effectiveSetWeightKg({ role: 'work', achievedWeightKg: 72.5 }, 70)
    ).toBe(72.5);
    expect(
      effectiveSetWeightKg({ role: 'warmup', achievedWeightKg: 30 }, 70)
    ).toBe(30);
    expect(
      computeBankedKg(
        [
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 1,
            reps: 5,
            targetWeightKg: 73,
            achievedWeightKg: 72.5,
          },
        ],
        73
      )
    ).toBe(362.5);
    // Legacy records without achievedWeightKg still use targetWeightKg.
    expect(computeBankedKg([set('work', 5, 1, 73)], 73)).toBe(365);
    // Warm-ups logged alongside a rounded work set keep their own loads.
    expect(
      computeBankedKg(
        [
          set('warmup', 5, 1, 30, 'squat', 30),
          set('work', 5, 1, 73, 'squat', 72.5),
        ],
        73
      )
    ).toBe(512.5);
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

  it('prefers achievedWeightKg over targetWeightKg and falls back for legacy or non-finite values', () => {
    expect(
      effectiveSetWeightKg(
        { role: 'work', targetWeightKg: 73, achievedWeightKg: 72.5 },
        20
      )
    ).toBe(72.5);
    expect(
      effectiveSetWeightKg(
        { role: 'warmup', targetWeightKg: 30, achievedWeightKg: 30 },
        20
      )
    ).toBe(30);
    expect(
      effectiveSetWeightKg(
        { role: 'work', targetWeightKg: 73, achievedWeightKg: Number.NaN },
        20
      )
    ).toBe(73);
    expect(
      effectiveSetWeightKg(
        {
          role: 'work',
          targetWeightKg: 73,
          achievedWeightKg: Number.POSITIVE_INFINITY,
        },
        20
      )
    ).toBe(73);
  });

  it('sums volume with achievedWeightKg when nearest-available rounding applies', () => {
    expect(
      computeBankedKg([set('work', 5, 1, 73, 'squat', 72.5)], 20)
    ).toBe(362.5);
    expect(
      computeBankedKg(
        [set('warmup', 5, 1, 30), set('work', 5, 1, 73, 'squat', 72.5)],
        20
      )
    ).toBe(512.5);
    expect(
      formatVaultDetails(
        [set('work', 5, 1, 73, 'squat', 72.5)],
        20
      )
    ).toBe(
      `1 ${VAULT_COPY.topSetSingular} ${VAULT_COPY.topSetOf} ${weightKg(
        72.5
      )}`
    );
  });

  it('includes warm-up ramp loads in volume at their actual weights', () => {
    const warmupRamp: CompletedSetRecord[] = [
      set('warmup', 5, 1, 30),
      set('warmup', 5, 2, 40),
      set('warmup', 3, 3, 50),
      set('warmup', 2, 4, 60),
    ];
    expect(computeBankedKg(warmupRamp, 20)).toBe(620);
    expect(computeBankedKg(warmupRamp, 20)).not.toBe(300);

    // Low Battery Squat: 620 kg warm-up ramp + 1 × 5 @ 70 kg = 970 kg.
    expect(computeBankedKg([...warmupRamp, set('work', 5, 1, 70)], 20)).toBe(
      970
    );

    // Warm-up-only early exit still counts each warm-up rep at its logged load.
    expect(
      computeBankedKg(
        [set('warmup', 5, 1, 30), set('warmup', 5, 2, 40)],
        70
      )
    ).toBe(350);

    // Half Battery Workout B: Squat 620 + 1,050 kg, Overhead press 300 kg.
    const halfBatteryWorkoutB: CompletedSetRecord[] = [
      ...warmupRamp,
      set('work', 5, 1, 70),
      set('work', 5, 2, 70),
      set('work', 5, 3, 70),
      set('work', 5, 1, 20, 'overhead-press'),
      set('work', 5, 2, 20, 'overhead-press'),
      set('work', 5, 3, 20, 'overhead-press'),
    ];
    expect(computeBankedKg(halfBatteryWorkoutB, 20)).toBe(1970);
  });

  it('sums uneven work reps per set instead of sets × target reps', () => {
    const unevenWork = [
      set('work', 5, 1, 70),
      set('work', 5, 2, 70),
      set('work', 4, 3, 70),
    ];
    expect(computeBankedKg(unevenWork, 20)).toBe(980);
    expect(computeBankedKg(unevenWork, 20)).not.toBe(3 * 5 * 70);

    const warmupRamp = [
      set('warmup', 5, 1, 30),
      set('warmup', 5, 2, 40),
      set('warmup', 3, 3, 50),
      set('warmup', 2, 4, 60),
    ];
    expect(computeBankedKg([...warmupRamp, ...unevenWork], 20)).toBe(1600);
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

  it('formats work sets at differing weights with top weight', () => {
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
    expect(rows[0].summary).toBe(
      heroTopWeightSummary([5, 5, 4].join(HERO_SUMMARY_COPY.repsSeparator), 75)
    );
    expect(rows[0].summary).not.toContain('•');

    const uniformReps = buildHeroLiftRows(
      [
        set('work', 5, 1, 30),
        set('work', 5, 2, 32.5),
        set('work', 5, 3, 32.5),
      ],
      20
    )[0].summary;
    expect(uniformReps).toBe(heroTopWeightUniformSummary(3, 5, 32.5));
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

  it('renders achieved nearest-available weights in rows and differing-weight grouping', () => {
    const roundedWorkSets = [
      set('work', 5, 1, 73, 'squat', 72.5),
      set('work', 5, 2, 73, 'squat', 72.5),
      set('work', 4, 3, 73, 'squat', 72.5),
    ];
    const unevenSummary = buildHeroLiftRows(roundedWorkSets, 20)[0].summary;
    expect(unevenSummary).toBe(heroRepsListSummary([5, 5, 4], 72.5));
    expect(unevenSummary).not.toContain(formatWeightKg(73));

    const differingSummary = buildHeroLiftRows(
      [
        set('work', 5, 1, 73, 'squat', 72.5),
        set('work', 5, 2, 73, 'squat', 75),
        set('work', 4, 3, 73, 'squat', 72.5),
      ],
      20
    )[0].summary;
    expect(differingSummary).toBe(
      heroTopWeightSummary([5, 5, 4].join(HERO_SUMMARY_COPY.repsSeparator), 75)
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
      firstSetLabel: FIRST_SET_LABELS.emptyBar,
      weightLabel: '(5 × 20 kg)',
      label: formatNextUpLabel({
        workoutId: 'B',
        liftName: 'Squat',
        reps: 5,
        weightKg: 20,
        firstSetLabel: FIRST_SET_LABELS.emptyBar,
      }),
    });
    expect(buildNextUp('stronglifts-5x5', 'B')).toMatchObject({
      workoutId: 'A',
      liftName: 'Squat',
      weightKg: 20,
      label: formatNextUpLabel({
        workoutId: 'A',
        liftName: 'Squat',
        reps: 5,
        weightKg: 20,
        firstSetLabel: FIRST_SET_LABELS.emptyBar,
      }),
    });
    expect(
      buildNextUp('stronglifts-5x5', 'A', undefined, undefined, 20, {
        liftWeights: { squat: 70 },
      })
    ).toMatchObject({
      workoutId: 'B',
      weightKg: 30,
      firstSetLabel: FIRST_SET_LABELS.firstWarmup,
    });
    expect(buildNextUp('starting-strength', 'A')).toMatchObject({
      workoutId: 'B',
      liftName: 'Squat',
      label: formatNextUpLabel({
        workoutId: 'B',
        liftName: 'Squat',
        reps: 5,
        weightKg: 30,
        firstSetLabel: FIRST_SET_LABELS.firstWarmup,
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

describe('Localized number and compact bridge formatting', () => {
  it('formats numbers with en-US thousands separators and preserves decimals', () => {
    expect(formatLocalizedNumber(1920)).toBe('1,920');
    expect(formatLocalizedNumber(1234567.5)).toBe('1,234,567.5');
    expect(formatLocalizedNumber(72.5)).toBe('72.5');
    expect(formatLocalizedNumber(0)).toBe('0');
  });

  it('formats volume deltas and lifetime weights with thousands commas', () => {
    expect(formatVolumeDeltaKg(1920)).toBe('+1,920 kg');
    expect(formatVolumeDeltaKg(100)).toBe('+100 kg');
    expect(formatVolumeDeltaKg(0)).toBe('+0 kg');
    expect(formatVolumeDeltaKg(1000.25)).toBe('+1,000.25 kg');
    expect(formatVolumeDeltaKg(1000.5)).toBe('+1,000.50 kg');
    expect(formatWeightKgLabel(1920)).toBe('1,920 kg');
    expect(formatWeightKgLabel(72.5)).toBe('72.50 kg');
    expect(formatWeightKgLabel(1000.25)).toBe('1,000.25 kg');
    expect(formatWeightKgLabel(1000.5)).toBe('1,000.50 kg');
    expect(formatWeightKgLabel(0)).toBe('0 kg');
  });

  it('formats fractional volume with two decimals unless both are zero', () => {
    expect(formatVolumeNumber(1920)).toBe('1,920');
    expect(formatVolumeNumber(0)).toBe('0');
    expect(formatVolumeNumber(1000.25)).toBe('1,000.25');
    expect(formatVolumeNumber(1000.5)).toBe('1,000.50');
    expect(formatVolumeNumber(14.5 * 5)).toBe('72.50');
    expect(formatVolumeNumber(0.1 + 0.2)).toBe('0.30');
    expect(formatVolumeNumber(1.005)).toBe('1.01');
    expect(formatVolumeNumber(1.2345)).toBe('1.23');
    expect(roundVolumeKg(0.1 + 0.2)).toBe(0.3);
    expect(roundVolumeKg(1.005)).toBe(1.01);
    const repeatedHalfKgSets = Array.from({ length: 5 }, (_, index) =>
      set('work', 5, index + 1, 14.5)
    );
    expect(formatVolumeDeltaKg(computeBankedKg(repeatedHalfKgSets, 20))).toBe(
      '+362.50 kg'
    );
  });

  it('builds the compact next-up bridge label with reps × weight', () => {
    const reps = 5;
    const label = formatNextUpLabel({
      workoutId: 'B',
      liftName: 'Squat',
      reps,
      weightKg: 20,
      firstSetLabel: FIRST_SET_LABELS.emptyBar,
    });
    expect(label).toContain('Workout B');
    expect(label).toContain('Squat');
    expect(label).toContain(`(${reps} × ${formatWeightKg(20)} kg)`);
    expect(label).toContain(`— ${FIRST_SET_LABELS.emptyBar}`);
    expect(label).not.toContain('reps');
    expect(label.match(/•/g)).toHaveLength(1);
    expect(buildNextUp('stronglifts-5x5', 'A').label).toBe(label);
  });
});

describe('Top lift medallion summary', () => {
  function bankedSession(
    completedSets: CompletedSetRecord[],
    id = 'previous-session'
  ): BankedSessionLog {
    return {
      id,
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      completedSets,
      addedKg: 0,
      effort: null,
      note: '',
      nextUpWorkoutId: 'B',
      nextUpLabel: '',
      bankedAt: '2026-01-01T00:00:00.000Z',
    };
  }

  it('returns null when no sets were logged', () => {
    expect(buildTopLiftSummary([], 20)).toBeNull();
  });

  it('picks the heaviest work set across a multi-lift session', () => {
    const summary = buildTopLiftSummary(
      [
        set('warmup', 5, 1, 20),
        set('work', 5, 1, 50, 'bench-press'),
        set('work', 5, 1, 70, 'squat'),
        set('work', 5, 1, 60, 'barbell-row'),
      ],
      20
    );
    expect(summary).toEqual({
      liftId: 'squat',
      liftName: sentenceCaseLiftName('squat'),
      weightKg: 70,
      isPersonalRecord: true,
      kind: 'personal-record',
    });
  });

  it('uses sentence-case lift names for multi-word lifts', () => {
    const summary = buildTopLiftSummary(
      [
        set('work', 5, 1, 20, 'squat'),
        set('work', 5, 1, 45, 'overhead-press'),
      ],
      20
    );
    expect(summary).toEqual({
      liftId: 'overhead-press',
      liftName: 'Overhead press',
      weightKg: 45,
      isPersonalRecord: true,
      kind: 'personal-record',
    });
  });

  it('ignores warm-up weights when choosing the top lift', () => {
    const summary = buildTopLiftSummary(
      [
        set('warmup', 5, 1, 90),
        set('work', 5, 1, 70),
        set('work', 5, 1, 50, 'overhead-press'),
      ],
      20
    );
    expect(summary).toEqual({
      liftId: 'squat',
      liftName: sentenceCaseLiftName('squat'),
      weightKg: 70,
      isPersonalRecord: true,
      kind: 'personal-record',
    });
  });

  it('excludes warm-ups across multiple lifts from work-set rows and top-lift metrics while keeping inclusive volume', () => {
    const sets: CompletedSetRecord[] = [
      set('warmup', 5, 1, 30, 'squat'),
      set('work', 5, 1, 30, 'squat'),
      set('warmup', 5, 1, 40, 'bench-press'),
      set('warmup', 5, 2, 60, 'bench-press'),
    ];
    expect(buildHeroLiftRows(sets, 20)).toEqual([
      {
        liftId: 'squat',
        liftName: sentenceCaseLiftName('squat'),
        summary: heroUniformSummary(1, 5, 30),
      },
      {
        liftId: 'bench-press',
        liftName: sentenceCaseLiftName('bench-press'),
        summary: heroWarmupOnlySummary(2, 10),
      },
    ]);
    expect(buildTopLiftSummary(sets, 20)).toEqual({
      liftId: 'squat',
      liftName: sentenceCaseLiftName('squat'),
      weightKg: 30,
      isPersonalRecord: true,
      kind: 'personal-record',
    });
    expect(
      buildTopLiftSummary(
        [...sets, set('warmup', 5, 1, 90, 'deadlift')],
        20
      )
    ).toMatchObject({ liftId: 'squat', weightKg: 30 });
    expect(computeBankedKg(sets, 20)).toBe(800);
  });

  it('breaks top-lift ties in favor of the first logged set', () => {
    const summary = buildTopLiftSummary(
      [
        set('work', 5, 1, 60, 'bench-press'),
        set('work', 5, 1, 60, 'barbell-row'),
      ],
      20
    );
    expect(summary).toEqual({
      liftId: 'bench-press',
      liftName: sentenceCaseLiftName('bench-press'),
      weightKg: 60,
      isPersonalRecord: true,
      kind: 'personal-record',
    });
  });

  it('falls back to the heaviest logged weight with no PR flag when there are no work sets', () => {
    const summary = buildTopLiftSummary(
      [
        set('warmup', 5, 1, 20),
        set('warmup', 5, 2, 40),
        set('warmup', 5, 1, 30, 'bench-press'),
      ],
      20,
      [
        bankedSession([
          set('warmup', 5, 1, 100),
          set('work', 5, 1, 100),
        ]),
      ]
    );
    expect(summary).toEqual({
      liftId: 'squat',
      liftName: sentenceCaseLiftName('squat'),
      weightKg: 40,
      isPersonalRecord: false,
      kind: 'warm-up',
    });
  });

  it('prefers the heaviest PR lift over a heavier non-PR lift', () => {
    const previousSessions = [
      bankedSession([set('work', 5, 1, 80, 'squat')], 'previous-squat'),
    ];
    expect(
      buildTopLiftSummary(
        [
          set('work', 5, 1, 70, 'squat'),
          set('work', 5, 1, 50, 'bench-press'),
        ],
        20,
        previousSessions
      )
    ).toEqual({
      liftId: 'bench-press',
      liftName: 'Bench press',
      weightKg: 50,
      isPersonalRecord: true,
      kind: 'personal-record',
    });
  });

  it('marks TOP LIFT when work sets exist but none beat previous bests', () => {
    const previousSessions = [
      bankedSession(
        [
          set('work', 5, 1, 80, 'squat'),
          set('work', 5, 1, 60, 'bench-press'),
        ],
        'previous'
      ),
    ];
    expect(
      buildTopLiftSummary(
        [
          set('work', 5, 1, 70, 'squat'),
          set('work', 5, 1, 50, 'bench-press'),
        ],
        20,
        previousSessions
      )
    ).toEqual({
      liftId: 'squat',
      liftName: 'Squat',
      weightKg: 70,
      isPersonalRecord: false,
      kind: 'top-lift',
    });
  });

  it('flags the first work set for a lift as a personal record', () => {
    expect(buildTopLiftSummary([set('work', 5, 1, 70)], 20)).toMatchObject({
      liftId: 'squat',
      isPersonalRecord: true,
    });
    const previousSessions = [
      bankedSession([set('warmup', 5, 1, 90)], 'warmup-only'),
      bankedSession([set('work', 5, 1, 100, 'deadlift')], 'other-lift'),
    ];
    expect(
      buildTopLiftSummary([set('work', 5, 1, 70)], 20, previousSessions)
    ).toMatchObject({
      liftId: 'squat',
      weightKg: 70,
      isPersonalRecord: true,
    });
  });

  it('flags a strictly heavier work set than the previous best as a new PR', () => {
    const previousSessions = [
      bankedSession([set('work', 5, 1, 70)], 'session-1'),
      bankedSession([set('work', 5, 1, 75)], 'session-2'),
    ];
    expect(
      buildTopLiftSummary([set('work', 5, 1, 77.5)], 20, previousSessions)
    ).toMatchObject({ weightKg: 77.5, isPersonalRecord: true });
    expect(
      buildTopLiftSummary([set('work', 5, 1, 75)], 20, previousSessions)
    ).toMatchObject({ weightKg: 75, isPersonalRecord: false });
    expect(
      buildTopLiftSummary([set('work', 5, 1, 72.5)], 20, previousSessions)
    ).toMatchObject({ weightKg: 72.5, isPersonalRecord: false });
  });

  it('ignores warm-ups when computing the previous best for PR comparison', () => {
    const previousSessions = [
      bankedSession([
        set('warmup', 5, 1, 90),
        set('work', 5, 1, 60),
      ]),
      bankedSession([set('warmup', 5, 1, 100)], 'warmup-only'),
    ];
    expect(
      buildTopLiftSummary([set('work', 5, 1, 70)], 20, previousSessions)
    ).toMatchObject({ isPersonalRecord: true });
    expect(
      buildTopLiftSummary([set('work', 5, 1, 60)], 20, previousSessions)
    ).toMatchObject({ isPersonalRecord: false });
  });

  it('ignores previous history for other lifts', () => {
    const previousSessions = [
      bankedSession([set('work', 5, 1, 200, 'deadlift')]),
    ];
    expect(
      buildTopLiftSummary(
        [set('work', 5, 1, 70, 'squat')],
        20,
        previousSessions
      )
    ).toMatchObject({
      liftId: 'squat',
      weightKg: 70,
      isPersonalRecord: true,
    });
  });

  it('uses the session target weight for legacy previous work sets', () => {
    const previousSessions = [bankedSession([set('work', 5, 1)], 'legacy')];
    expect(
      buildTopLiftSummary([set('work', 5, 1, 70)], 70, previousSessions)
    ).toMatchObject({ weightKg: 70, isPersonalRecord: false });
    expect(
      buildTopLiftSummary([set('work', 5, 1, 72.5)], 70, previousSessions)
    ).toMatchObject({ weightKg: 72.5, isPersonalRecord: true });
  });

  it('uses achievedWeightKg for the top-lift medallion and PR comparisons', () => {
    const roundedToday = set('work', 5, 1, 73, 'squat', 72.5);
    expect(buildTopLiftSummary([roundedToday], 20)).toEqual({
      liftId: 'squat',
      liftName: sentenceCaseLiftName('squat'),
      weightKg: 72.5,
      isPersonalRecord: true,
      kind: 'personal-record',
    });

    const previousTie = [
      bankedSession([set('work', 5, 1, 73, 'squat', 72.5)], 'previous-tie'),
    ];
    expect(buildTopLiftSummary([roundedToday], 20, previousTie)).toEqual({
      liftId: 'squat',
      liftName: sentenceCaseLiftName('squat'),
      weightKg: 72.5,
      isPersonalRecord: false,
      kind: 'top-lift',
    });

    const previousLower = [
      bankedSession([set('work', 5, 1, 73, 'squat', 70)], 'previous-lower'),
    ];
    expect(buildTopLiftSummary([roundedToday], 20, previousLower)).toMatchObject(
      {
        weightKg: 72.5,
        isPersonalRecord: true,
        kind: 'personal-record',
      }
    );

    const previousHigher = [
      bankedSession([set('work', 5, 1, 70, 'squat', 80)], 'previous-higher'),
    ];
    expect(
      buildTopLiftSummary([roundedToday], 20, previousHigher)
    ).toMatchObject({
      weightKg: 72.5,
      isPersonalRecord: false,
      kind: 'top-lift',
    });
  });
});

describe('Dopamine snack affirmation pool', () => {
  const EXPECTED_AFFIRMATIONS = [
    'Inertia: defeated. You got under the bar today. Future you says thanks.',
    'Even the smallest deposit earns interest. Banked. Go rest.',
    'Showing up was the hard part. The rest is already saved.',
    'Bar moved, session banked. Nothing else required today.',
    "Consistency isn't all-or-nothing. Today counts.",
    'Zero guilt, zero catch-up. Just one solid deposit in the vault.',
    'You met your energy where it was and still lifted. Well banked.',
    'Some days build strength; other days keep the habit warm. Both matter.',
    'No chasing perfection — just another brick laid calmly.',
    'Quiet progress is still progress. Take the rest.',
    'You started, and that broke the hardest barrier. Logged and done.',
    'Enough for today. Let recovery do the rest.',
  ] as const;

  it('provides the exact 12-quote ordered pool of unique, shame-free affirmations', () => {
    expect(DOPAMINE_SNACKS).toEqual(EXPECTED_AFFIRMATIONS);
    expect(DOPAMINE_SNACKS).toHaveLength(12);
    expect(new Set(DOPAMINE_SNACKS).size).toBe(DOPAMINE_SNACKS.length);
    for (const affirmation of DOPAMINE_SNACKS) {
      expect(affirmation.trim().length).toBeGreaterThan(0);
      // "Zero guilt" is the approved anti-shame idiom in the locked quote #6;
      // every other banned notification term still fails the policy check.
      const bannedTerms = findBannedNotificationTerms(affirmation).filter(
        (term) => !(term === 'guilt' && affirmation.includes('Zero guilt'))
      );
      expect(bannedTerms).toEqual([]);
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

  it('avoids the immediately preceding banked quote index and handles missing/edge pools', () => {
    expect(pickDopamineSnack(() => 0, 0)).toBe(DOPAMINE_SNACKS[1]);
    expect(pickDopamineSnack(() => 0, 5)).toBe(DOPAMINE_SNACKS[0]);
    expect(
      pickDopamineSnack(() => 0.9999, DOPAMINE_SNACKS.length - 1)
    ).toBe(DOPAMINE_SNACKS[DOPAMINE_SNACKS.length - 2]);
    for (const previousIndex of [null, undefined, -1, 99, Number.NaN]) {
      expect(selectAffirmationIndex(() => 0, previousIndex)).toBe(0);
      expect(selectAffirmationIndex(() => 0.9999, previousIndex)).toBe(
        DOPAMINE_SNACKS.length - 1
      );
    }
    for (const previousIndex of [0, 3, DOPAMINE_SNACKS.length - 1]) {
      for (const value of [0, 0.25, 0.5, 0.75, 0.9999]) {
        expect(
          selectAffirmationIndex(() => value, previousIndex)
        ).not.toBe(previousIndex);
      }
    }
    // Degenerate pools of 0 or 1 entry resolve cleanly without throwing.
    expect(selectAffirmationIndex(() => 0, 0, 1)).toBe(0);
    expect(selectAffirmationIndex(() => 0.9, 0, 1)).toBe(0);
    expect(selectAffirmationIndex(() => 0, 0, 0)).toBe(0);
  });

  it('normalizes persisted indices and resolves preferred quotes without repeats', () => {
    expect(normalizeAffirmationIndex(0)).toBe(0);
    expect(normalizeAffirmationIndex(11)).toBe(11);
    for (const invalid of [
      -1,
      12,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      '3',
      null,
      undefined,
    ]) {
      expect(normalizeAffirmationIndex(invalid)).toBeNull();
    }
    expect(
      selectSessionAffirmationIndex({
        previousIndex: 4,
        preferredIndex: 4,
      })
    ).toBe(5);
    expect(
      selectSessionAffirmationIndex({
        previousIndex: 4,
        preferredIndex: 7,
      })
    ).toBe(7);
    expect(
      selectSessionAffirmationIndex({
        previousIndex: 4,
        random: () => 0,
      })
    ).not.toBe(4);
    expect(
      previousAffirmationIndex(
        [
          { id: 'older', affirmationIndex: 2 },
          { id: 'current', affirmationIndex: 6 },
        ],
        'current'
      )
    ).toBe(2);
    expect(
      previousAffirmationIndex([{ id: 'current', affirmationIndex: 6 }], 'current')
    ).toBeNull();
  });
});
