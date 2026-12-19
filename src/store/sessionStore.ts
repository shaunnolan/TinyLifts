import { create } from 'zustand';
import {
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  getCurrentPlannedSet,
  nextWorkoutId,
  ProgramId,
  SessionPlan,
  WorkoutId,
} from '../program/programEngine';

export type SmokePhase = 'launch' | 'active' | 'banked';

export interface SessionStoreState {
  phase: SmokePhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  targetWeightKg: number;
  sessionsBanked: number;
  completedSets: CompletedSetRecord[];
  startEmptyBar: () => void;
  completeCurrentSet: () => void;
  setBattery: (battery: BatteryLevel) => void;
  bankSession: () => void;
  resetToLaunch: () => void;
}

export function selectSessionPlan(
  state: Pick<SessionStoreState, 'programId' | 'workoutId' | 'battery'>
): SessionPlan {
  return generateSessionPlan(state.programId, state.workoutId, state.battery);
}

export const useSessionStore = create<SessionStoreState>((set) => ({
  phase: 'launch',
  programId: 'stronglifts-5x5',
  workoutId: 'A',
  battery: 'full',
  targetWeightKg: 20,
  sessionsBanked: 0,
  completedSets: [],

  startEmptyBar: () =>
    set({
      phase: 'active',
      completedSets: [],
    }),

  completeCurrentSet: () =>
    set((state) => {
      if (state.phase !== 'active') {
        return state;
      }

      const plan = selectSessionPlan(state);
      const currentSet = getCurrentPlannedSet(plan, state.completedSets);
      if (!currentSet) {
        return state;
      }

      const completedSets: CompletedSetRecord[] = [
        ...state.completedSets,
        {
          liftId: currentSet.liftId,
          role: currentSet.role,
          ordinal: currentSet.ordinal,
          reps: currentSet.reps,
        },
      ];

      const nextSet = getCurrentPlannedSet(plan, completedSets);
      if (!nextSet) {
        return {
          completedSets,
          phase: 'banked',
          sessionsBanked: state.sessionsBanked + 1,
        };
      }

      return { completedSets };
    }),

  // Battery is chosen once on Launch. Once a session starts, ignore attempts
  // to change it so active lifting stays single-action and low-input.
  setBattery: (battery) =>
    set((state) => (state.phase === 'launch' ? { battery } : state)),

  bankSession: () =>
    set((state) => {
      if (state.phase !== 'active' || state.completedSets.length === 0) {
        return state;
      }
      return {
        phase: 'banked',
        sessionsBanked: state.sessionsBanked + 1,
      };
    }),

  resetToLaunch: () =>
    set((state) => ({
      phase: 'launch',
      completedSets: [],
      workoutId:
        state.phase === 'banked'
          ? nextWorkoutId(state.workoutId)
          : state.workoutId,
    })),
}));
