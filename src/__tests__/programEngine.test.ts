import {
  getDefaultWorkoutIdForHistory,
  expandPlanSets,
  generateSessionPlan,
  getCurrentPlannedSet,
  isExerciseTransition,
  LIFT_NAMES,
  nextWorkoutId,
  PROGRAMS,
  summarizePlan,
} from '../program/programEngine';

describe('Program engine', () => {
  describe('StrongLifts 5x5', () => {
    it('generates Full Battery Workout A with 5x5 across Squat, Bench Press, and Barbell Row', () => {
      const plan = generateSessionPlan('stronglifts-5x5', 'A', 'full');

      expect(plan.programName).toBe(PROGRAMS['stronglifts-5x5'].name);
      expect(plan.battery).toBe('full');
      expect(plan.estimatedMinutes).toBe(55);
      expect(
        plan.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        [LIFT_NAMES.squat, 5, 5],
        [LIFT_NAMES['bench-press'], 5, 5],
        [LIFT_NAMES['barbell-row'], 5, 5],
      ]);
      expect(plan.exercises[0]).toMatchObject({
        warmUpSets: 0,
        warmUpReps: 5,
      });
      expect(plan.exercises.map((e) => e.warmUpSets)).toEqual([0, 0, 2]);
      const workWeights = expandPlanSets(plan)
        .filter((set) => set.role === 'work')
        .reduce<Record<string, number>>((weights, set) => {
          weights[set.liftId] = set.weightKg;
          return weights;
        }, {});
      expect(workWeights).toEqual({
        squat: 20,
        'bench-press': 20,
        'barbell-row': 30,
      });
    });

    it('generates Full Battery Workout B with 5x5 Squat, 5x5 Overhead Press, and 1x5 Deadlift', () => {
      const plan = generateSessionPlan('stronglifts-5x5', 'B', 'full');

      expect(
        plan.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        [LIFT_NAMES.squat, 5, 5],
        [LIFT_NAMES['overhead-press'], 5, 5],
        [LIFT_NAMES.deadlift, 1, 5],
      ]);
      expect(plan.exercises.map((e) => e.warmUpSets)).toEqual([0, 0, 3]);
    });

    it('generates Half Battery as reduced 3x5 volume across planned lifts', () => {
      const planA = generateSessionPlan('stronglifts-5x5', 'A', 'half');
      const planB = generateSessionPlan('stronglifts-5x5', 'B', 'half');

      expect(planA.estimatedMinutes).toBe(30);
      expect(
        planA.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        [LIFT_NAMES.squat, 3, 5],
        [LIFT_NAMES['bench-press'], 3, 5],
        [LIFT_NAMES['barbell-row'], 3, 5],
      ]);
      expect(
        planB.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        [LIFT_NAMES.squat, 3, 5],
        [LIFT_NAMES['overhead-press'], 3, 5],
        [LIFT_NAMES.deadlift, 1, 5],
      ]);
      expect(planA.exercises.map((e) => e.warmUpSets)).toEqual([0, 0, 2]);
      expect(planB.exercises.map((e) => e.warmUpSets)).toEqual([0, 0, 3]);
    });

    it('generates Low Battery as Squat warm-up plus one top work set', () => {
      for (const workoutId of ['A', 'B'] as const) {
        const plan = generateSessionPlan(
          'stronglifts-5x5',
          workoutId,
          'low',
          undefined,
          { squat: 70 }
        );

        expect(plan.estimatedMinutes).toBe(10);
        expect(plan.exercises).toHaveLength(1);
        expect(plan.exercises[0]).toMatchObject({
          name: LIFT_NAMES.squat,
          warmUpSets: 4,
          warmUpReps: 5,
          workSets: 1,
          reps: 5,
        });

        const sets = expandPlanSets(plan, { squat: 70 });
        expect(sets.map((s) => [s.liftName, s.role, s.ordinal, s.reps])).toEqual([
          [LIFT_NAMES.squat, 'warmup', 1, 5],
          [LIFT_NAMES.squat, 'warmup', 2, 5],
          [LIFT_NAMES.squat, 'warmup', 3, 3],
          [LIFT_NAMES.squat, 'warmup', 4, 2],
          [LIFT_NAMES.squat, 'work', 1, 5],
        ]);
        expect(
          sets.filter((s) => s.role === 'warmup').map((s) => s.weightKg)
        ).toEqual([30, 40, 50, 60]);
      }
    });
  });

  describe('Starting Strength', () => {
    it('generates Full Battery Workout A with 3x5 Squat, 3x5 Bench Press, and 1x5 Deadlift', () => {
      const plan = generateSessionPlan('starting-strength', 'A', 'full');

      expect(plan.programName).toBe(PROGRAMS['starting-strength'].name);
      expect(plan.estimatedMinutes).toBe(55);
      expect(
        plan.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        [LIFT_NAMES.squat, 3, 5],
        [LIFT_NAMES['bench-press'], 3, 5],
        [LIFT_NAMES.deadlift, 1, 5],
      ]);
      expect(plan.exercises.map((e) => e.warmUpSets)).toEqual([4, 0, 4]);
    });

    it('generates Full Battery Workout B with 3x5 Squat, 3x5 Overhead Press, and 5x3 Power Clean', () => {
      const plan = generateSessionPlan('starting-strength', 'B', 'full');

      expect(
        plan.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        [LIFT_NAMES.squat, 3, 5],
        [LIFT_NAMES['overhead-press'], 3, 5],
        [LIFT_NAMES['power-clean'], 5, 3],
      ]);
      expect(plan.exercises.map((e) => e.warmUpSets)).toEqual([4, 0, 3]);
    });

    it('generates Half Battery as reduced volume: 2x5 main lifts and 3x3 Power Clean', () => {
      const planA = generateSessionPlan('starting-strength', 'A', 'half');
      const planB = generateSessionPlan('starting-strength', 'B', 'half');

      expect(planA.estimatedMinutes).toBe(30);
      expect(
        planA.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        ['Squat', 2, 5],
        ['Bench Press', 2, 5],
        ['Deadlift', 1, 5],
      ]);
      expect(
        planB.exercises.map((e) => [e.name, e.workSets, e.reps])
      ).toEqual([
        ['Squat', 2, 5],
        ['Overhead Press', 2, 5],
        ['Power Clean', 3, 3],
      ]);
      expect(planA.exercises.map((e) => e.warmUpSets)).toEqual([4, 0, 4]);
      expect(planB.exercises.map((e) => e.warmUpSets)).toEqual([4, 0, 3]);
    });

    it('generates Low Battery as Squat warm-up plus one top work set', () => {
      const plan = generateSessionPlan('starting-strength', 'A', 'low');

      expect(plan.estimatedMinutes).toBe(10);
      expect(plan.exercises).toHaveLength(1);
      expect(plan.exercises[0]).toMatchObject({
        name: 'Squat',
        warmUpSets: 4,
        warmUpReps: 5,
        workSets: 1,
        reps: 5,
      });
    });
  });

  describe('Workout alternation and progress lookup', () => {
    it('orders StrongLifts Workout A and B lifts and seeds bar-relative starting weights on 20 kg and 7 kg bars', () => {
      expect(PROGRAMS['stronglifts-5x5'].workouts.A.map((e) => e.liftId)).toEqual([
        'squat',
        'bench-press',
        'barbell-row',
      ]);
      expect(PROGRAMS['stronglifts-5x5'].workouts.B.map((e) => e.liftId)).toEqual([
        'squat',
        'overhead-press',
        'deadlift',
      ]);

      const firstWorkWeights = (
        workoutId: 'A' | 'B',
        barWeightKg: number
      ) => {
        const plan = generateSessionPlan(
          'stronglifts-5x5',
          workoutId,
          'full',
          { barWeightKg }
        );
        const result: Record<string, number> = {};
        for (const exercise of plan.exercises) {
          const workSet = expandPlanSets(plan).find(
            (set) => set.liftId === exercise.liftId && set.role === 'work'
          );
          result[exercise.liftId] = workSet?.weightKg ?? 0;
        }
        return result;
      };

      expect(firstWorkWeights('A', 20)).toEqual({
        squat: 20,
        'bench-press': 20,
        'barbell-row': 30,
      });
      expect(firstWorkWeights('B', 20)).toEqual({
        squat: 20,
        'overhead-press': 20,
        deadlift: 40,
      });
      expect(firstWorkWeights('A', 7)).toEqual({
        squat: 7,
        'bench-press': 7,
        'barbell-row': 17,
      });
      expect(firstWorkWeights('B', 7)).toEqual({
        squat: 7,
        'overhead-press': 7,
        deadlift: 27,
      });
    });

    it('keeps Deadlift at 1x5 across full, half, and low battery schemes', () => {
      for (const battery of ['full', 'half'] as const) {
        const plan = generateSessionPlan('stronglifts-5x5', 'B', battery);
        const deadlift = plan.exercises.find(
          (exercise) => exercise.liftId === 'deadlift'
        );
        expect(deadlift).toMatchObject({ workSets: 1, reps: 5 });
      }
      const lowPlan = generateSessionPlan(
        'stronglifts-5x5',
        'B',
        'low',
        undefined,
        { deadlift: 100 }
      );
      expect(lowPlan.exercises[0]).toMatchObject({
        liftId: 'squat',
        workSets: 1,
        reps: 5,
      });
      const lowConfig = generateSessionPlan('stronglifts-5x5', 'A', 'low');
      expect(lowConfig.exercises[0]).toMatchObject({
        liftId: 'squat',
        workSets: 1,
        reps: 5,
      });
    });

    it('alternates A and B workouts', () => {
      expect(nextWorkoutId('A')).toBe('B');
      expect(nextWorkoutId('B')).toBe('A');
      expect(getDefaultWorkoutIdForHistory([])).toBe('A');
      expect(getDefaultWorkoutIdForHistory([{ workoutId: 'A' }])).toBe('B');
      expect(getDefaultWorkoutIdForHistory([{ workoutId: 'B' }])).toBe('A');
    });

    it('tracks the next uncompleted set and reports completion when all sets are logged', () => {
      const plan = generateSessionPlan('stronglifts-5x5', 'A', 'full');
      const sets = expandPlanSets(plan);

      expect(getCurrentPlannedSet(plan, [])?.key).toBe(sets[0].key);

      const completed = sets.slice(0, 2).map((set) => ({
        liftId: set.liftId,
        role: set.role,
        ordinal: set.ordinal,
        reps: set.reps,
      }));
      expect(getCurrentPlannedSet(plan, completed)?.key).toBe(sets[2].key);

      const allCompleted = sets.map((set) => ({
        liftId: set.liftId,
        role: set.role,
        ordinal: set.ordinal,
        reps: set.reps,
      }));
      expect(getCurrentPlannedSet(plan, allCompleted)).toBeNull();
    });

    it('summarizes work sets per lift', () => {
      const plan = generateSessionPlan('starting-strength', 'B', 'full');
      expect(summarizePlan(plan)).toBe(
        'Squat 3×5 • Overhead Press 3×5 • Power Clean 5×3'
      );
    });
  });

  describe('Universal warm-ups across lifts', () => {
    it('generates warm-up counts for every lift from actual working weights', () => {
      const weights = {
        squat: 70,
        'bench-press': 70,
        'barbell-row': 60,
      };
      const full = generateSessionPlan(
        'stronglifts-5x5',
        'A',
        'full',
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
      expect(full.exercises.map((e) => [e.liftId, e.warmUpSets])).toEqual([
        ['squat', 4],
        ['bench-press', 4],
        ['barbell-row', 4],
      ]);
      expect(half.exercises.map((e) => e.warmUpSets)).toEqual([4, 4, 4]);

      const sets = expandPlanSets(full, weights);
      const benchWarmups = sets.filter(
        (set) => set.liftId === 'bench-press' && set.role === 'warmup'
      );
      expect(
        benchWarmups.map((set) => [
          set.key,
          set.ordinal,
          set.totalInRole,
          set.weightKg,
          set.reps,
        ])
      ).toEqual([
        ['bench-press:warmup:1', 1, 4, 30, 5],
        ['bench-press:warmup:2', 2, 4, 40, 5],
        ['bench-press:warmup:3', 3, 4, 50, 3],
        ['bench-press:warmup:4', 4, 4, 60, 2],
      ]);
      const rowWarmups = sets.filter(
        (set) => set.liftId === 'barbell-row' && set.role === 'warmup'
      );
      expect(rowWarmups.map((set) => set.weightKg)).toEqual([25, 35, 40, 50]);
      expect(rowWarmups.every((set) => set.totalInRole === 4)).toBe(true);
    });

    it('generates 0 warm-ups for secondary lifts at or below the bar weight', () => {
      const plan = generateSessionPlan(
        'stronglifts-5x5',
        'A',
        'full',
        { barWeightKg: 20 },
        { squat: 70, 'bench-press': 20, 'barbell-row': 15 }
      );
      expect(plan.exercises.map((e) => e.warmUpSets)).toEqual([4, 0, 0]);
      const sets = expandPlanSets(plan, {
        squat: 70,
        'bench-press': 20,
        'barbell-row': 15,
      });
      expect(
        sets.find((set) => set.liftId === 'bench-press')
      ).toMatchObject({ role: 'work', ordinal: 1, totalInRole: 5, weightKg: 20 });
      expect(
        sets.find((set) => set.liftId === 'barbell-row')
      ).toMatchObject({ role: 'work', ordinal: 1, totalInRole: 5, weightKg: 20 });
    });

    it('advances cleanly into Lift 2 warm-ups with per-lift counters', () => {
      const weights = { squat: 70, 'bench-press': 70 };
      const plan = generateSessionPlan(
        'stronglifts-5x5',
        'A',
        'full',
        undefined,
        weights
      );
      const squatSets = expandPlanSets(plan, weights).filter(
        (set) => set.liftId === 'squat'
      );
      const completed = squatSets.map((set) => ({
        liftId: set.liftId,
        role: set.role,
        ordinal: set.ordinal,
        reps: set.reps,
      }));
      expect(
        getCurrentPlannedSet(plan, completed, weights)
      ).toMatchObject({
        key: 'bench-press:warmup:1',
        liftId: 'bench-press',
        role: 'warmup',
        ordinal: 1,
        totalInRole: 4,
      });
      const afterFirstBench = [
        ...completed,
        {
          liftId: 'bench-press' as const,
          role: 'warmup' as const,
          ordinal: 1,
          reps: 5,
        },
      ];
      expect(
        getCurrentPlannedSet(plan, afterFirstBench, weights)
      ).toMatchObject({
        key: 'bench-press:warmup:2',
        ordinal: 2,
        totalInRole: 4,
      });
    });

    it('identifies exercise transitions from differing lift or exercise ids', () => {
      expect(
        isExerciseTransition({ liftId: 'squat' }, { liftId: 'bench-press' })
      ).toBe(true);
      expect(
        isExerciseTransition({ liftId: 'squat' }, { liftId: 'squat' })
      ).toBe(false);
      expect(
        isExerciseTransition(
          { exerciseId: 'squat' },
          { exerciseId: 'bench-press' }
        )
      ).toBe(true);
      expect(isExerciseTransition(null, { liftId: 'squat' })).toBe(false);
      expect(isExerciseTransition({ liftId: 'squat' }, null)).toBe(false);
    });
  });
});
