import type { PlateInventoryInput } from '../solver/plateSolver';
import {
  DELOAD_MESSAGE,
  evaluateLiftProgression,
  evaluateSessionProgression,
  type LiftProgressionResult,
} from '../program/progression';
import {
  getStrongLiftsBatteryScheme,
  getStrongLiftsStartingWeightKg,
} from '../program/strongLiftsBaseline';
import type { CompletedSetRecord } from '../program/programEngine';

const BAR_20_WITH_1_25: PlateInventoryInput = {
  availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
};
const BAR_20_NO_1_25: PlateInventoryInput = {
  availablePlatesKg: [25, 20, 15, 10, 5, 2.5],
};
const CUSTOM_7_BAR: PlateInventoryInput = {
  availablePlatesKg: [5, 2.5, 1.25],
};

function applyResult(
  state: { currentWeightKg: number; stallCount: number },
  result: LiftProgressionResult
) {
  return {
    currentWeightKg: result.nextWeightKg,
    stallCount: result.stallCount,
  };
}

describe('Battery-mode progression and stall matrix', () => {
  it('implements all seven matrix rows for a standard lift', () => {
    const base = {
      liftId: 'squat' as const,
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      programId: 'stronglifts-5x5' as const,
    };

    // full + complete: +2.5 kg and reset stall count.
    const fullComplete = evaluateLiftProgression({
      ...base,
      batteryMode: 'full',
      sessionResult: 'complete',
      currentWeightKg: 100,
      stallCount: 2,
    });
    expect(fullComplete).toMatchObject({
      outcome: 'complete',
      previousWeightKg: 100,
      nextWeightKg: 102.5,
      stallCount: 0,
      deload: null,
    });

    // full + shortfall 1st/2nd: hold weight and increment the stall counter.
    const fullShort1 = evaluateLiftProgression({
      ...base,
      batteryMode: 'full',
      sessionResult: 'shortfall',
      currentWeightKg: 100,
      stallCount: 0,
    });
    expect(fullShort1).toMatchObject({
      outcome: 'shortfall',
      nextWeightKg: 100,
      stallCount: 1,
      deload: null,
    });
    const fullShort2 = evaluateLiftProgression({
      ...base,
      batteryMode: 'full',
      sessionResult: 'shortfall',
      currentWeightKg: 100,
      stallCount: 1,
    });
    expect(fullShort2).toMatchObject({
      outcome: 'shortfall',
      nextWeightKg: 100,
      stallCount: 2,
      deload: null,
    });

    // full + 3rd shortfall: -10% rounded down to loadable and reset to 0.
    const fullDeload = evaluateLiftProgression({
      ...base,
      batteryMode: 'full',
      sessionResult: 'shortfall',
      currentWeightKg: 100,
      stallCount: 2,
    });
    expect(fullDeload).toMatchObject({
      outcome: 'deload_triggered',
      nextWeightKg: 90,
      stallCount: 0,
    });
    expect(fullDeload.deload).toEqual({
      liftId: 'squat',
      liftName: 'Squat',
      previousWeightKg: 100,
      newWeightKg: 90,
      message: DELOAD_MESSAGE,
    });

    // half/low complete and shortfall: hold weight and pause stall count.
    for (const batteryMode of ['half', 'low'] as const) {
      for (const sessionResult of ['complete', 'shortfall'] as const) {
        const result = evaluateLiftProgression({
          ...base,
          batteryMode,
          sessionResult,
          currentWeightKg: 100,
          stallCount: 2,
        });
        expect(result).toMatchObject({
          batteryMode,
          outcome: sessionResult,
          nextWeightKg: 100,
          previousStallCount: 2,
          stallCount: 2,
          deload: null,
        });
      }
    }
  });

  it('pauses the streak across interleaved half/low sessions and deloads on the 3rd full shortfall', () => {
    let state = { currentWeightKg: 100, stallCount: 0 };
    const run = (
      batteryMode: 'full' | 'half' | 'low',
      sessionResult: 'complete' | 'shortfall'
    ) => {
      const result = evaluateLiftProgression({
        liftId: 'squat',
        batteryMode,
        sessionResult,
        currentWeightKg: state.currentWeightKg,
        stallCount: state.stallCount,
        emptyBarWeightKg: 20,
        inventory: BAR_20_WITH_1_25,
      });
      state = applyResult(state, result);
      return result;
    };

    expect(run('full', 'shortfall')).toMatchObject({
      outcome: 'shortfall',
      nextWeightKg: 100,
      stallCount: 1,
    });
    expect(run('half', 'complete')).toMatchObject({
      outcome: 'complete',
      nextWeightKg: 100,
      stallCount: 1,
    });
    expect(run('low', 'shortfall')).toMatchObject({
      outcome: 'shortfall',
      nextWeightKg: 100,
      stallCount: 1,
    });
    expect(run('full', 'shortfall')).toMatchObject({
      outcome: 'shortfall',
      nextWeightKg: 100,
      stallCount: 2,
    });
    expect(run('half', 'shortfall')).toMatchObject({
      outcome: 'shortfall',
      nextWeightKg: 100,
      stallCount: 2,
    });
    expect(run('low', 'complete')).toMatchObject({
      outcome: 'complete',
      nextWeightKg: 100,
      stallCount: 2,
    });
    expect(run('full', 'shortfall')).toMatchObject({
      outcome: 'deload_triggered',
      nextWeightKg: 90,
      stallCount: 0,
    });
    expect(state).toEqual({ currentWeightKg: 90, stallCount: 0 });
  });

  it('resets existing 1 or 2 stall counts on a full complete and advances weight', () => {
    for (const stallCount of [1, 2]) {
      const result = evaluateLiftProgression({
        liftId: 'squat',
        batteryMode: 'full',
        sessionResult: 'complete',
        currentWeightKg: 70,
        stallCount,
        emptyBarWeightKg: 20,
        inventory: BAR_20_WITH_1_25,
      });
      expect(result).toMatchObject({
        outcome: 'complete',
        nextWeightKg: 72.5,
        previousStallCount: stallCount,
        stallCount: 0,
      });
    }
  });

  it('uses the classic Deadlift threshold increment and holds on half/low', () => {
    const complete = (currentWeightKg: number) =>
      evaluateLiftProgression({
        liftId: 'deadlift',
        batteryMode: 'full',
        sessionResult: 'complete',
        currentWeightKg,
        stallCount: 0,
        emptyBarWeightKg: 20,
        inventory: BAR_20_WITH_1_25,
      });
    expect(complete(95)).toMatchObject({ nextWeightKg: 100, outcome: 'complete' });
    expect(complete(100)).toMatchObject({
      nextWeightKg: 102.5,
      outcome: 'complete',
    });
    expect(complete(102.5)).toMatchObject({
      nextWeightKg: 105,
      outcome: 'complete',
    });
    // Stateless threshold check: 97.5 is below 100, so it jumps +5 to 102.5.
    expect(complete(97.5)).toMatchObject({
      nextWeightKg: 102.5,
      outcome: 'complete',
    });

    for (const batteryMode of ['half', 'low'] as const) {
      for (const sessionResult of ['complete', 'shortfall'] as const) {
        expect(
          evaluateLiftProgression({
            liftId: 'deadlift',
            batteryMode,
            sessionResult,
            currentWeightKg: 140,
            stallCount: 1,
            emptyBarWeightKg: 20,
            inventory: BAR_20_WITH_1_25,
          })
        ).toMatchObject({
          outcome: sessionResult,
          nextWeightKg: 140,
          stallCount: 1,
          deload: null,
        });
      }
    }
  });

  it('deloads Deadlift 110 to 97.5 with 1.25 kg plates and to 95 without them', () => {
    const deload = (inventory: PlateInventoryInput) =>
      evaluateLiftProgression({
        liftId: 'deadlift',
        batteryMode: 'full',
        sessionResult: 'shortfall',
        currentWeightKg: 110,
        stallCount: 2,
        emptyBarWeightKg: 20,
        inventory,
      });
    expect(deload(BAR_20_WITH_1_25)).toMatchObject({
      outcome: 'deload_triggered',
      nextWeightKg: 97.5,
      stallCount: 0,
    });
    expect(deload(BAR_20_NO_1_25)).toMatchObject({
      outcome: 'deload_triggered',
      nextWeightKg: 95,
      stallCount: 0,
    });
  });

  it('logs deload_triggered and resets stallCount to 0 even when already at the floor', () => {
    const atFloor = evaluateLiftProgression({
      liftId: 'squat',
      batteryMode: 'full',
      sessionResult: 'shortfall',
      currentWeightKg: 20,
      stallCount: 2,
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
    });
    expect(atFloor).toMatchObject({
      outcome: 'deload_triggered',
      nextWeightKg: 20,
      stallCount: 0,
    });
    expect(atFloor.deload).toMatchObject({
      previousWeightKg: 20,
      newWeightKg: 20,
    });

    const roundedToFloor = evaluateLiftProgression({
      liftId: 'squat',
      batteryMode: 'full',
      sessionResult: 'shortfall',
      currentWeightKg: 22.5,
      stallCount: 2,
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
    });
    expect(roundedToFloor).toMatchObject({
      outcome: 'deload_triggered',
      nextWeightKg: 20,
      stallCount: 0,
    });

    const customBar = evaluateLiftProgression({
      liftId: 'squat',
      batteryMode: 'full',
      sessionResult: 'shortfall',
      currentWeightKg: 17,
      stallCount: 2,
      emptyBarWeightKg: 7,
      inventory: CUSTOM_7_BAR,
    });
    expect(customBar).toMatchObject({
      outcome: 'deload_triggered',
      nextWeightKg: 14.5,
      stallCount: 0,
    });
  });

  it('exposes the StrongLifts battery config rules and bar-relative seeds', () => {
    expect(getStrongLiftsBatteryScheme('squat', 'full')).toMatchObject({
      sets: 5,
      reps: 5,
      incrementKg: 2.5,
    });
    expect(getStrongLiftsBatteryScheme('squat', 'half')).toMatchObject({
      sets: 3,
      reps: 5,
      incrementKg: 0,
    });
    expect(getStrongLiftsBatteryScheme('squat', 'low')).toMatchObject({
      sets: 1,
      reps: 5,
      incrementKg: 0,
    });
    expect(getStrongLiftsBatteryScheme('deadlift', 'full')).toMatchObject({
      sets: 1,
      reps: 5,
      incrementKg: 5,
      thresholdIncrement: { atOrAboveKg: 100, incrementKg: 2.5 },
    });
    expect(getStrongLiftsBatteryScheme('deadlift', 'half')).toMatchObject({
      sets: 1,
      reps: 5,
      incrementKg: 0,
    });
    expect(getStrongLiftsBatteryScheme('deadlift', 'low')).toMatchObject({
      sets: 1,
      reps: 5,
      incrementKg: 0,
    });
    expect(getStrongLiftsStartingWeightKg('squat', 20)).toBe(20);
    expect(getStrongLiftsStartingWeightKg('bench-press', 20)).toBe(20);
    expect(getStrongLiftsStartingWeightKg('overhead-press', 20)).toBe(20);
    expect(getStrongLiftsStartingWeightKg('barbell-row', 20)).toBe(30);
    expect(getStrongLiftsStartingWeightKg('deadlift', 20)).toBe(40);
    expect(getStrongLiftsStartingWeightKg('barbell-row', 7)).toBe(17);
    expect(getStrongLiftsStartingWeightKg('deadlift', 7)).toBe(27);
  });
});

describe('Per-lift session progression logging', () => {
  function workSets(
    liftId: CompletedSetRecord['liftId'],
    weightKg: number,
    repsList: readonly number[],
    targetWeightKg = weightKg
  ): CompletedSetRecord[] {
    return repsList.map((reps, index) => ({
      liftId,
      role: 'work',
      ordinal: index + 1,
      reps,
      targetReps: 5,
      targetWeightKg,
    }));
  }

  it('logs batteryMode, targetWeight, prescribedSets, completedReps, and outcome', () => {
    const evaluation = evaluateSessionProgression({
      completedSets: workSets('squat', 100, [5, 5, 5, 5, 5]),
      batteryMode: 'full',
      programId: 'stronglifts-5x5',
      liftWeights: { squat: 100 },
      stallCounts: { squat: 2 },
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { squat: 5 },
    });
    expect(evaluation.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'full',
        targetWeight: 100,
        prescribedSets: 5,
        completedReps: [5, 5, 5, 5, 5],
        outcome: 'complete',
      },
    ]);
    expect(evaluation.liftWeights).toEqual({ squat: 102.5 });
    expect(evaluation.stallCounts).toEqual({});
    expect(evaluation.deloads).toEqual([]);

    const deadliftEvaluation = evaluateSessionProgression({
      completedSets: workSets('deadlift', 95, [5]),
      batteryMode: 'full',
      liftWeights: { deadlift: 95 },
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { deadlift: 1 },
    });
    expect(deadliftEvaluation.liftLogs).toEqual([
      {
        liftId: 'deadlift',
        batteryMode: 'full',
        targetWeight: 95,
        prescribedSets: 1,
        completedReps: [5],
        outcome: 'complete',
      },
    ]);
    expect(deadliftEvaluation.liftWeights).toEqual({ deadlift: 100 });
  });

  it('logs shortfall and deload outcomes with stall and weight updates', () => {
    const short = evaluateSessionProgression({
      completedSets: workSets('squat', 100, [5, 5, 4, 5, 5]),
      batteryMode: 'full',
      liftWeights: {},
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { squat: 5 },
    });
    expect(short.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'full',
        targetWeight: 100,
        prescribedSets: 5,
        completedReps: [5, 5, 4, 5, 5],
        outcome: 'shortfall',
      },
    ]);
    expect(short.liftWeights).toEqual({});
    expect(short.stallCounts).toEqual({ squat: 1 });
    expect(short.deloads).toEqual([]);

    const deloaded = evaluateSessionProgression({
      completedSets: workSets('squat', 100, [4, 4, 4, 4, 4]),
      batteryMode: 'full',
      liftWeights: { squat: 100 },
      stallCounts: { squat: 2 },
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { squat: 5 },
    });
    expect(deloaded.liftLogs[0]).toMatchObject({
      outcome: 'deload_triggered',
      targetWeight: 100,
      prescribedSets: 5,
      completedReps: [4, 4, 4, 4, 4],
    });
    expect(deloaded.liftWeights).toEqual({ squat: 90 });
    expect(deloaded.stallCounts).toEqual({});
    expect(deloaded.deloads).toEqual([
      {
        liftId: 'squat',
        liftName: 'Squat',
        previousWeightKg: 100,
        newWeightKg: 90,
        message: DELOAD_MESSAGE,
      },
    ]);
  });

  it('treats missing prescribed sets as incomplete shortfall and half/low as maintenance', () => {
    const partial = evaluateSessionProgression({
      completedSets: workSets('squat', 100, [5]),
      batteryMode: 'full',
      liftWeights: { squat: 100 },
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { squat: 5 },
    });
    expect(partial.liftLogs[0]).toMatchObject({
      prescribedSets: 5,
      completedReps: [5],
      outcome: 'shortfall',
    });
    expect(partial.liftWeights).toEqual({ squat: 100 });
    expect(partial.stallCounts).toEqual({ squat: 1 });

    const half = evaluateSessionProgression({
      completedSets: workSets('squat', 100, [5, 5, 5]),
      batteryMode: 'half',
      liftWeights: { squat: 100 },
      stallCounts: { squat: 2 },
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { squat: 3 },
    });
    expect(half.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'half',
        targetWeight: 100,
        prescribedSets: 3,
        completedReps: [5, 5, 5],
        outcome: 'complete',
      },
    ]);
    expect(half.liftWeights).toEqual({ squat: 100 });
    expect(half.stallCounts).toEqual({ squat: 2 });
    expect(half.deloads).toEqual([]);

    const lowShort = evaluateSessionProgression({
      completedSets: workSets('squat', 100, [3]),
      batteryMode: 'low',
      liftWeights: { squat: 100 },
      stallCounts: { squat: 2 },
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { squat: 1 },
    });
    expect(lowShort.liftLogs[0]).toMatchObject({
      batteryMode: 'low',
      prescribedSets: 1,
      completedReps: [3],
      outcome: 'shortfall',
    });
    expect(lowShort.liftWeights).toEqual({ squat: 100 });
    expect(lowShort.stallCounts).toEqual({ squat: 2 });
    expect(lowShort.deloads).toEqual([]);
  });

  it('uses the adjusted stored baseline when a lift was adjusted mid-session', () => {
    const mixedWeightSets: CompletedSetRecord[] = [1, 2, 3, 4, 5].map(
      (ordinal) => ({
        liftId: 'squat',
        role: 'work',
        ordinal,
        reps: 5,
        targetReps: 5,
        targetWeightKg: ordinal === 1 ? 70 : 62.5,
      })
    );
    const evaluation = evaluateSessionProgression({
      completedSets: mixedWeightSets,
      batteryMode: 'full',
      liftWeights: { squat: 62.5 },
      emptyBarWeightKg: 20,
      inventory: BAR_20_WITH_1_25,
      prescribedWorkSetsByLift: { squat: 5 },
    });
    expect(evaluation.liftLogs).toEqual([
      {
        liftId: 'squat',
        batteryMode: 'full',
        targetWeight: 62.5,
        prescribedSets: 5,
        completedReps: [5, 5, 5, 5, 5],
        outcome: 'complete',
      },
    ]);
    expect(evaluation.liftWeights).toEqual({ squat: 65 });
  });
});
