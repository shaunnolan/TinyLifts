import {
  expandPlanSets,
  generateSessionPlan,
  generateWarmupRamp,
  getCurrentPlannedSet,
} from '../program/programEngine';
import { getSetTargetWeightKg } from '../program/liftWeights';

describe('Warm-up ramp scaling', () => {
  it('builds a deterministic full ramp from the empty bar to the working weight', () => {
    expect(generateWarmupRamp(70)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 35, reps: 5 },
      { weightKg: 50, reps: 3 },
      { weightKg: 60, reps: 2 },
    ]);
    expect(generateWarmupRamp(60)).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 30, reps: 5 },
      { weightKg: 42.5, reps: 3 },
      { weightKg: 50, reps: 2 },
    ]);
    expect(generateWarmupRamp(20)).toEqual([{ weightKg: 20, reps: 5 }]);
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
    expect(lowWarmups.map((set) => set.weightKg)).toEqual([
      20, 50, 70, 85,
    ]);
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

  it('progresses through every warm-up set before work sets', () => {
    const plan = generateSessionPlan('stronglifts-5x5', 'A', 'low');
    const sets = expandPlanSets(plan);
    expect(sets.map((set) => [set.role, set.ordinal, set.reps, set.weightKg])).toEqual([
      ['warmup', 1, 5, 20],
      ['warmup', 2, 5, 35],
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
