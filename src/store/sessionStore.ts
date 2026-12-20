import { create } from 'zustand';
import {
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  getCurrentPlannedSet,
  LiftId,
  nextWorkoutId,
  PlannedSet,
  ProgramId,
  SessionPlan,
  WorkoutId,
} from '../program/programEngine';
import {
  getSetTargetWeightKg,
  WorkingWeightsKg,
} from '../program/liftWeights';
import {
  buildStationShiftPlan,
  DEFAULT_STATION_ENVIRONMENT,
  isStationEnvironment,
  StationEnvironment,
} from '../program/stationShift';
import { REST_DURATION_MS } from '../rest/restTimer';
import { solvePlateLoading } from '../solver/plateSolver';
import {
  loadStationEnvironment,
  saveStationEnvironment,
} from '../storage/stationPreferenceStorage';

export type SmokePhase =
  | 'launch'
  | 'active'
  | 'rest'
  | 'stationShift'
  | 'banked';

export const runwaySteps = [
  { id: 'water', label: 'Water', accessibilityLabel: 'Water bottle filled' },
  { id: 'shoes', label: 'Shoes', accessibilityLabel: 'Shoes on' },
  { id: 'audio', label: 'Audio', accessibilityLabel: 'Audio connected' },
  { id: 'rack', label: 'Rack', accessibilityLabel: 'Rack cleared' },
] as const;

export type RunwayStepId = (typeof runwaySteps)[number]['id'];

export interface PendingStationShift {
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromWeightKg: number;
  toWeightKg: number;
  nextReps: number;
}

export interface SessionStoreState {
  phase: SmokePhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  targetWeightKg: number;
  /** Optional per-lift working weight overrides; defaults live in liftWeights. */
  liftWeights: WorkingWeightsKg;
  sessionsBanked: number;
  completedSets: CompletedSetRecord[];
  completedRunwaySteps: RunwayStepId[];
  runwayExpanded: boolean;
  /** Wall-clock end timestamp for the current rest interval. */
  restEndsAt: number | null;
  /** Whether the 00:30 single cue already fired for this rest interval. */
  restCuePlayed: boolean;
  stationEnvironment: StationEnvironment;
  pendingStationShift: PendingStationShift | null;
  /** Physical plates on one side for the current active set. */
  loadedPlatesPerSideKg: number[];
  startEmptyBar: () => void;
  completeCurrentSet: () => void;
  finishRest: () => void;
  markRestCuePlayed: () => void;
  setBattery: (battery: BatteryLevel) => void;
  toggleRunwayStep: (step: RunwayStepId) => void;
  toggleRunwayExpanded: () => void;
  setRunwayExpanded: (expanded: boolean) => void;
  setStationEnvironment: (environment: StationEnvironment) => void;
  continueStationShift: () => void;
  bankSession: () => void;
  resetToLaunch: () => void;
}

export function selectSessionPlan(
  state: Pick<SessionStoreState, 'programId' | 'workoutId' | 'battery'>
): SessionPlan {
  return generateSessionPlan(state.programId, state.workoutId, state.battery);
}

export function selectSetWeightKg(
  state: Pick<SessionStoreState, 'liftWeights'>,
  set: Pick<PlannedSet, 'liftId' | 'role'>
): number {
  return getSetTargetWeightKg(set, state.liftWeights);
}

function platesForWeight(
  weightKg: number,
  currentPlatesPerSideKg: readonly number[] = []
): number[] {
  return solvePlateLoading({
    targetWeightKg: weightKg,
    currentPlatesPerSideKg,
    mode: weightKg <= 20 ? 'warmup' : 'workset',
  }).targetPlatesPerSideKg;
}

export const useSessionStore = create<SessionStoreState>((set) => ({
  phase: 'launch',
  programId: 'stronglifts-5x5',
  workoutId: 'A',
  battery: 'full',
  targetWeightKg: 20,
  liftWeights: {},
  sessionsBanked: 0,
  completedSets: [],
  completedRunwaySteps: [],
  runwayExpanded: false,
  restEndsAt: null,
  restCuePlayed: false,
  stationEnvironment: DEFAULT_STATION_ENVIRONMENT,
  pendingStationShift: null,
  loadedPlatesPerSideKg: [],

  startEmptyBar: () =>
    set({
      phase: 'active',
      completedSets: [],
      restEndsAt: null,
      restCuePlayed: false,
      pendingStationShift: null,
      loadedPlatesPerSideKg: [],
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
          pendingStationShift: null,
          sessionsBanked: state.sessionsBanked + 1,
        };
      }

      const currentWeightKg = selectSetWeightKg(state, currentSet);
      const nextWeightKg = selectSetWeightKg(state, nextSet);

      if (nextSet.liftId !== currentSet.liftId) {
        return {
          completedSets,
          phase: 'stationShift',
          restEndsAt: null,
          restCuePlayed: false,
          loadedPlatesPerSideKg: platesForWeight(
            currentWeightKg,
            state.loadedPlatesPerSideKg
          ),
          pendingStationShift: {
            fromLiftId: currentSet.liftId,
            toLiftId: nextSet.liftId,
            fromWeightKg: currentWeightKg,
            toWeightKg: nextWeightKg,
            nextReps: nextSet.reps,
          },
        };
      }

      return {
        completedSets,
        phase: 'rest',
        restEndsAt: Date.now() + REST_DURATION_MS,
        restCuePlayed: false,
        pendingStationShift: null,
        loadedPlatesPerSideKg: platesForWeight(
          nextWeightKg,
          state.loadedPlatesPerSideKg
        ),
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

  setStationEnvironment: (environment) => {
    if (!isStationEnvironment(environment)) {
      return;
    }
    set({ stationEnvironment: environment });
    void saveStationEnvironment(environment);
  },

  continueStationShift: () =>
    set((state) => {
      if (state.phase !== 'stationShift' || !state.pendingStationShift) {
        return state;
      }
      const shift = state.pendingStationShift;
      const plan = buildStationShiftPlan({
        ...shift,
        environment: state.stationEnvironment,
        fromPlatesPerSideKg: state.loadedPlatesPerSideKg,
      });
      return {
        phase: 'active',
        restEndsAt: null,
        restCuePlayed: false,
        pendingStationShift: null,
        loadedPlatesPerSideKg: [...plan.nextPlatesPerSideKg],
      };
    }),

  bankSession: () =>
    set((state) => {
      if (state.phase !== 'active' || state.completedSets.length === 0) {
        return state;
      }
      return {
        phase: 'banked',
        restEndsAt: null,
        restCuePlayed: false,
        pendingStationShift: null,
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
      pendingStationShift: null,
      loadedPlatesPerSideKg: [],
      workoutId:
        state.phase === 'banked'
          ? nextWorkoutId(state.workoutId)
          : state.workoutId,
    })),
}));

export async function hydrateStationEnvironment(): Promise<StationEnvironment | null> {
  const stored = await loadStationEnvironment();
  if (!stored) {
    return null;
  }
  useSessionStore.setState({ stationEnvironment: stored });
  return stored;
}

void hydrateStationEnvironment();
