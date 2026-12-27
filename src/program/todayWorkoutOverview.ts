import { sentenceCaseLiftName } from '../copy/format';
import {
  TODAY_WORKOUT_COPY,
  formatTodayWorkoutProgramName,
} from '../copy/todayWorkoutCopy';
import type { EquipmentConfig } from '../settings/settings';
import { roundPlateWeight, solvePlateLoading } from '../solver/plateSolver';
import {
  getSetTargetWeightKg,
  getWorkingWeightKg,
  type WorkingWeightsKg,
} from './liftWeights';
import {
  generateSessionPlan,
  type BatteryLevel,
  type LiftId,
  type ProgramId,
  type WorkoutId,
} from './programEngine';

const WEIGHT_EPSILON = 1e-9;

export interface TodayWorkoutOverviewInput {
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  liftWeights: WorkingWeightsKg;
  equipmentConfig: EquipmentConfig;
}

export interface TodayWorkoutRow {
  liftId: LiftId;
  liftName: string;
  sets: number;
  reps: number;
  /** Clamped planned working weight shown in the row target line. */
  targetWeightKg: number;
  /** Actual loadable weight after inventory rounding. */
  achievedWeightKg: number;
  /** Quiet exception sub-lines in display order. */
  exceptions: string[];
  roundingNote: string | null;
}

export interface TodayWorkoutOverview {
  programName: string;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  rows: TodayWorkoutRow[];
}

/**
 * Live read-only overview of the currently scheduled workout for the selected
 * battery. Uses the same session-plan builder, lift-weight resolution, bar
 * clamping, and plate solver as starting a session.
 */
export function buildTodayWorkoutOverview(
  input: TodayWorkoutOverviewInput
): TodayWorkoutOverview {
  const { programId, workoutId, battery, liftWeights, equipmentConfig } =
    input;
  const barWeightKg = equipmentConfig.barWeightKg;
  const plan = generateSessionPlan(
    programId,
    workoutId,
    battery,
    {
      barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      maxLoadKg: equipmentConfig.maxLoadKg,
    },
    liftWeights
  );

  const rows = plan.exercises.map((exercise): TodayWorkoutRow => {
    const rawWorkingWeightKg = getWorkingWeightKg(
      exercise.liftId,
      liftWeights,
      { programId, barWeightKg }
    );
    const targetWeightKg = roundPlateWeight(
      getSetTargetWeightKg(
        {
          liftId: exercise.liftId,
          role: 'work',
          ordinal: 1,
        },
        liftWeights,
        barWeightKg,
        {
          availablePlatesKg: equipmentConfig.availablePlatesKg,
          platePairLimits: equipmentConfig.platePairLimits,
          programId,
        }
      )
    );
    const solved = solvePlateLoading({
      targetWeightKg,
      barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      currentPlatesPerSideKg: [],
      mode: 'workset',
    });
    const roundingNote = solved.note;
    const exceptions: string[] = [];

    if (battery === 'half' && exercise.workSets === 1 && exercise.reps === 5) {
      exceptions.push(TODAY_WORKOUT_COPY.halfUnchangedException);
    }
    if (rawWorkingWeightKg <= barWeightKg + WEIGHT_EPSILON) {
      exceptions.push(TODAY_WORKOUT_COPY.emptyBarException);
    }
    if (roundingNote) {
      exceptions.push(roundingNote);
    }

    return {
      liftId: exercise.liftId,
      liftName: sentenceCaseLiftName(exercise.liftId),
      sets: exercise.workSets,
      reps: exercise.reps,
      targetWeightKg,
      achievedWeightKg: solved.achievedWeightKg,
      exceptions,
      roundingNote,
    };
  });

  return {
    programName: formatTodayWorkoutProgramName(plan.programName),
    workoutId,
    battery,
    rows,
  };
}
