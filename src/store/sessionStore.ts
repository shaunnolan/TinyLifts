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
import { REST_DURATION_MS } from '../rest/restTimer';

export type SmokePhase = 'launch' | 'active' | 'rest' | 'banked';

export const runwaySteps = [
  { id: 'water', label: 'Water', accessibilityLabel: 'Water bottle filled' },
  { id: 'shoes', label: 'Shoes', accessibilityLabel: 'Shoes on' },
  { id: 'audio', label: 'Audio', accessibilityLabel: 'Audio connected' },
  { id: 'rack', label: 'Rack', accessibilityLabel: 'Rack cleared' },
] as const;

export type RunwayStepId = (typeof runwaySteps)[number]['id'];

export interface SessionStoreState {
  phase: SmokePhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  targetWeightKg: number;
  sessionsBanked: number;
  completedSets: CompletedSetRecord[];
  completedRunwaySteps: RunwayStepId[];
  runwayExpanded: boolean;
  /** Wall-clock end timestamp for the current rest interval. */
  restEndsAt: number | null;
  /** Whether the 00:30 single cue already fired for this rest interval. */
  restCuePlayed: boolean;
  startEmptyBar: () => void;
  completeCurrentSet: () => void;
  finishRest: () => void;
  markRestCuePlayed: () => void;
  setBattery: (battery: BatteryLevel) => void;
  toggleRunwayStep: (step: RunwayStepId) => void;
  toggleRunwayExpanded: () => void;
  setRunwayExpanded: (expanded: boolean) => void;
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
  completedRunwaySteps: [],
  runwayExpanded: false,
  restEndsAt: null,
  restCuePlayed: false,

  startEmptyBar: () =>
    set({
      phase: 'active',
      completedSets: [],
      restEndsAt: null,
      restCuePlayed: false,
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
          restEndsAt: null,
          restCuePlayed: false,
          sessionsBanked: state.sessionsBanked + 1,
        };
      }

      return {
        completedSets,
        phase: 'rest',
        restEndsAt: Date.now() + REST_DURATION_MS,
        restCuePlayed: false,
      };
    }),

  finishRest: () =>
    set((state) => {
      if (state.phase !== 'rest') {
        return state;
      }
      return {
        phase: 'active',
        restEndsAt: null,
        restCuePlayed: false,
      };
    }),

  markRestCuePlayed: () =>
    set((state) => {
      if (state.phase !== 'rest' || state.restCuePlayed) {
        return state;
      }
      return { restCuePlayed: true };
    }),

  // Battery is chosen once on Launch. Once a session starts, ignore attempts
  // to change it so active lifting stays single-action and low-input.
  setBattery: (battery) =>
    set((state) => (state.phase === 'launch' ? { battery } : state)),

  toggleRunwayStep: (step) =>
    set((state) => ({
      completedRunwaySteps: state.completedRunwaySteps.includes(step)
        ? state.completedRunwaySteps.filter((id) => id !== step)
        : [...state.completedRunwaySteps, step],
    })),

  toggleRunwayExpanded: () =>
    set((state) => ({ runwayExpanded: !state.runwayExpanded })),

  setRunwayExpanded: (expanded) => set({ runwayExpanded: expanded }),

  bankSession: () =>
    set((state) => {
      if (state.phase !== 'active' || state.completedSets.length === 0) {
        return state;
      }
      return {
        phase: 'banked',
        restEndsAt: null,
        restCuePlayed: false,
        sessionsBanked: state.sessionsBanked + 1,
      };
    }),

  resetToLaunch: () =>
    set((state) => ({
      phase: 'launch',
      completedSets: [],
      completedRunwaySteps: [],
      runwayExpanded: false,
      restEndsAt: null,
      restCuePlayed: false,
      workoutId:
        state.phase === 'banked'
          ? nextWorkoutId(state.workoutId)
          : state.workoutId,
    })),
}));
