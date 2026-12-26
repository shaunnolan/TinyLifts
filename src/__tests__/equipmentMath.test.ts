import { formatNextUpLabel, formatRoundedWeightNote } from '../copy/format';
import {
  STATION_SHIFT_COPY,
  STATION_SHIFT_POLICY,
} from '../copy/stationShiftCopy';
import { formatWeightKg } from '../copy/weight';
import { buildNextUp } from '../ledger/ledgerMath';
import {
  expandPlanSets,
  generateSessionPlan,
  getCurrentPlannedSet,
} from '../program/programEngine';
import { getSetTargetWeightKg, getWorkingWeightKg } from '../program/liftWeights';
import { evaluateDeloads } from '../program/progression';
import { buildStationShiftPlan } from '../program/stationShift';
import { generateWarmupRamp } from '../program/warmup';
import { buildDeltaPreview } from '../rest/deltaPreview';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_COMMERCIAL_PLATES,
  PLATE_SIZES_KG,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import {
  DEFAULT_BAR_WEIGHT_KG,
  DEFAULT_PLATE_PAIR_LIMITS,
  solvePlateLoading,
} from '../solver/plateSolver';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  selectSessionPlan,
  selectSetWeightKg,
  useSessionStore,
} from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';
import {
  buildWidgetSnapshot,
  formatWidgetNextAction,
} from '../widget/widgetNextAction';

function plateCounts(plates: readonly number[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const plate of plates) {
    counts[plate] = (counts[plate] ?? 0) + 1;
  }
  return counts;
}

function homeConfig(
  overrides: Partial<EquipmentSettings> = {}
): EquipmentConfig {
  return deriveEquipmentConfig({
    ...cloneDefaultSettings().equipment,
    environment: 'home',
    ...overrides,
  });
}

function commercialConfig(
  overrides: Partial<EquipmentSettings> = {}
): EquipmentConfig {
  return deriveEquipmentConfig({
    ...cloneDefaultSettings().equipment,
    environment: 'commercial',
    commercialPlates: [...DEFAULT_COMMERCIAL_PLATES, 0.5],
    ...overrides,
  });
}

function resetSettingsAndSession(): void {
  const defaults = cloneDefaultSettings();
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: true,
  });
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'low',
    targetWeightKg: 20,
    equipmentConfig: deriveEquipmentConfig(defaults.equipment),
    liftWeights: {},
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: 0,
    restCuePlayed: false,
    restCueScheduledFor: null,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    sessionEffort: null,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
  });
  usePreferencesStore.setState({
    cueMode: 'sound-and-haptics',
    preworkBreatherEnabled: true,
  });
}

describe('Equipment math', () => {
  beforeEach(() => {
    resetSettingsAndSession();
  });

  afterEach(() => {
    resetSettingsAndSession();
  });

  it('preserves legacy defaults when no inventory options are supplied', () => {
    expect(DEFAULT_BAR_WEIGHT_KG).toBe(20);
    expect(DEFAULT_PLATE_PAIR_LIMITS[20]).toBe(Number.POSITIVE_INFINITY);
    const plan = solvePlateLoading({ targetWeightKg: 110, mode: 'warmup' });
    expect(plan.barWeightKg).toBe(20);
    expect(plan.targetPlatesPerSideKg).toEqual([20, 20, 5]);
  });

  it('respects home pair limits, max load, and empty inventory', () => {
    const home = homeConfig();
    expect(home.maxLoadKg).toBe(97.5);

    const plan = solvePlateLoading({
      targetWeightKg: 77,
      barWeightKg: home.barWeightKg,
      availablePlatesKg: home.availablePlatesKg,
      platePairLimits: home.platePairLimits,
    });
    expect(plan.achievedWeightKg).toBe(77.5);
    expect(plan.targetPlatesPerSideKg).toEqual([20, 5, 2.5, 1.25]);
    const counts = plateCounts(plan.targetPlatesPerSideKg);
    for (const [weight, count] of Object.entries(counts)) {
      expect(count).toBeLessThanOrEqual(
        home.platePairLimits?.[Number(weight)] ?? 0
      );
    }

    const overMax = solvePlateLoading({
      targetWeightKg: 500,
      barWeightKg: home.barWeightKg,
      availablePlatesKg: home.availablePlatesKg,
      platePairLimits: home.platePairLimits,
    });
    expect(overMax.achievedWeightKg).toBe(97.5);
    expect(overMax.targetPlatesPerSideKg).toEqual([20, 10, 5, 2.5, 1.25]);
    expect(overMax.rounded).toBe(true);
    expect(overMax.note).toBe(formatRoundedWeightNote(97.5, 500));

    const empty = deriveEquipmentConfig({
      ...cloneDefaultSettings().equipment,
      environment: 'home',
      barWeightKg: 20,
      homePlatePairs: Object.fromEntries(
        PLATE_SIZES_KG.map((size) => [size, 0])
      ) as Record<number, number>,
    });
    expect(empty.availablePlatesKg).toEqual([]);
    expect(empty.maxLoadKg).toBe(20);
    const emptyPlan = solvePlateLoading({
      targetWeightKg: 70,
      barWeightKg: empty.barWeightKg,
      availablePlatesKg: empty.availablePlatesKg,
      platePairLimits: empty.platePairLimits,
    });
    expect(emptyPlan.achievedWeightKg).toBe(20);
    expect(emptyPlan.targetPlatesPerSideKg).toEqual([]);
    expect(emptyPlan.rounded).toBe(true);
    expect(emptyPlan.note).toBe(formatRoundedWeightNote(20, 70));
  });

  it('supports commercial unlimited plates including 25 and 0.5 kg', () => {
    const commercial = commercialConfig();
    expect(commercial.platePairLimits).toBeUndefined();
    expect(commercial.maxLoadKg).toBeNull();
    expect(commercial.availablePlatesKg).toEqual([
      ...DEFAULT_COMMERCIAL_PLATES,
      0.5,
    ]);

    const work70 = solvePlateLoading({
      targetWeightKg: 70,
      barWeightKg: commercial.barWeightKg,
      availablePlatesKg: commercial.availablePlatesKg,
      platePairLimits: commercial.platePairLimits,
    });
    expect(work70.achievedWeightKg).toBe(70);
    expect(work70.targetPlatesPerSideKg).toEqual([25]);

    const work73 = solvePlateLoading({
      targetWeightKg: 73,
      barWeightKg: commercial.barWeightKg,
      availablePlatesKg: commercial.availablePlatesKg,
      platePairLimits: commercial.platePairLimits,
    });
    expect(work73.achievedWeightKg).toBe(73);
    expect(work73.targetPlatesPerSideKg).toEqual([25, 0.5, 0.5, 0.5]);
    expect(work73.rounded).toBe(false);
  });

  it('handles 0.5 kg plates and fractional weights without drift', () => {
    const half = solvePlateLoading({
      targetWeightKg: 21,
      barWeightKg: 20,
      availablePlatesKg: [0.5],
    });
    expect(half.achievedWeightKg).toBe(21);
    expect(half.targetPlatesPerSideKg).toEqual([0.5]);
    expect(half.rounded).toBe(false);

    const fractional = solvePlateLoading({
      targetWeightKg: 23.5,
      barWeightKg: 20,
      availablePlatesKg: [1.25, 0.5],
    });
    expect(fractional.achievedWeightKg).toBe(23.5);
    expect(fractional.targetPlatesPerSideKg).toEqual([1.25, 0.5]);
    expect(fractional.rounded).toBe(false);

    const repeatedHalf = solvePlateLoading({
      targetWeightKg: 27,
      barWeightKg: 20,
      availablePlatesKg: [0.5],
    });
    expect(repeatedHalf.achievedWeightKg).toBe(27);
    expect(repeatedHalf.targetPlatesPerSideKg).toEqual([
      0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
    ]);
    expect(formatWeightKg(repeatedHalf.achievedWeightKg)).toBe('27');
  });

  it('builds a 7 kg bar warm-up ramp strictly between bar and work weight', () => {
    const commercial = commercialConfig({
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    const ramp = generateWarmupRamp(70, {
      barWeightKg: 7,
      availablePlatesKg: commercial.availablePlatesKg,
      platePairLimits: commercial.platePairLimits,
    });
    expect(ramp).toEqual([
      { weightKg: 27, reps: 5 },
      { weightKg: 37, reps: 5 },
      { weightKg: 47, reps: 3 },
      { weightKg: 62, reps: 2 },
    ]);
    for (let index = 0; index < ramp.length; index += 1) {
      expect(ramp[index].weightKg).toBeGreaterThan(7);
      expect(ramp[index].weightKg).toBeLessThan(70);
      if (index > 0) {
        expect(ramp[index].weightKg).toBeGreaterThan(ramp[index - 1].weightKg);
      }
      const plan = solvePlateLoading({
        targetWeightKg: ramp[index].weightKg,
        barWeightKg: 7,
        availablePlatesKg: commercial.availablePlatesKg,
        platePairLimits: commercial.platePairLimits,
        mode: 'workset',
      });
      expect(plan.achievedWeightKg).toBe(ramp[index].weightKg);
      expect(plan.targetPlatesPerSideKg.length).toBeGreaterThan(0);
    }

    const home = homeConfig({
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    const homeRamp = generateWarmupRamp(70, {
      barWeightKg: 7,
      availablePlatesKg: home.availablePlatesKg,
      platePairLimits: home.platePairLimits,
    });
    expect(homeRamp.length).toBeGreaterThan(0);
    for (const step of homeRamp) {
      expect(step.weightKg).toBeGreaterThan(7);
      expect(step.weightKg).toBeLessThan(70);
      const plan = solvePlateLoading({
        targetWeightKg: step.weightKg,
        barWeightKg: 7,
        availablePlatesKg: home.availablePlatesKg,
        platePairLimits: home.platePairLimits,
        mode: 'workset',
      });
      expect(plan.achievedWeightKg).toBe(step.weightKg);
      const counts = plateCounts(plan.targetPlatesPerSideKg);
      for (const [weight, count] of Object.entries(counts)) {
        expect(count).toBeLessThanOrEqual(
          home.platePairLimits?.[Number(weight)] ?? 0
        );
      }
    }

    const exact = solvePlateLoading({
      targetWeightKg: 70,
      barWeightKg: 7,
      availablePlatesKg: commercial.availablePlatesKg,
      platePairLimits: commercial.platePairLimits,
    });
    expect(exact.achievedWeightKg).toBe(70);
    expect(exact.rounded).toBe(false);

    const options = {
      availablePlatesKg: commercial.availablePlatesKg,
      platePairLimits: commercial.platePairLimits,
    };
    expect(
      getSetTargetWeightKg(
        { liftId: 'squat', role: 'warmup', ordinal: 1 },
        { squat: 70 },
        7,
        options
      )
    ).toBe(27);
    expect(
      getSetTargetWeightKg(
        { liftId: 'squat', role: 'work', ordinal: 1 },
        { squat: 70 },
        7,
        options
      )
    ).toBe(70);
    // Day-one StrongLifts defaults are bar-relative (squat = bar = 7 kg).
    expect(
      getSetTargetWeightKg(
        { liftId: 'squat', role: 'work', ordinal: 1 },
        undefined,
        7,
        options
      )
    ).toBe(7);
  });

  it('threads equipment options through programEngine and clamps work weights to the bar', () => {
    const availablePlatesKg = [...DEFAULT_COMMERCIAL_PLATES, 0.5];
    const platePairLimits: Record<number, number> = {
      25: 2,
      20: 2,
      15: 2,
      10: 2,
      5: 2,
      2.5: 2,
      1.25: 2,
      0.5: 2,
    };
    const options = {
      barWeightKg: 25,
      availablePlatesKg,
      platePairLimits,
      maxLoadKg: 250,
    };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'full',
      options
    );
    expect(plan.equipment).toEqual(options);
    expect(plan.equipment).not.toBe(options);
    expect(plan.equipment?.availablePlatesKg).not.toBe(availablePlatesKg);
    expect(plan.equipment?.platePairLimits).not.toBe(platePairLimits);

    const sets = expandPlanSets(plan);
    expect(
      sets.find((set) => set.liftId === 'bench-press' && set.role === 'work')
        ?.weightKg
    ).toBe(25);
    expect(
      sets.find((set) => set.liftId === 'barbell-row' && set.role === 'work')
        ?.weightKg
    ).toBe(35);
    expect(
      sets.find((set) => set.liftId === 'squat' && set.role === 'work')
        ?.weightKg
    ).toBe(25);
    expect(getCurrentPlannedSet(plan, [])?.weightKg).toBe(25);
    expect(getWorkingWeightKg('bench-press')).toBe(20);

    availablePlatesKg.push(999);
    platePairLimits[25] = 0;
    expect(plan.equipment?.availablePlatesKg).toEqual([
      ...DEFAULT_COMMERCIAL_PLATES,
      0.5,
    ]);
    expect(plan.equipment?.platePairLimits?.[25]).toBe(2);

    const barOnlyPlan = generateSessionPlan('stronglifts-5x5', 'A', 'full', {
      barWeightKg: 25,
    });
    const barOnlySets = expandPlanSets(barOnlyPlan);
    expect(
      barOnlySets.find(
        (set) => set.liftId === 'bench-press' && set.role === 'work'
      )?.weightKg
    ).toBe(25);

    const defaultPlan = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    expect(defaultPlan.equipment).toBeUndefined();
    expect(
      expandPlanSets(defaultPlan)
        .filter((set) => set.role === 'warmup')
        .map((set) => set.weightKg)
    ).toEqual([]);
  });

  it('clamps below-bar work targets without mutating overrides', () => {
    const overrides = { squat: 10, 'bench-press': 12 };
    expect(
      getSetTargetWeightKg(
        { liftId: 'squat', role: 'work', ordinal: 1 },
        overrides,
        20
      )
    ).toBe(20);
    expect(
      getSetTargetWeightKg(
        { liftId: 'bench-press', role: 'work', ordinal: 1 },
        overrides,
        25
      )
    ).toBe(25);
    expect(
      getSetTargetWeightKg({ liftId: 'bench-press', role: 'work', ordinal: 1 })
    ).toBe(20);
    expect(overrides).toEqual({ squat: 10, 'bench-press': 12 });

    const plan = generateSessionPlan('stronglifts-5x5', 'A', 'low', {
      barWeightKg: 20,
      availablePlatesKg: [...DEFAULT_COMMERCIAL_PLATES],
    });
    const sets = expandPlanSets(plan, overrides);
    const workSet = sets.find((set) => set.role === 'work');
    expect(workSet?.weightKg).toBe(20);
    expect(overrides).toEqual({ squat: 10, 'bench-press': 12 });
    expect(expandPlanSets(plan, overrides)[0].weightKg).toBe(20);

    const current = getCurrentPlannedSet(plan, [], overrides);
    expect(current?.role).toBe('work');
    expect(current?.weightKg).toBe(20);
  });

  it('applies progression minimumWeightKg and incrementKg options', () => {
    const session = (id: string) => ({
      id,
      programId: 'stronglifts-5x5' as const,
      workoutId: 'A' as const,
      battery: 'full' as const,
      completedSets: [
        {
          liftId: 'squat' as const,
          role: 'work' as const,
          ordinal: 1,
          reps: 3,
          targetReps: 5,
          targetWeightKg: 70,
        },
      ],
      addedKg: 0,
      effort: null,
      note: '',
      nextUpWorkoutId: 'B' as const,
      nextUpLabel: 'Next up',
      bankedAt: '2026-01-01T10:00:00.000Z',
    });
    const history = [session('s1'), session('s2'), session('s3')];
    const floored = evaluateDeloads({
      history,
      liftWeights: {},
      minimumWeightKg: 65,
    });
    expect(floored.liftWeights.squat).toBe(65);
    const incremented = evaluateDeloads({
      history,
      liftWeights: {},
      minimumWeightKg: 20,
      incrementKg: 5,
    });
    expect(incremented.liftWeights.squat).toBe(62.5);
  });

  it('handles targets above the home max load gracefully during warm-up', () => {
    const home = homeConfig();
    const ramp = generateWarmupRamp(500, {
      barWeightKg: home.barWeightKg,
      availablePlatesKg: home.availablePlatesKg,
      platePairLimits: home.platePairLimits,
    });
    expect(ramp.length).toBeGreaterThanOrEqual(1);
    for (let index = 0; index < ramp.length; index += 1) {
      const step = ramp[index];
      expect(step.weightKg).toBeLessThan(500);
      const plan = solvePlateLoading({
        targetWeightKg: step.weightKg,
        barWeightKg: home.barWeightKg,
        availablePlatesKg: home.availablePlatesKg,
        platePairLimits: home.platePairLimits,
        mode: 'workset',
      });
      expect(plan.achievedWeightKg).toBe(step.weightKg);
      expect(plan.achievedWeightKg).toBeLessThanOrEqual(97.5);
    }
  });

  it('avoids long loops for extreme working weights', () => {
    const ramp = generateWarmupRamp(100000, { barWeightKg: 20 });
    expect(ramp).toEqual([
      { weightKg: 40000, reps: 5 },
      { weightKg: 55000, reps: 5 },
      { weightKg: 70000, reps: 3 },
      { weightKg: 85000, reps: 2 },
    ]);
  });

  it('solves 20 pairs of every size without exponential blowup', () => {
    const pairs = Object.fromEntries(
      PLATE_SIZES_KG.map((size) => [size, 20])
    ) as Record<number, number>;
    const home = deriveEquipmentConfig({
      ...cloneDefaultSettings().equipment,
      environment: 'home',
      barWeightKg: 20,
      homePlatePairs: pairs,
    });
    expect(home.maxLoadKg).toBe(3190);

    const start = Date.now();
    const plan = solvePlateLoading({
      targetWeightKg: 3190,
      barWeightKg: home.barWeightKg,
      availablePlatesKg: home.availablePlatesKg,
      platePairLimits: home.platePairLimits,
    });
    const elapsedMs = Date.now() - start;
    expect(plan.achievedWeightKg).toBe(3190);
    expect(plan.rounded).toBe(false);
    expect(plan.targetPlatesPerSideKg).toHaveLength(160);
    const counts = plateCounts(plan.targetPlatesPerSideKg);
    for (const size of PLATE_SIZES_KG) {
      expect(counts[size] ?? 0).toBeLessThanOrEqual(20);
    }
    expect(elapsedMs).toBeLessThan(1500);
  });

  it('removes J-cup, safety, and pin steps from station shift plans', () => {
    expect('pins' in STATION_SHIFT_COPY).toBe(false);
    expect('checkmark' in STATION_SHIFT_COPY).toBe(false);
    expect('benchToOverheadPress' in STATION_SHIFT_COPY.directives).toBe(
      false
    );

    const plans = [
      buildStationShiftPlan({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        toWeightKg: 20,
        nextSetRole: 'work',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      }),
      buildStationShiftPlan({
        fromLiftId: 'squat',
        toLiftId: 'overhead-press',
        fromWeightKg: 70,
        toWeightKg: 20,
        nextSetRole: 'work',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      }),
      buildStationShiftPlan({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 40,
        toWeightKg: 20,
        nextSetRole: 'work',
        nextSetOrdinal: 1,
        environment: 'separate-station',
      }),
      buildStationShiftPlan({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 40,
        toWeightKg: 40,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      }),
      buildStationShiftPlan({
        fromLiftId: 'squat',
        toLiftId: 'deadlift',
        fromWeightKg: 70,
        toWeightKg: 25,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      }),
    ];
    for (const plan of plans) {
      expect(plan.steps.some((step) => step.id === 'pins')).toBe(false);
      expect(plan.directive).not.toMatch(
        STATION_SHIFT_POLICY.bannedHardwarePattern
      );
      for (const step of plan.steps) {
        expect(step.text).not.toMatch(
          STATION_SHIFT_POLICY.bannedHardwarePattern
        );
      }
    }

    const benchMentionPattern = new RegExp(
      STATION_SHIFT_POLICY.benchMentionTerm,
      'i'
    );
    const noBenchPlans = plans.filter(
      (plan) =>
        plan.toLiftId === 'overhead-press' ||
        plan.fromLiftId === 'overhead-press'
    );
    for (const plan of noBenchPlans) {
      expect(plan.directive).not.toMatch(benchMentionPattern);
      for (const step of plan.steps) {
        expect(step.text).not.toMatch(benchMentionPattern);
      }
    }

    const home = homeConfig();
    const limitedShift = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 20,
      toWeightKg: 500,
      environment: 'same-rack',
      barWeightKg: home.barWeightKg,
      availablePlatesKg: home.availablePlatesKg,
      platePairLimits: home.platePairLimits,
    });
    expect(limitedShift.nextPlatesPerSideKg).toEqual([20, 10, 5, 2.5, 1.25]);
    const counts = plateCounts(limitedShift.nextPlatesPerSideKg);
    for (const [weight, count] of Object.entries(counts)) {
      expect(count).toBeLessThanOrEqual(
        home.platePairLimits?.[Number(weight)] ?? 0
      );
    }
  });

  it('passes platePairLimits through delta preview', () => {
    const home = homeConfig();
    const preview = buildDeltaPreview({
      upcomingSet: {
        liftName: 'Squat',
        role: 'work',
        ordinal: 1,
        totalInRole: 1,
        reps: 5,
      },
      currentWeightKg: 20,
      nextWeightKg: 77,
      barWeightKg: home.barWeightKg,
      availablePlatesKg: home.availablePlatesKg,
      platePairLimits: home.platePairLimits,
      currentPlatesPerSideKg: [],
    });
    expect(preview.targetWeightKg).toBe(77.5);
    expect(preview.targetPlan.targetPlatesPerSideKg).toEqual([
      20, 5, 2.5, 1.25,
    ]);
    expect(preview.roundedNote).toBe(formatRoundedWeightNote(77.5, 77));
  });

  it('reads the bar weight for next-up bookmarks', () => {
    const next = buildNextUp(
      'stronglifts-5x5',
      'A',
      undefined,
      undefined,
      7,
      { liftWeights: { squat: 70 } }
    );
    expect(next.weightKg).toBe(27);
    expect(next.label).toBe(
      formatNextUpLabel({
        workoutId: next.workoutId,
        liftName: next.liftName,
        reps: next.reps,
        weightKg: next.weightKg,
        firstSetLabel: next.firstSetLabel,
      })
    );
    expect(next.label).toContain('First warm-up (5 × 27 kg)');
    expect(buildNextUp('stronglifts-5x5', 'A').weightKg).toBe(20);
    expect(
      buildNextUp('stronglifts-5x5', 'A', undefined, undefined, Number.NaN, {
        liftWeights: { squat: 70 },
      }).weightKg
    ).toBe(30);
    expect(
      buildNextUp('stronglifts-5x5', 'A', undefined, undefined, 0, {
        liftWeights: { squat: 70 },
      }).weightKg
    ).toBe(30);
  });

  it('uses widget equipmentConfig for launch and active labels and keeps legacy default 20 kg', () => {
    const equipmentConfig = commercialConfig({
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    const base = {
      phase: 'launch' as const,
      programId: 'stronglifts-5x5' as const,
      workoutId: 'A' as const,
      battery: 'full' as const,
      liftWeights: { squat: 70 },
      completedSets: [],
    };
    expect(
      buildWidgetSnapshot({ ...base, equipmentConfig }).nextLabel
    ).toBe(formatWidgetNextAction('Squat', 5, 27));
    expect(
      buildWidgetSnapshot({ ...base, phase: 'active', equipmentConfig })
        .nextLabel
    ).toBe(formatWidgetNextAction('Squat', 5, 27));
    expect(buildWidgetSnapshot(base).nextLabel).toBe(
      'Next: Squat — 30 kg (5 reps)'
    );
  });

  it('wires sessionStore equipmentConfig defaults, commercial work stacks, and settings updates', () => {
    const defaults = deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment);
    expect(useSessionStore.getState().equipmentConfig).toEqual(defaults);

    const state = useSessionStore.getState();
    const plan = selectSessionPlan({
      programId: state.programId,
      workoutId: state.workoutId,
      battery: state.battery,
      equipmentConfig: state.equipmentConfig,
    });
    expect(plan.equipment?.barWeightKg).toBe(20);
    expect(plan.equipment?.availablePlatesKg).toEqual(
      DEFAULT_COMMERCIAL_PLATES
    );
    expect(
      selectSetWeightKg(state, { liftId: 'squat', role: 'work', ordinal: 1 })
    ).toBe(20);

    useSessionStore.setState({
      liftWeights: { squat: 70 },
      stallCounts: {},
      sessionExtended: false,
    });
    useSessionStore.getState().startEmptyBar();
    for (let guard = 0; guard < 12; guard += 1) {
      const current = useSessionStore.getState();
      if (current.phase === 'active' && current.completedSets.length >= 4) {
        break;
      }
      if (current.phase === 'active') {
        current.completeCurrentSet();
      } else if (current.phase === 'breather') {
        current.skipBreather();
      } else if (current.phase === 'rest') {
        current.finishRest();
      } else {
        break;
      }
    }
    expect(useSessionStore.getState().completedSets).toHaveLength(4);
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);

    const homeEquipment: EquipmentSettings = {
      ...cloneDefaultSettings().equipment,
      environment: 'home',
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    };
    useSettingsStore.setState({ equipment: homeEquipment });
    const expectedHome = deriveEquipmentConfig(homeEquipment);
    expect(useSessionStore.getState().equipmentConfig).toEqual(expectedHome);
    expect(useSessionStore.getState().equipmentConfig.barWeightKg).toBe(7);

    const currentConfig = useSessionStore.getState().equipmentConfig;
    useSettingsStore.setState({ theme: 'dark' });
    expect(useSessionStore.getState().equipmentConfig).toBe(currentConfig);
    useSettingsStore.setState({ theme: DEFAULT_APP_SETTINGS.theme });

    useSessionStore.setState({
      equipmentConfig: undefined as unknown as EquipmentConfig,
    });
    const fallbackPlan = selectSessionPlan({
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'low',
    });
    expect(fallbackPlan.equipment?.barWeightKg).toBe(7);
    expect(fallbackPlan.equipment?.availablePlatesKg).toEqual(
      expectedHome.availablePlatesKg
    );

    useSettingsStore.setState({
      equipment: {
        ...homeEquipment,
        environment: 'commercial',
        commercialPlates: [25, 0.5],
      },
    });
    expect(useSessionStore.getState().equipmentConfig.availablePlatesKg).toEqual(
      [25, 0.5]
    );
  });
});
