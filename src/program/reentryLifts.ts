import type { EquipmentConfig } from '../settings/settings';
import { getWorkingWeightKg, type WorkingWeightsKg } from './liftWeights';
import { getReentryWeightKg } from './reentry';
import {
  PROGRAMS,
  type LiftId,
  type ProgramId,
  type WorkoutId,
} from './programEngine';

export interface ReentryWorkoutGroup {
  workoutId: WorkoutId;
  liftIds: LiftId[];
}

export interface ReentryLiftSuggestion {
  liftId: LiftId;
  currentWeightKg: number;
  suggestedWeightKg: number;
}

export interface ReentryLiftSuggestionInput {
  liftWeights: WorkingWeightsKg;
  equipmentConfig: EquipmentConfig;
  dropPct: number;
  programId?: ProgramId;
}

/**
 * The active program's actual Workout A then Workout B lift lists, deduped so
 * a lift shared by both workouts (e.g. Squat) appears once under Workout A.
 */
export function getReentryWorkoutLiftGroups(
  programId: ProgramId
): ReentryWorkoutGroup[] {
  const program = PROGRAMS[programId];
  const seen = new Set<LiftId>();
  const groups: ReentryWorkoutGroup[] = [];
  for (const workoutId of ['A', 'B'] as const) {
    const liftIds: LiftId[] = [];
    for (const exercise of program.workouts[workoutId]) {
      if (seen.has(exercise.liftId)) {
        continue;
      }
      seen.add(exercise.liftId);
      liftIds.push(exercise.liftId);
    }
    if (liftIds.length > 0) {
      groups.push({ workoutId, liftIds });
    }
  }
  return groups;
}

export function getReentryLiftIds(programId: ProgramId): LiftId[] {
  return getReentryWorkoutLiftGroups(programId).flatMap(
    (group) => group.liftIds
  );
}

export function getReentryLiftSuggestion(
  liftId: LiftId,
  input: ReentryLiftSuggestionInput
): ReentryLiftSuggestion {
  const currentWeightKg = Math.max(
    getWorkingWeightKg(liftId, input.liftWeights, {
      programId: input.programId,
      barWeightKg: input.equipmentConfig.barWeightKg,
    }),
    input.equipmentConfig.barWeightKg
  );
  const suggestedWeightKg = getReentryWeightKg(
    currentWeightKg,
    input.equipmentConfig.barWeightKg,
    input.dropPct,
    input.equipmentConfig
  );
  return { liftId, currentWeightKg, suggestedWeightKg };
}

export function getReentryProgramSuggestions(
  programId: ProgramId,
  input: ReentryLiftSuggestionInput
): ReentryLiftSuggestion[] {
  return getReentryLiftIds(programId).map((liftId) =>
    getReentryLiftSuggestion(liftId, { ...input, programId })
  );
}
