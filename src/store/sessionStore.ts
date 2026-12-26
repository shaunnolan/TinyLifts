import { create } from 'zustand';
import { BREATHER_DURATION_MS } from '../breather/breatherTimer';
import { roundVolumeKg } from '../copy/format';
import { RUNWAY_STEPS } from '../copy/launchCopy';
import {
  BankedSessionLog,
  buildNextUp,
  computeBankedKg,
  DEFAULT_EFFORT_LEVEL,
  EffortLevel,
  LifetimeBankLedger,
  MAX_SESSION_HISTORY,
} from '../ledger/ledgerMath';
import {
  BatteryLevel,
  CompletedSetRecord,
  DEFAULT_WORKOUT_ID,
  generateSessionPlan,
  getCurrentPlannedSet,
  isExerciseTransition,
  LiftId,
  nextWorkoutId,
  PlannedSet,
  ProgramId,
  SessionPlan,
  WorkoutId,
} from '../program/programEngine';
import {
  getWorkingWeightKg,
  getSetTargetWeightKg,
  WorkingWeightsKg,
} from '../program/liftWeights';
import {
  DeloadEvent,
  evaluateSessionProgression,
  LiftStallCounts,
  PersistedProgressionState,
  REST_MISSED_REP_HEADLINE,
  sanitizeLiftWeights,
  type LiftLogEntry,
} from '../program/progression';
import {
  DEFAULT_STATION_ENVIRONMENT,
  isStationEnvironment,
  StationEnvironment,
} from '../program/stationShift';
import {
  resolveRestExtension,
  REST_DURATION_MS,
  shouldKeepRestCuePlayed,
} from '../rest/restTimer';
import { solvePlateLoading } from '../solver/plateSolver';
import {
  loadLifetimeLedger,
  saveLifetimeLedger,
} from '../storage/ledgerStorage';
import {
  loadProgressionState,
  saveProgressionState,
} from '../storage/progressionStorage';
import {
  loadReentryDismissal,
  saveReentryDismissal,
} from '../storage/reentryDismissalStorage';
import {
  loadStationEnvironment,
  saveStationEnvironment,
} from '../storage/stationPreferenceStorage';
import {
  deriveEquipmentConfig,
  EquipmentConfig,
  FeedbackSetting,
  mapFeedbackToCueMode,
} from '../settings/settings';
import type { WidgetSnapshotSource } from '../widget/widgetNextAction';
import { usePreferencesStore } from './preferencesStore';
import { useSettingsStore } from './settingsStore';

type EquipmentConfigCarrier = { equipmentConfig?: EquipmentConfig };

export function equipmentConfigsEqual(
  first: EquipmentConfig | undefined,
  second: EquipmentConfig | undefined
): boolean {
  if (first === second) {
    return true;
  }
  if (!first || !second) {
    return false;
  }
  if (
    first.environment !== second.environment ||
    first.barWeightKg !== second.barWeightKg ||
    first.maxLoadKg !== second.maxLoadKg
  ) {
    return false;
  }
  if (first.availablePlatesKg.length !== second.availablePlatesKg.length) {
    return false;
  }
  for (let index = 0; index < first.availablePlatesKg.length; index += 1) {
    if (first.availablePlatesKg[index] !== second.availablePlatesKg[index]) {
      return false;
    }
  }
  const firstLimits = first.platePairLimits;
  const secondLimits = second.platePairLimits;
  if (firstLimits === undefined || secondLimits === undefined) {
    return firstLimits === secondLimits;
  }
  const firstKeys = Object.keys(firstLimits);
  const secondKeys = Object.keys(secondLimits);
  if (firstKeys.length !== secondKeys.length) {
    return false;
  }
  for (const key of firstKeys) {
    const weightKg = Number(key);
    if (firstLimits[weightKg] !== secondLimits[weightKg]) {
      return false;
    }
  }
  return true;
}

function resolveEquipmentConfig(
  state?: EquipmentConfigCarrier
): EquipmentConfig {
  return (
    state?.equipmentConfig ??
    deriveEquipmentConfig(useSettingsStore.getState().equipment)
  );
}

function normalizeReentryDismissalSessionId(
  value: string | null | undefined
): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export type SmokePhase =
  | 'launch'
  | 'active'
  | 'breather'
  | 'rest'
  | 'stationShift'
  | 'batteryChoice'
  | 'banked';

export const runwaySteps = RUNWAY_STEPS;

export type RunwayStepId = (typeof runwaySteps)[number]['id'];

export interface PendingStationShift {
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromWeightKg: number;
  toWeightKg: number;
  nextReps: number;
}

export interface ShortSetFeedback {
  liftId: LiftId;
  liftName: string;
  role: 'work';
  actualReps: number;
  targetReps: number;
  message: string;
}

export interface SessionStoreState {
  phase: SmokePhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  targetWeightKg: number;
  /** Derived equipment profile used for warm-ups, plate math, and labels. */
  equipmentConfig: EquipmentConfig;
  /** Optional per-lift working weight overrides; defaults live in liftWeights. */
  liftWeights: WorkingWeightsKg;
  /** Consecutive full-battery shortfall counts per lift (0-3, hidden from UI). */
  stallCounts: LiftStallCounts;
  /** True after a reduced-battery session opts into continuing the full plan. */
  sessionExtended: boolean;
  sessionsBanked: number;
  lifetimeBankKg: number;
  completedSets: CompletedSetRecord[];
  lastSetFeedback: ShortSetFeedback | null;
  pendingDeloads: DeloadEvent[];
  completedRunwaySteps: RunwayStepId[];
  runwayExpanded: boolean;
  /** Wall-clock end timestamp for the pre-work breather before Work Set 1. */
  breatherEndsAt: number | null;
  /** Wall-clock end timestamp for the current rest interval. */
  restEndsAt: number | null;
  /** Total duration of the current rest interval, including extensions. */
  restDurationMs: number;
  /** Whether the 00:30 single cue already fired for this rest interval. */
  restCuePlayed: boolean;
  stationEnvironment: StationEnvironment;
  pendingStationShift: PendingStationShift | null;
  /** Physical plates on one side for the current active set. */
  loadedPlatesPerSideKg: number[];
  sessionEffort: EffortLevel | null;
  sessionNote: string;
  safeBonusEnabled: boolean;
  feedbackMuted: boolean;
  lastSession: BankedSessionLog | null;
  sessionHistory: BankedSessionLog[];
  /** Session id for which the Shame-Free Re-entry Card was dismissed. */
  dismissedReentryForSessionId: string | null;
  startEmptyBar: () => void;
  completeCurrentSet: (actualReps?: number) => void;
  /**
   * Banks a half/low battery session from the explicit end-of-reduced-session
   * choice phase (advances rotation, logs outcomes, persists).
   */
  finishReducedSession: () => void;
  /**
   * Extends a half/low battery session from the choice phase into the full
   * scheduled workout while keeping the chosen battery mode for outcome rules.
   */
  keepGoing: () => void;
  finishBreather: () => void;
  skipBreather: () => void;
  finishRest: () => void;
  extendRest: () => void;
  skipRest: () => void;
  markRestCuePlayed: () => void;
  setBattery: (battery: BatteryLevel) => void;
  toggleRunwayStep: (step: RunwayStepId) => void;
  toggleRunwayExpanded: () => void;
  setRunwayExpanded: (expanded: boolean) => void;
  setStationEnvironment: (environment: StationEnvironment) => void;
  continueStationShift: () => void;
  bankSession: () => void;
  /**
   * Idempotently commits and persists the session for Screen 5: re-persists an
   * already-banked session, or banks an active session with completed sets
   * once. Never double-counts sessions or advances the rotation twice.
   */
  ensureSessionCommitted: () => void;
  setEffort: (effort: EffortLevel | null) => void;
  setSessionNote: (note: string) => void;
  toggleSafeBonus: () => void;
  toggleFeedbackMuted: () => void;
  setFeedbackMuted: (muted: boolean) => void;
  /**
   * Replaces stored baseline working weights for the specified lifts (valid
   * finite values only) and persists progression. When `options` includes
   * `dismissedReentryForSessionId` (null clears), that session id is also
   * recorded and persisted. Never mutates completed sets, history, or deloads.
   */
  applyWeightAdjustments: (
    weights: WorkingWeightsKg,
    options?: { dismissedReentryForSessionId?: string | null }
  ) => void;
  /** Records (or clears with null) the dismissed re-entry session id. */
  setReentryDismissal: (sessionId: string | null) => void;
  resetToLaunch: () => void;
}

export function selectSessionPlan(
  state: Pick<SessionStoreState, 'programId' | 'workoutId' | 'battery'> &
    EquipmentConfigCarrier & {
      liftWeights?: WorkingWeightsKg;
      sessionExtended?: boolean;
    }
): SessionPlan {
  const equipment = resolveEquipmentConfig(state);
  return generateSessionPlan(
    state.programId,
    state.workoutId,
    selectEffectivePlanBattery(state),
    {
      barWeightKg: equipment.barWeightKg,
      availablePlatesKg: equipment.availablePlatesKg,
      platePairLimits: equipment.platePairLimits,
      maxLoadKg: equipment.maxLoadKg,
    },
    state.liftWeights
  );
}

export function selectEffectivePlanBattery(state: {
  battery: BatteryLevel;
  sessionExtended?: boolean;
}): BatteryLevel {
  return state.sessionExtended ? 'full' : state.battery;
}

export function selectSetWeightKg(
  state: Pick<SessionStoreState, 'liftWeights'> &
    EquipmentConfigCarrier & { programId?: ProgramId },
  set: Pick<PlannedSet, 'liftId' | 'role' | 'ordinal'>
): number {
  const equipment = resolveEquipmentConfig(state);
  return getSetTargetWeightKg(set, state.liftWeights, equipment.barWeightKg, {
    availablePlatesKg: equipment.availablePlatesKg,
    platePairLimits: equipment.platePairLimits,
    programId: state.programId,
  });
}

export function selectSessionStateForWidget(
  state: Pick<
    SessionStoreState,
    | 'phase'
    | 'programId'
    | 'workoutId'
    | 'battery'
    | 'liftWeights'
    | 'completedSets'
    | 'sessionExtended'
  > &
    EquipmentConfigCarrier
): WidgetSnapshotSource {
  const equipmentConfig = resolveEquipmentConfig(state);
  return {
    phase: state.phase,
    programId: state.programId,
    workoutId: state.workoutId,
    battery: state.battery,
    liftWeights: state.liftWeights,
    completedSets: state.completedSets,
    sessionExtended: state.sessionExtended,
    equipmentConfig,
  };
}

function platesForWeight(
  weightKg: number,
  currentPlatesPerSideKg: readonly number[] = [],
  role?: 'warmup' | 'work',
  equipmentConfig?: EquipmentConfig
): number[] {
  const equipment = equipmentConfig ?? resolveEquipmentConfig();
  return solvePlateLoading({
    targetWeightKg: weightKg,
    barWeightKg: equipment.barWeightKg,
    availablePlatesKg: equipment.availablePlatesKg,
    platePairLimits: equipment.platePairLimits,
    currentPlatesPerSideKg,
    mode: role === 'warmup' ? 'warmup' : 'workset',
  }).targetPlatesPerSideKg;
}

type BankableState = Pick<
  SessionStoreState,
  | 'programId'
  | 'workoutId'
  | 'battery'
  | 'targetWeightKg'
  | 'equipmentConfig'
  | 'liftWeights'
  | 'stallCounts'
  | 'sessionExtended'
  | 'sessionsBanked'
  | 'lifetimeBankKg'
  | 'sessionEffort'
  | 'sessionNote'
  | 'safeBonusEnabled'
  | 'sessionHistory'
>;

function enrichCompletedSetsWithOutcomes(
  completedSets: CompletedSetRecord[],
  batteryMode: BatteryLevel,
  liftLogs: LiftLogEntry[]
): CompletedSetRecord[] {
  const outcomeByLift = new Map<LiftId, LiftLogEntry['outcome']>();
  for (const entry of liftLogs) {
    outcomeByLift.set(entry.liftId, entry.outcome);
  }
  return completedSets.map((set) => {
    const enriched: CompletedSetRecord = {
      ...set,
      batteryMode: set.batteryMode ?? batteryMode,
    };
    if (set.role === 'work') {
      const outcome = outcomeByLift.get(set.liftId) ?? set.outcome;
      if (outcome) {
        enriched.outcome = outcome;
      }
    }
    return enriched;
  });
}

function buildBankedPartial(
  state: BankableState,
  completedSets: CompletedSetRecord[]
): Pick<
  SessionStoreState,
  | 'completedSets'
  | 'phase'
  | 'workoutId'
  | 'sessionsBanked'
  | 'lifetimeBankKg'
  | 'lastSession'
  | 'sessionHistory'
  | 'liftWeights'
  | 'stallCounts'
  | 'pendingDeloads'
  | 'sessionExtended'
> {
  const sessionsBanked = state.sessionsBanked + 1;
  const equipmentConfig = resolveEquipmentConfig(state);
  const addedKg = computeBankedKg(completedSets, state.targetWeightKg);
  const plan = selectSessionPlan(state);
  const prescribedWorkSetsByLift: Partial<Record<LiftId, number>> = {};
  for (const exercise of plan.exercises) {
    prescribedWorkSetsByLift[exercise.liftId] = exercise.workSets;
  }
  const evaluation = evaluateSessionProgression({
    completedSets,
    batteryMode: state.battery,
    programId: state.programId,
    liftWeights: state.liftWeights,
    stallCounts: state.stallCounts,
    emptyBarWeightKg: equipmentConfig.barWeightKg,
    inventory: {
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
    },
    prescribedWorkSetsByLift,
  });
  const loggedCompletedSets = enrichCompletedSetsWithOutcomes(
    completedSets,
    state.battery,
    evaluation.liftLogs
  );
  const nextUp = buildNextUp(
    state.programId,
    state.workoutId,
    undefined,
    undefined,
    equipmentConfig.barWeightKg,
    {
      equipmentConfig,
      liftWeights: evaluation.liftWeights,
    }
  );
  const log: BankedSessionLog = {
    id: `session-${sessionsBanked}`,
    programId: state.programId,
    workoutId: state.workoutId,
    battery: state.battery,
    completedSets: loggedCompletedSets,
    liftLogs: evaluation.liftLogs,
    addedKg,
    effort: state.sessionEffort,
    note: state.sessionNote.trim(),
    safeBonus: state.safeBonusEnabled,
    nextUpWorkoutId: nextUp.workoutId,
    nextUpLabel: nextUp.label,
    bankedAt: new Date().toISOString(),
  };
  const sessionHistory = [...state.sessionHistory, log].slice(
    -MAX_SESSION_HISTORY
  );

  return {
    completedSets: loggedCompletedSets,
    phase: 'banked',
    // Rotation advances exactly once here, when the session is banked; the
    // Screen 5 close action must not advance it a second time.
    workoutId: nextWorkoutId(state.workoutId),
    sessionsBanked,
    lifetimeBankKg: roundVolumeKg(state.lifetimeBankKg + addedKg),
    lastSession: log,
    sessionHistory,
    liftWeights: evaluation.liftWeights,
    stallCounts: evaluation.stallCounts,
    pendingDeloads: evaluation.deloads,
    sessionExtended: false,
  };
}

function resolveActualReps(
  actualReps: number | undefined,
  targetReps: number
): number {
  if (actualReps === undefined || !Number.isFinite(actualReps)) {
    return targetReps;
  }
  return Math.max(0, Math.min(targetReps, Math.round(actualReps)));
}

type RestCompletedPatch = Pick<
  SessionStoreState,
  | 'phase'
  | 'restEndsAt'
  | 'restDurationMs'
  | 'restCuePlayed'
  | 'lastSetFeedback'
>;

function getRestCompletedPatch(): RestCompletedPatch {
  return {
    phase: 'active',
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    lastSetFeedback: null,
  };
}

/**
 * Leaving the breather (CTA tap or silent expiry) commits the bar to Work
 * set 1's target stack so the active set opens as an unchanged loaded bar.
 * An exercise transition rest card instead leaves Lift N's completed plates
 * untouched so Lift N+1's first active set shows the same physical diff.
 */
function getBreatherCompletedPatch(
  state: SessionStoreState
): Pick<
  SessionStoreState,
  | 'phase'
  | 'breatherEndsAt'
  | 'restEndsAt'
  | 'restDurationMs'
  | 'restCuePlayed'
  | 'lastSetFeedback'
  | 'loadedPlatesPerSideKg'
> {
  const equipmentConfig = resolveEquipmentConfig(state);
  const plan = selectSessionPlan(state);
  const upcomingSet = getCurrentPlannedSet(
    plan,
    state.completedSets,
    state.liftWeights
  );
  const previousSet = state.completedSets[state.completedSets.length - 1];
  if (isExerciseTransition(previousSet, upcomingSet)) {
    return {
      phase: 'active',
      breatherEndsAt: null,
      restEndsAt: null,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      lastSetFeedback: null,
      loadedPlatesPerSideKg: state.loadedPlatesPerSideKg,
    };
  }
  const targetPlatesPerSideKg = upcomingSet
    ? platesForWeight(
        selectSetWeightKg(state, upcomingSet),
        state.loadedPlatesPerSideKg,
        upcomingSet.role,
        equipmentConfig
      )
    : state.loadedPlatesPerSideKg;
  return {
    phase: 'active',
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    lastSetFeedback: null,
    loadedPlatesPerSideKg: targetPlatesPerSideKg,
  };
}

function isFinalWarmupBeforeWorkSetOne(
  currentSet: PlannedSet,
  nextSet: PlannedSet
): boolean {
  return (
    currentSet.role === 'warmup' &&
    currentSet.liftId === nextSet.liftId &&
    nextSet.role === 'work' &&
    nextSet.ordinal === 1
  );
}

export const useSessionStore = create<SessionStoreState>((set) => ({
  phase: 'launch',
  programId: 'stronglifts-5x5',
  workoutId: DEFAULT_WORKOUT_ID,
  battery: 'full',
  targetWeightKg: 20,
  equipmentConfig: deriveEquipmentConfig(useSettingsStore.getState().equipment),
  liftWeights: {},
  stallCounts: {},
  sessionExtended: false,
  sessionsBanked: 0,
  lifetimeBankKg: 0,
  completedSets: [],
  lastSetFeedback: null,
  pendingDeloads: [],
  completedRunwaySteps: [],
  runwayExpanded: false,
  breatherEndsAt: null,
  restEndsAt: null,
  restDurationMs: REST_DURATION_MS,
  restCuePlayed: false,
  stationEnvironment: DEFAULT_STATION_ENVIRONMENT,
  pendingStationShift: null,
  loadedPlatesPerSideKg: [],
  sessionEffort: DEFAULT_EFFORT_LEVEL,
  sessionNote: '',
  safeBonusEnabled: false,
  feedbackMuted: false,
  lastSession: null,
  sessionHistory: [],
  dismissedReentryForSessionId: null,

  startEmptyBar: () =>
    set({
      phase: 'active',
      completedSets: [],
      lastSetFeedback: null,
      pendingDeloads: [],
      sessionExtended: false,
      breatherEndsAt: null,
      restEndsAt: null,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      pendingStationShift: null,
      loadedPlatesPerSideKg: [],
      sessionEffort: DEFAULT_EFFORT_LEVEL,
      sessionNote: '',
      safeBonusEnabled: false,
    }),

  completeCurrentSet: (actualReps?: number) => {
    let banked = false;

    set((state) => {
      if (state.phase !== 'active') {
        return state;
      }

      const equipmentConfig = resolveEquipmentConfig(state);
      const plan = selectSessionPlan(state);
      const currentSet = getCurrentPlannedSet(
        plan,
        state.completedSets,
        state.liftWeights
      );
      if (!currentSet) {
        return state;
      }

      const targetWeightKg = selectSetWeightKg(state, currentSet);
      const isWorkSet = currentSet.role === 'work';
      const loadingPlan = solvePlateLoading({
        targetWeightKg,
        barWeightKg: equipmentConfig.barWeightKg,
        availablePlatesKg: equipmentConfig.availablePlatesKg,
        platePairLimits: equipmentConfig.platePairLimits,
        currentPlatesPerSideKg: state.loadedPlatesPerSideKg,
        mode: isWorkSet ? 'workset' : 'warmup',
      });
      // Warm-up sets always log their full target reps; the neutral rep grid
      // and missed-rep state only apply to heavy work sets.
      const reps = isWorkSet
        ? resolveActualReps(actualReps, currentSet.reps)
        : currentSet.reps;
      const completedSets: CompletedSetRecord[] = [
        ...state.completedSets,
        {
          liftId: currentSet.liftId,
          role: currentSet.role,
          ordinal: currentSet.ordinal,
          reps,
          targetReps: currentSet.reps,
          targetWeightKg,
          achievedWeightKg: loadingPlan.achievedWeightKg,
          batteryMode: state.battery,
        },
      ];
      const shortWorkFeedback: ShortSetFeedback | null =
        isWorkSet && reps < currentSet.reps
          ? {
              liftId: currentSet.liftId,
              liftName: currentSet.liftName,
              role: 'work',
              actualReps: reps,
              targetReps: currentSet.reps,
              message: REST_MISSED_REP_HEADLINE,
            }
          : null;

      const nextSet = getCurrentPlannedSet(
        plan,
        completedSets,
        state.liftWeights
      );
      if (!nextSet) {
        const completedSetPlates = platesForWeight(
          targetWeightKg,
          state.loadedPlatesPerSideKg,
          currentSet.role,
          equipmentConfig
        );
        if (state.battery !== 'full' && !state.sessionExtended) {
          // Reduced battery sessions never auto-end: give the lifter an
          // explicit finish-vs-keep-going choice instead of banking silently.
          return {
            completedSets,
            lastSetFeedback: null,
            phase: 'batteryChoice',
            breatherEndsAt: null,
            restEndsAt: null,
            restDurationMs: REST_DURATION_MS,
            restCuePlayed: false,
            pendingStationShift: null,
            loadedPlatesPerSideKg: completedSetPlates,
          };
        }
        banked = true;
        return {
          ...buildBankedPartial(state, completedSets),
          lastSetFeedback: null,
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          pendingStationShift: null,
          loadedPlatesPerSideKg: completedSetPlates,
        };
      }

      const currentWeightKg = targetWeightKg;
      const nextWeightKg = selectSetWeightKg(state, nextSet);

      if (isExerciseTransition(currentSet, nextSet)) {
        return {
          completedSets,
          lastSetFeedback: null,
          phase: 'stationShift',
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          loadedPlatesPerSideKg: platesForWeight(
            currentWeightKg,
            state.loadedPlatesPerSideKg,
            currentSet.role,
            equipmentConfig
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

      // The completed set's plates remain on the bar; the next active screen
      // compares the upcoming target against this stack so delta guidance
      // stays visible (including each warm-up ramp step and the breather).
      const completedSetPlates = loadingPlan.targetPlatesPerSideKg;

      if (currentSet.role === 'warmup' && nextSet.role === 'warmup') {
        // Intermediate warm-ups flow straight into the next warm-up set.
        return {
          completedSets,
          lastSetFeedback: null,
          phase: 'active',
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          pendingStationShift: null,
          loadedPlatesPerSideKg: completedSetPlates,
        };
      }

      if (
        isFinalWarmupBeforeWorkSetOne(currentSet, nextSet) &&
        usePreferencesStore.getState().preworkBreatherEnabled
      ) {
        return {
          completedSets,
          lastSetFeedback: null,
          phase: 'breather',
          breatherEndsAt: Date.now() + BREATHER_DURATION_MS,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          pendingStationShift: null,
          loadedPlatesPerSideKg: completedSetPlates,
        };
      }

      return {
        completedSets,
        lastSetFeedback: shortWorkFeedback,
        phase: 'rest',
        breatherEndsAt: null,
        restEndsAt: Date.now() + REST_DURATION_MS,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        pendingStationShift: null,
        loadedPlatesPerSideKg: completedSetPlates,
      };
    });

    if (banked) {
      void persistCurrentLedger();
      void persistProgression();
    }
  },

  finishReducedSession: () => {
    let banked = false;

    set((state) => {
      if (state.phase !== 'batteryChoice' || state.completedSets.length === 0) {
        return state;
      }
      banked = true;
      return {
        ...buildBankedPartial(state, state.completedSets),
        lastSetFeedback: null,
        breatherEndsAt: null,
        restEndsAt: null,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        pendingStationShift: null,
      };
    });

    if (banked) {
      void persistCurrentLedger();
      void persistProgression();
    }
  },

  keepGoing: () =>
    set((state) => {
      if (
        state.phase !== 'batteryChoice' ||
        state.sessionExtended ||
        (state.battery !== 'half' && state.battery !== 'low')
      ) {
        return state;
      }
      // Keep the chosen battery mode (maintenance progression) while
      // extending the planned sets to the full scheduled workout.
      return {
        phase: 'active',
        sessionExtended: true,
        lastSetFeedback: null,
        breatherEndsAt: null,
        restEndsAt: null,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        pendingStationShift: null,
      };
    }),

  finishBreather: () =>
    set((state) =>
      state.phase === 'breather'
        ? getBreatherCompletedPatch(state)
        : state
    ),

  skipBreather: () =>
    set((state) =>
      state.phase === 'breather'
        ? getBreatherCompletedPatch(state)
        : state
    ),

  finishRest: () =>
    set((state) =>
      state.phase === 'rest' ? getRestCompletedPatch() : state
    ),

  extendRest: () =>
    set((state) => {
      if (state.phase !== 'rest' || !state.restEndsAt) {
        return state;
      }
      const extension = resolveRestExtension(state.restEndsAt, Date.now());
      if (extension.addedMs <= 0) {
        return state;
      }
      return {
        restEndsAt: extension.restEndsAt,
        restDurationMs: state.restDurationMs + extension.addedMs,
        restCuePlayed: shouldKeepRestCuePlayed(
          state.restCuePlayed,
          extension.remainingMs
        ),
      };
    }),

  skipRest: () =>
    set((state) =>
      state.phase === 'rest' ? getRestCompletedPatch() : state
    ),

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
      // Exercise transitions always open the normal-duration rest card before
      // Lift N+1's first set. Keep Lift N's completed plates on the bar so the
      // rest and active cards show the same physical diff; the first completed
      // set of Lift N+1 commits its actual warm-up/work plates as usual.
      return {
        phase: 'breather',
        breatherEndsAt: Date.now() + REST_DURATION_MS,
        restEndsAt: null,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        lastSetFeedback: null,
        pendingStationShift: null,
        loadedPlatesPerSideKg: state.loadedPlatesPerSideKg,
      };
    }),

  bankSession: () => {
    let banked = false;

    set((state) => {
      if (state.phase !== 'active' || state.completedSets.length === 0) {
        return state;
      }
      banked = true;
      return {
        ...buildBankedPartial(state, state.completedSets),
        lastSetFeedback: null,
        breatherEndsAt: null,
        restEndsAt: null,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        pendingStationShift: null,
      };
    });

    if (banked) {
      void persistCurrentLedger();
      void persistProgression();
    }
  },

  ensureSessionCommitted: () => {
    let shouldPersist = false;

    set((state) => {
      if (state.phase === 'banked') {
        // Already banked: never re-bank or advance rotation again. Re-persisting
        // protects a finished session if the app is force-closed on Screen 5.
        shouldPersist = state.lastSession !== null;
        return state;
      }
      if (state.phase === 'active' && state.completedSets.length > 0) {
        shouldPersist = true;
        return {
          ...buildBankedPartial(state, state.completedSets),
          lastSetFeedback: null,
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          pendingStationShift: null,
        };
      }
      return state;
    });

    if (shouldPersist) {
      void persistCurrentLedger();
      void persistProgression();
    }
  },

  setEffort: (effort) => {
    set((state) => {
      if (state.phase === 'banked' && state.lastSession) {
        const updated: BankedSessionLog = { ...state.lastSession, effort };
        return {
          sessionEffort: effort,
          lastSession: updated,
          sessionHistory: state.sessionHistory.map((session, index) =>
            index === state.sessionHistory.length - 1 ? updated : session
          ),
        };
      }
      return { sessionEffort: effort };
    });
    if (useSessionStore.getState().phase === 'banked') {
      void persistCurrentLedger();
    }
  },

  setSessionNote: (note) => {
    set((state) => {
      if (state.phase === 'banked' && state.lastSession) {
        const updated: BankedSessionLog = {
          ...state.lastSession,
          note: note.trim(),
        };
        return {
          sessionNote: note,
          lastSession: updated,
          sessionHistory: state.sessionHistory.map((session, index) =>
            index === state.sessionHistory.length - 1 ? updated : session
          ),
        };
      }
      return { sessionNote: note };
    });
    if (useSessionStore.getState().phase === 'banked') {
      void persistCurrentLedger();
    }
  },

  toggleSafeBonus: () => {
    set((state) => {
      if (state.battery !== 'full') {
        return state;
      }
      const nextEnabled = !state.safeBonusEnabled;
      if (state.phase === 'banked' && state.lastSession) {
        const updated: BankedSessionLog = {
          ...state.lastSession,
          safeBonus: nextEnabled,
        };
        return {
          safeBonusEnabled: nextEnabled,
          lastSession: updated,
          sessionHistory: state.sessionHistory.map((session, index) =>
            index === state.sessionHistory.length - 1 ? updated : session
          ),
        };
      }
      return { safeBonusEnabled: nextEnabled };
    });
    if (useSessionStore.getState().phase === 'banked') {
      void persistCurrentLedger();
    }
  },

  toggleFeedbackMuted: () => {
    set((state) => ({ feedbackMuted: !state.feedbackMuted }));
    void persistCurrentLedger();
  },

  setFeedbackMuted: (muted) => {
    set({ feedbackMuted: muted });
    void persistCurrentLedger();
  },

  applyWeightAdjustments: (weights, options) => {
    const sanitizedWeights = sanitizeLiftWeights(weights);
    const hasDismissalOption =
      options !== undefined &&
      Object.prototype.hasOwnProperty.call(
        options,
        'dismissedReentryForSessionId'
      );
    const dismissed = hasDismissalOption
      ? normalizeReentryDismissalSessionId(
          options?.dismissedReentryForSessionId
        )
      : null;

    set((state) => {
      const equipment = resolveEquipmentConfig(state);
      const nextStallCounts: LiftStallCounts = {
        ...(state.stallCounts ?? {}),
      };
      for (const [rawLiftId, nextWeightKg] of Object.entries(
        sanitizedWeights
      )) {
        if (typeof nextWeightKg !== 'number') {
          continue;
        }
        const liftId = rawLiftId as LiftId;
        const barWeightKg = equipment.barWeightKg;
        const previousWeightKg = Math.max(
          getWorkingWeightKg(liftId, state.liftWeights, {
            programId: state.programId,
            barWeightKg,
          }),
          barWeightKg
        );
        const nextTargetWeightKg = Math.max(nextWeightKg, barWeightKg);
        if (Math.abs(previousWeightKg - nextTargetWeightKg) > 1e-9) {
          delete nextStallCounts[liftId];
        }
      }
      return {
        liftWeights: { ...state.liftWeights, ...sanitizedWeights },
        stallCounts: nextStallCounts,
        ...(hasDismissalOption
          ? { dismissedReentryForSessionId: dismissed }
          : {}),
      };
    });
    void persistProgression();
    if (hasDismissalOption) {
      void saveReentryDismissal(dismissed);
    }
  },

  setReentryDismissal: (sessionId) => {
    const dismissed = normalizeReentryDismissalSessionId(sessionId);
    set({ dismissedReentryForSessionId: dismissed });
    void saveReentryDismissal(dismissed);
  },

  resetToLaunch: () => {
    set((state) => ({
      phase: 'launch',
      completedSets: [],
      lastSetFeedback: null,
      pendingDeloads: [],
      sessionExtended: false,
      completedRunwaySteps: [],
      runwayExpanded: false,
      breatherEndsAt: null,
      restEndsAt: null,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      pendingStationShift: null,
      loadedPlatesPerSideKg: [],
      equipmentConfig: resolveEquipmentConfig(state),
      sessionEffort: DEFAULT_EFFORT_LEVEL,
      sessionNote: '',
      safeBonusEnabled: false,
    }));
    void persistCurrentLedger();
    void persistProgression();
  },
}));

export function selectPersistedLedger(
  state: Pick<
    SessionStoreState,
    | 'lifetimeBankKg'
    | 'sessionsBanked'
    | 'lastSession'
    | 'sessionHistory'
    | 'feedbackMuted'
  >
): LifetimeBankLedger {
  return {
    lifetimeBankKg: state.lifetimeBankKg,
    sessionsBanked: state.sessionsBanked,
    lastSession: state.lastSession,
    sessionHistory: state.sessionHistory,
    feedbackMuted: state.feedbackMuted,
  };
}

export function persistCurrentLedger(): Promise<void> {
  return saveLifetimeLedger(selectPersistedLedger(useSessionStore.getState()));
}

export function persistProgression(): Promise<void> {
  const state = useSessionStore.getState();
  return saveProgressionState({
    version: 1,
    liftWeights: state.liftWeights,
    stallCounts: state.stallCounts ?? {},
    pendingDeloads: state.pendingDeloads,
  });
}

export async function hydrateProgressionFromStorage(): Promise<PersistedProgressionState | null> {
  const progression = await loadProgressionState();
  if (!progression) {
    return null;
  }
  useSessionStore.setState({
    liftWeights: progression.liftWeights,
    stallCounts: progression.stallCounts ?? {},
    pendingDeloads: progression.pendingDeloads,
  });
  return progression;
}

/**
 * Loads the persisted Lifetime Bank Ledger and recent session log. Safe to
 * call in tests to simulate an app restart.
 */
export async function hydrateLedgerFromStorage(): Promise<LifetimeBankLedger | null> {
  const ledger = await loadLifetimeLedger();
  if (!ledger) {
    return null;
  }

  useSessionStore.setState((state) => {
    // Never let a stale storage read roll back a session banked in memory.
    if (state.sessionsBanked > ledger.sessionsBanked) {
      return state;
    }
    // Restore the rotation recorded by the last banked session on a cold
    // start. Only do this while still on Launch so an in-progress session
    // (e.g. started before hydration resolves) is never retargeted.
    const canRestoreRotation =
      state.phase === 'launch' && state.completedSets.length === 0;
    return {
      lifetimeBankKg: ledger.lifetimeBankKg,
      sessionsBanked: ledger.sessionsBanked,
      lastSession: ledger.lastSession,
      sessionHistory: ledger.sessionHistory,
      feedbackMuted: ledger.feedbackMuted,
      workoutId:
        canRestoreRotation && ledger.lastSession
          ? ledger.lastSession.nextUpWorkoutId
          : state.workoutId,
    };
  });

  return ledger;
}

let autoHydration: Promise<LifetimeBankLedger | null> | null = null;

export function ensureLedgerHydrated(): Promise<LifetimeBankLedger | null> {
  if (!autoHydration) {
    autoHydration = hydrateLedgerFromStorage();
  }
  return autoHydration;
}

export async function hydrateStationEnvironment(): Promise<StationEnvironment | null> {
  const stored = await loadStationEnvironment();
  if (!stored) {
    return null;
  }
  useSessionStore.setState({ stationEnvironment: stored });
  return stored;
}

/**
 * Loads the persisted re-entry dismissal session id and restores it in memory.
 * Safe to call in tests to simulate an app restart. A missing/corrupt value
 * never overwrites the current state, and a stale read never rolls back a
 * fresher in-memory dismissal for another session.
 */
export async function hydrateReentryDismissalFromStorage(): Promise<string | null> {
  const stored = await loadReentryDismissal();
  if (!stored) {
    return null;
  }
  useSessionStore.setState((state) => {
    if (
      state.dismissedReentryForSessionId !== null &&
      state.dismissedReentryForSessionId !== stored
    ) {
      return state;
    }
    return { dismissedReentryForSessionId: stored };
  });
  return stored;
}

// Kick off one-time hydration at module load; failures are swallowed inside
// the storage layer so launch is never gated on disk reads.
void ensureLedgerHydrated();
void hydrateProgressionFromStorage();
void hydrateStationEnvironment();
void hydrateReentryDismissalFromStorage();

useSettingsStore.subscribe((state) => {
  const nextConfig = deriveEquipmentConfig(state.equipment);
  const currentConfig = useSessionStore.getState().equipmentConfig;
  if (!equipmentConfigsEqual(currentConfig, nextConfig)) {
    useSessionStore.setState({ equipmentConfig: nextConfig });
  }
});

function applyFeedbackRuntime(feedback: FeedbackSetting): void {
  const cueMode = mapFeedbackToCueMode(feedback);
  if (usePreferencesStore.getState().cueMode !== cueMode) {
    usePreferencesStore.getState().setCueMode(cueMode);
  }
  const shouldMute = feedback === 'tactile_only';
  if (useSessionStore.getState().feedbackMuted !== shouldMute) {
    useSessionStore.setState({ feedbackMuted: shouldMute });
  }
}

let lastSyncedFeedback: FeedbackSetting = useSettingsStore.getState().feedback;
applyFeedbackRuntime(lastSyncedFeedback);

useSettingsStore.subscribe((state) => {
  if (state.feedback === lastSyncedFeedback) {
    return;
  }
  lastSyncedFeedback = state.feedback;
  applyFeedbackRuntime(state.feedback);
});
