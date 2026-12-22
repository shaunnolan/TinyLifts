import {
  expandPlanSets,
  generateSessionPlan,
  generateWarmupRamp,
  getCurrentPlannedSet,
} from '../program/programEngine';
import { getSetTargetWeightKg } from '../program/liftWeights';
import { solvePlateLoading } from '../solver/plateSolver';

describe('Warm-up ramp scaling', () => {
  it('builds a deterministic full ramp from the empty bar to the working weight', () => {
    expect(generateWarmupRamp(70)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 40, reps: 5 },
      { weightKg: 50, reps: 3 },
      { weightKg: 60, reps: 2 },
    ]);
    expect(generateWarmupRamp(60)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 30, reps: 5 },
      { weightKg: 40, reps: 3 },
      { weightKg: 50, reps: 2 },
    ]);
    expect(generateWarmupRamp(80)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 40, reps: 5 },
      { weightKg: 60, reps: 3 },
      { weightKg: 70, reps: 2 },
    ]);
    expect(generateWarmupRamp(100)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 50, reps: 5 },
      { weightKg: 70, reps: 3 },
      { weightKg: 90, reps: 2 },
    ]);
    expect(generateWarmupRamp(20)).toEqual([]);
  });

  it('prefers plate-friendly warm-up steps without change-plate churn', () => {
    expect(generateWarmupRamp(70).map((step) => step.weightKg)).toEqual([
      20, 40, 50, 60,
    ]);
    expect(generateWarmupRamp(40).map((step) => step.weightKg)).toEqual([
      20, 25, 30, 35,
    ]);
    expect(generateWarmupRamp(45).map((step) => step.weightKg)).toEqual([
      20, 25, 30, 40,
    ]);
  });

  it('gracefully reduces warm-up sets when the working weight is close to the bar', () => {
    expect(generateWarmupRamp(20)).toEqual([]);
    expect(generateWarmupRamp(21)).toEqual([{ weightKg: 20, reps: 5 }]);
    expect(generateWarmupRamp(25)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 22.5, reps: 2 },
    ]);
    expect(generateWarmupRamp(27.5)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 22.5, reps: 2 },
      { weightKg: 25, reps: 2 },
    ]);
    expect(generateWarmupRamp(30)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 22.5, reps: 3 },
      { weightKg: 25, reps: 2 },
      { weightKg: 27.5, reps: 2 },
    ]);
  });

  it('defaults to four strictly increasing warm-up sets whenever three lighter loads fit', () => {
    for (const workingWeightKg of [35, 40, 45, 60, 70, 80, 100, 120]) {
      const ramp = generateWarmupRamp(workingWeightKg);
      expect(ramp).toHaveLength(4);
      expect(ramp[0].weightKg).toBe(20);
      for (let index = 1; index < ramp.length; index += 1) {
        expect(ramp[index].weightKg).toBeGreaterThan(ramp[index - 1].weightKg);
      }
      expect(ramp[ramp.length - 1].weightKg).toBeLessThan(workingWeightKg);
    }
  });

  it('keeps the exact same primary-lift warm-up ramp across Low, Half, and Full Battery', () => {
    const low = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    const half = generateSessionPlan('stronglifts-5x5', 'A', 'half');
    const full = generateSessionPlan('stronglifts-5x5', 'A', 'full');

    const warmups = (plan: typeof full) =>
      expandPlanSets(plan)
        .filter((set) => set.role === 'warmup')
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

  it('uses the full ramp when a working-weight override changes the load', () => {
    const low = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    const full = generateSessionPlan('stronglifts-5x5', 'A', 'full');
    const weights = { squat: 100 };

    const lowWarmups = expandPlanSets(low, weights).filter(
      (set) => set.role === 'warmup'
    );
    const fullWarmups = expandPlanSets(full, weights).filter(
      (set) => set.role === 'warmup'
    );
    expect(lowWarmups.map((set) => [set.weightKg, set.reps])).toEqual(
      fullWarmups.map((set) => [set.weightKg, set.reps])
    );
    expect(lowWarmups.map((set) => set.weightKg)).toEqual([20, 50, 70, 90]);
  });

  it('resolves each warm-up set target weight from its ordinal without battery input', () => {
    const ramp = generateWarmupRamp(70);
    ramp.forEach((step, index) => {
      expect(
        getSetTargetWeightKg({ liftId: 'squat', role: 'warmup', ordinal: index + 1 })
      ).toBe(step.weightKg);
    });
    expect(
      getSetTargetWeightKg({ liftId: 'squat', role: 'work', ordinal: 1 })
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
      warmupStacks: [[], [5], [10], [15]],
      workStack: [20],
    });
    expect(sequence(70)).toEqual({
      warmupStacks: [[], [10], [15], [20]],
      workStack: [20, 5],
    });
    expect(sequence(80)).toEqual({
      warmupStacks: [[], [10], [20], [20, 5]],
      workStack: [20, 10],
    });
    expect(sequence(100)).toEqual({
      warmupStacks: [[], [15], [15, 10], [20, 15]],
      workStack: [20, 20],
    });
  });

  it('progresses through every warm-up set before work sets', () => {
    const plan = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    const sets = expandPlanSets(plan);
    expect(sets.map((set) => [set.role, set.ordinal, set.reps, set.weightKg])).toEqual([
      ['warmup', 1, 5, 20],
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
      expect(getCurrentPlannedSet(plan, completed)?.key).toBe(set.key);
      completed.push({
        liftId: 'squat',
        role: set.role,
        ordinal: set.ordinal,
        reps: set.reps,
      });
    }
    expect(getCurrentPlannedSet(plan, completed)).toBeNull();
  });
});
