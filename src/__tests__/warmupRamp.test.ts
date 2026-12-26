import { formatOptionalEmptyBarPrimerCue } from '../copy/format';
import {
  expandPlanSets,
  generateSessionPlan,
  generateWarmupRamp,
  getCurrentPlannedSet,
  shouldShowEmptyBarPrimerCue,
} from '../program/programEngine';
import { getSetTargetWeightKg } from '../program/liftWeights';
import {
  findNearestLoadableWeightKg,
  solvePlateLoading,
} from '../solver/plateSolver';

describe('Warm-up ramp scaling', () => {
  it('builds the scaled percentage ramp rounded on added plate weight', () => {
    expect(generateWarmupRamp(20)).toEqual([]);
    expect(generateWarmupRamp(30)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 25, reps: 2 },
    ]);
    expect(generateWarmupRamp(40)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 30, reps: 3 },
      { weightKg: 35, reps: 2 },
    ]);
    expect(generateWarmupRamp(60)).toEqual([
      { weightKg: 25, reps: 5 },
      { weightKg: 35, reps: 5 },
      { weightKg: 40, reps: 3 },
      { weightKg: 50, reps: 2 },
    ]);
    expect(generateWarmupRamp(70)).toEqual([
      { weightKg: 30, reps: 5 },
      { weightKg: 40, reps: 5 },
      { weightKg: 50, reps: 3 },
      { weightKg: 60, reps: 2 },
    ]);
    expect(generateWarmupRamp(100)).toEqual([
      { weightKg: 40, reps: 5 },
      { weightKg: 55, reps: 5 },
      { weightKg: 70, reps: 3 },
      { weightKg: 85, reps: 2 },
    ]);
    expect(generateWarmupRamp(70, { barWeightKg: 7 })).toEqual([
      { weightKg: 27, reps: 5 },
      { weightKg: 37, reps: 5 },
      { weightKg: 47, reps: 3 },
      { weightKg: 62, reps: 2 },
    ]);
  });

  it('handles light lifts, below-bar targets, and decimal weights cleanly', () => {
    expect(generateWarmupRamp(10, { barWeightKg: 20 })).toEqual([]);
    expect(generateWarmupRamp(21)).toEqual([{ weightKg: 20, reps: 5 }]);
    expect(generateWarmupRamp(25)).toEqual([]);
    expect(generateWarmupRamp(22.5)).toEqual([]);
    expect(generateWarmupRamp(35)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 25, reps: 3 },
      { weightKg: 30, reps: 2 },
    ]);
    expect(generateWarmupRamp(62.5, { barWeightKg: 7.5 })).toEqual([
      { weightKg: 27.5, reps: 5 },
      { weightKg: 32.5, reps: 5 },
      { weightKg: 42.5, reps: 3 },
      { weightKg: 52.5, reps: 2 },
    ]);
  });

  it('emits no warm-ups at or below the bar and keeps an intentional bar fallback only when later warm-ups load', () => {
    expect(generateWarmupRamp(7, { barWeightKg: 7 })).toEqual([]);
    expect(generateWarmupRamp(5, { barWeightKg: 7 })).toEqual([]);

    const lightWork = generateWarmupRamp(20, { barWeightKg: 7 });
    expect(lightWork.length).toBeGreaterThan(1);
    expect(lightWork[0]).toEqual({ weightKg: 7, reps: 5 });
    expect(lightWork[lightWork.length - 1].weightKg).toBeLessThan(20);
  });

  it('snaps to a capped home rack inventory without exceeding pair limits', () => {
    const options = {
      barWeightKg: 20,
      availablePlatesKg: [20, 10],
      platePairLimits: { 20: 1, 10: 1 },
    };
    const ramp = generateWarmupRamp(60, options);
    expect(ramp).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 40, reps: 5 },
    ]);

    for (const step of ramp) {
      const plan = solvePlateLoading({
        targetWeightKg: step.weightKg,
        barWeightKg: 20,
        availablePlatesKg: options.availablePlatesKg,
        platePairLimits: options.platePairLimits,
        mode: 'workset',
      });
      expect(plan.achievedWeightKg).toBe(step.weightKg);
      const counts: Record<number, number> = {};
      for (const plate of plan.targetPlatesPerSideKg) {
        counts[plate] = (counts[plate] ?? 0) + 1;
      }
      for (const [plate, count] of Object.entries(counts)) {
        expect(count).toBeLessThanOrEqual(
          options.platePairLimits[Number(plate) as 20 | 10]
        );
      }
    }
  });

  it('snaps cleanly when 2.5 kg plates are unavailable', () => {
    const options = {
      barWeightKg: 20,
      availablePlatesKg: [25, 20, 15, 10, 5],
    };
    const ramp = generateWarmupRamp(60, options);
    expect(ramp).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 30, reps: 5 },
      { weightKg: 40, reps: 3 },
      { weightKg: 50, reps: 2 },
    ]);
    for (const step of ramp) {
      const plan = solvePlateLoading({
        targetWeightKg: step.weightKg,
        barWeightKg: options.barWeightKg,
        availablePlatesKg: options.availablePlatesKg,
        mode: 'workset',
      });
      expect(plan.achievedWeightKg).toBe(step.weightKg);
    }
  });

  it('prefers non-fractional plates before falling back to micro-plates', () => {
    const preferred = generateWarmupRamp(100, {
      barWeightKg: 20,
      availablePlatesKg: [25, 10, 1.25],
    });
    expect(preferred).toEqual([
      { weightKg: 40, reps: 5 },
      { weightKg: 60, reps: 5 },
      { weightKg: 70, reps: 3 },
      { weightKg: 80, reps: 2 },
    ]);

    const microOnly = generateWarmupRamp(70, {
      barWeightKg: 20,
      availablePlatesKg: [1.25, 0.5],
    });
    expect(microOnly).toEqual([
      { weightKg: 30, reps: 5 },
      { weightKg: 40, reps: 5 },
      { weightKg: 50, reps: 3 },
      { weightKg: 60, reps: 2 },
    ]);

    const microLimited = generateWarmupRamp(70, {
      barWeightKg: 20,
      availablePlatesKg: [1.25, 0.5],
      platePairLimits: { 1.25: 1, 0.5: 1 },
    });
    expect(microLimited).toEqual([{ weightKg: 23.5, reps: 5 }]);
  });

  it('falls back to the bar when no plate fits below the working weight', () => {
    expect(
      generateWarmupRamp(65, {
        barWeightKg: 20,
        availablePlatesKg: [25],
        platePairLimits: { 25: 1 },
      })
    ).toEqual([{ weightKg: 20, reps: 5 }]);
  });

  it('finds the nearest loadable weight within the bounded range with downward ties', () => {
    expect(
      findNearestLoadableWeightKg({
        targetWeightKg: 60,
        barWeightKg: 20,
        availablePlatesKg: [25, 10],
        platePairLimits: { 25: 1, 10: 1 },
        belowWeightKg: 68,
      })
    ).toBe(40);
    expect(
      findNearestLoadableWeightKg({
        targetWeightKg: 60,
        barWeightKg: 20,
        availablePlatesKg: [25, 10],
        platePairLimits: { 25: 1, 10: 1 },
      })
    ).toBe(70);
    expect(
      findNearestLoadableWeightKg({
        targetWeightKg: 30,
        barWeightKg: 20,
        availablePlatesKg: [10],
        belowWeightKg: 60,
      })
    ).toBe(20);
  });

  it('keeps the exact same primary-lift warm-up ramp across Low, Half, and Full Battery', () => {
    const weights = { squat: 70 };
    const low = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'low',
      undefined,
      weights
    );
    const half = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'half',
      undefined,
      weights
    );
    const full = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'full',
      undefined,
      weights
    );

    const warmups = (plan: typeof full) =>
      expandPlanSets(plan, weights)
        .filter((set) => set.liftId === 'squat' && set.role === 'warmup')
        .map((set) => ({
          liftId: set.liftId,
          ordinal: set.ordinal,
          totalInRole: set.totalInRole,
          reps: set.reps,
          weightKg: set.weightKg,
        }));

    expect(warmups(low)).toEqual(warmups(half));
    expect(warmups(low)).toEqual(warmups(full));
    expect(low.exercises[0].workSets).toBe(1);
    expect(low.exercises).toHaveLength(1);
    expect(full.exercises.map((exercise) => exercise.workSets)).toEqual([
      5, 5, 5,
    ]);
  });

  it('generates the same per-lift warm-up ramp for every lift in Half and Full Battery', () => {
    const weights = {
      squat: 70,
      'bench-press': 70,
      'barbell-row': 60,
    };
    const half = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'half',
      undefined,
      weights
    );
    const full = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'full',
      undefined,
      weights
    );
    const warmupsByLift = (plan: typeof full) => {
      const sets = expandPlanSets(plan, weights).filter(
        (set) => set.role === 'warmup'
      );
      return (['squat', 'bench-press', 'barbell-row'] as const).map((liftId) =>
        sets
          .filter((set) => set.liftId === liftId)
          .map((set) => [
            set.key,
            set.ordinal,
            set.totalInRole,
            set.weightKg,
            set.reps,
          ])
      );
    };
    const halfWarmups = warmupsByLift(half);
    const fullWarmups = warmupsByLift(full);
    expect(halfWarmups).toEqual(fullWarmups);
    expect(halfWarmups).toEqual([
      generateWarmupRamp(70).map((step, index) => [
        `squat:warmup:${index + 1}`,
        index + 1,
        generateWarmupRamp(70).length,
        step.weightKg,
        step.reps,
      ]),
      generateWarmupRamp(70).map((step, index) => [
        `bench-press:warmup:${index + 1}`,
        index + 1,
        generateWarmupRamp(70).length,
        step.weightKg,
        step.reps,
      ]),
      generateWarmupRamp(60).map((step, index) => [
        `barbell-row:warmup:${index + 1}`,
        index + 1,
        generateWarmupRamp(60).length,
        step.weightKg,
        step.reps,
      ]),
    ]);
    expect(half.exercises.map((exercise) => exercise.warmUpSets)).toEqual([
      4, 4, 4,
    ]);
    expect(full.exercises.map((exercise) => exercise.warmUpSets)).toEqual([
      4, 4, 4,
    ]);
  });

  it('omits warm-ups on secondary lifts whose working weight is at or below the bar', () => {
    const weights = { squat: 70, 'bench-press': 20, 'barbell-row': 15 };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'half',
      { barWeightKg: 20 },
      weights
    );
    const sets = expandPlanSets(plan, weights);
    expect(
      sets.filter(
        (set) =>
          (set.liftId === 'bench-press' || set.liftId === 'barbell-row') &&
          set.role === 'warmup'
      )
    ).toEqual([]);
    expect(plan.exercises.map((exercise) => exercise.warmUpSets)).toEqual([
      4, 0, 0,
    ]);
    expect(
      sets.find((set) => set.liftId === 'bench-press' && set.role === 'work')
        ?.weightKg
    ).toBe(20);
    expect(
      sets.find((set) => set.liftId === 'barbell-row' && set.role === 'work')
        ?.weightKg
    ).toBe(20);
  });

  it('uses the full ramp when a working-weight override changes the load', () => {
    const low = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    const full = generateSessionPlan('stronglifts-5x5', 'A', 'full');
    const weights = {
      squat: 100,
      'bench-press': 20,
      'barbell-row': 20,
    };

    const lowWarmups = expandPlanSets(low, weights).filter(
      (set) => set.role === 'warmup'
    );
    const fullWarmups = expandPlanSets(full, weights).filter(
      (set) => set.role === 'warmup'
    );
    expect(lowWarmups.map((set) => [set.weightKg, set.reps])).toEqual(
      fullWarmups.map((set) => [set.weightKg, set.reps])
    );
    expect(lowWarmups.map((set) => set.weightKg)).toEqual([40, 55, 70, 85]);
  });

  it('resolves each warm-up set target weight from its ordinal without battery input', () => {
    const weights = { squat: 70 };
    const ramp = generateWarmupRamp(70);
    ramp.forEach((step, index) => {
      expect(
        getSetTargetWeightKg(
          { liftId: 'squat', role: 'warmup', ordinal: index + 1 },
          weights
        )
      ).toBe(step.weightKg);
    });
    expect(
      getSetTargetWeightKg(
        { liftId: 'squat', role: 'work', ordinal: 1 },
        weights
      )
    ).toBe(70);
  });

  it('snaps warm-up targets to clean finite-inventory plate stacks', () => {
    const sequence = (workingWeightKg: number) => {
      let prevStack: number[] = [];
      const warmupStacks = generateWarmupRamp(workingWeightKg).map((step) => {
        const plan = solvePlateLoading({
          targetWeightKg: step.weightKg,
          currentPlatesPerSideKg: prevStack,
          mode: 'warmup',
        });
        prevStack = plan.targetPlatesPerSideKg;
        return prevStack;
      });
      const workPlan = solvePlateLoading({
        targetWeightKg: workingWeightKg,
        currentPlatesPerSideKg: prevStack,
        mode: 'workset',
      });
      return { warmupStacks, workStack: workPlan.targetPlatesPerSideKg };
    };

    expect(sequence(60)).toEqual({
      warmupStacks: [[2.5], [2.5, 5], [10], [15]],
      workStack: [20],
    });
    expect(sequence(70)).toEqual({
      warmupStacks: [[5], [10], [15], [20]],
      workStack: [20, 5],
    });
    expect(sequence(80)).toEqual({
      warmupStacks: [[5], [10, 2.5], [15, 2.5], [20, 5]],
      workStack: [20, 10],
    });
    expect(sequence(100)).toEqual({
      warmupStacks: [[10], [15, 2.5], [20, 5], [20, 10, 2.5]],
      workStack: [20, 20],
    });
  });

  it('progresses through every warm-up set before work sets', () => {
    const weights = { squat: 70 };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'low',
      undefined,
      weights
    );
    const sets = expandPlanSets(plan, weights);
    expect(sets.map((set) => [set.role, set.ordinal, set.reps, set.weightKg])).toEqual([
      ['warmup', 1, 5, 30],
      ['warmup', 2, 5, 40],
      ['warmup', 3, 3, 50],
      ['warmup', 4, 2, 60],
      ['work', 1, 5, 70],
    ]);

    const completed: Array<{
      liftId: 'squat';
      role: 'warmup' | 'work';
      ordinal: number;
      reps: number;
    }> = [];
    for (const set of sets) {
      expect(getCurrentPlannedSet(plan, completed, weights)?.key).toBe(
        set.key
      );
      completed.push({
        liftId: 'squat',
        role: set.role,
        ordinal: set.ordinal,
        reps: set.reps,
      });
    }
    expect(getCurrentPlannedSet(plan, completed, weights)).toBeNull();
  });

  describe('optional empty-bar primer cue', () => {
    it('shows only when warm-ups exist, start 10 kg above the bar, and are not deadlift', () => {
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'squat',
          liftName: 'Squat',
          barWeightKg: 20,
          warmups: generateWarmupRamp(70),
        })
      ).toBe(true);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'squat',
          liftName: 'Squat',
          barWeightKg: 20,
          warmups: generateWarmupRamp(60),
        })
      ).toBe(false);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'squat',
          liftName: 'Squat',
          barWeightKg: 20,
          warmups: generateWarmupRamp(20),
        })
      ).toBe(false);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'deadlift',
          liftName: 'Deadlift',
          barWeightKg: 20,
          warmups: generateWarmupRamp(100),
        })
      ).toBe(false);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'squat',
          liftName: 'dEaDlIfT',
          barWeightKg: 20,
          warmups: generateWarmupRamp(100),
        })
      ).toBe(false);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'squat',
          liftName: 'Squat',
          barWeightKg: 7,
          warmups: generateWarmupRamp(70, { barWeightKg: 7 }),
        })
      ).toBe(true);
    });

    it('formats the uncounted primer cue with the configured bar weight', () => {
      expect(formatOptionalEmptyBarPrimerCue(20)).toBe(
        'Optional: 5–10 reps with the empty bar (20 kg).'
      );
      expect(formatOptionalEmptyBarPrimerCue(7)).toContain('(7 kg)');
    });

    it('applies to qualifying secondary lifts while hiding 0 warm-up and deadlift cues', () => {
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'bench-press',
          liftName: 'Bench Press',
          barWeightKg: 20,
          warmups: generateWarmupRamp(70),
        })
      ).toBe(true);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'overhead-press',
          liftName: 'Overhead Press',
          barWeightKg: 20,
          warmups: generateWarmupRamp(70),
        })
      ).toBe(true);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'bench-press',
          liftName: 'Bench Press',
          barWeightKg: 20,
          warmups: generateWarmupRamp(20),
        })
      ).toBe(false);
      expect(
        shouldShowEmptyBarPrimerCue({
          liftId: 'deadlift',
          liftName: 'Deadlift',
          barWeightKg: 20,
          warmups: generateWarmupRamp(100),
        })
      ).toBe(false);
    });
  });
});
