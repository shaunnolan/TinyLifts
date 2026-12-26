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
  normalizeAffirmationIndex,
  previousAffirmationIndex,
  selectSessionAffirmationIndex,
} from '../ledger/dopamineSnacks';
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
  SetRole,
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
import { getRestCueTargetAt } from '../rest/restCueSchedule';
import { roundPlateWeight, solvePlateLoading } from '../solver/plateSolver';
import {
  cancelRestCueNotification,
} from '../notifications/restCueNotification';
import {
  buildActiveSessionSnapshot,
  completedSetsMatch,
  isActiveSessionFresh,
  isActiveSessionPhase,
  LastSetUndoRecord,
  PendingStationShift,
  PersistedActiveSession,
  resolveActiveSessionResume,
  resolveBreatherExitPatch,
  resolveRestExitPatch,
  selectUndoableSet,
  ShortSetFeedback,
  SmokePhase,
  solvePlatesForWeight,
} from '../session/activeSession';
import {
  clearActiveSession,
  loadActiveSession,
  saveActiveSession,
} from '../storage/activeSessionStorage';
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
import { syncWidgetSnapshotForSource } from '../widget/widgetSyncCore';
import { usePreferencesStore } from './preferencesStore';
import { useSettingsStore } from './settingsStore';

export type {
  ActiveSessionPhase,
  LastSetUndoRecord,
  PendingStationShift,
  PersistedActiveSession,
  ShortSetFeedback,
  SmokePhase,
} from '../session/activeSession';
export type { UndoableSetContext } from '../session/activeSession';
export {
  getUndoContextForPhase,
  isActiveSessionFresh,
  isActiveSessionStale,
  resolveSessionBackDecision,
  selectUndoableSet,
} from '../session/activeSession';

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

export const runwaySteps = RUNWAY_STEPS;

export type RunwayStepId = (typeof runwaySteps)[number]['id'];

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
  /** Wall-clock target of the pending local T-minus 30s cue, if scheduled. */
  restCueScheduledFor: number | null;
  stationEnvironment: StationEnvironment;
  pendingStationShift: PendingStationShift | null;
  /** Physical plates on one side for the current active set. */
  loadedPlatesPerSideKg: number[];
  /** Undo record for the most recently logged set in an undoable phase. */
  lastSetUndo: LastSetUndoRecord | null;
  /**
   * Saved unfinished session exposed on Launch after a stale (>= 24h) cold
   * launch or after Save & leave. Null while a session is active in memory.
   */
  savedActiveSession: PersistedActiveSession | null;
  sessionEffort: EffortLevel | null;
  sessionNote: string;
  /**
   * Retired v1 Governor / Safe Bonus state. Kept optional only so legacy
   * fixtures that still seed this key remain type-compatible; it is not
   * initialized, read, persisted, or rendered anywhere.
   */
  safeBonusEnabled?: boolean;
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
  markRestCueScheduled: (targetAt: number) => void;
  clearRestCueScheduled: () => void;
  /** Atomically undoes the latest completed set in the current undoable phase. */
  undoLastSet: () => void;
  /** Persists the in-progress session and returns to Launch without banking. */
  saveAndLeaveSession: () => void;
  /** Clears active session state/cues/card without recording or advancing. */
  discardActiveSession: () => void;
  /** Resumes the saved unfinished session from Launch with silent catch-up. */
  resumeSavedSession: () => boolean;
  /** Flushes Screen 5 effort/note and closes to Launch idempotently. */
  completeSessionAndReturnToLaunch: () => void;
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
   * Optional `affirmationIndex` lets the Screen 5 open path use its preselected
   * quote (or backfill a legacy banked record missing one) without swapping.
   */
  ensureSessionCommitted: (options?: { affirmationIndex?: number }) => void;
  setEffort: (effort: EffortLevel | null) => void;
  setSessionNote: (note: string) => void;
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
  return solvePlatesForWeight(
    weightKg,
    currentPlatesPerSideKg,
    role ?? 'work',
    equipment
  );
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
  | 'sessionHistory'
  | 'lastSession'
>;

function resolvePreviousBankedAffirmationIndex(
  state: Pick<SessionStoreState, 'sessionHistory' | 'lastSession'>
): number | null {
  if (state.sessionHistory.length > 0) {
    return previousAffirmationIndex(state.sessionHistory);
  }
  return normalizeAffirmationIndex(state.lastSession?.affirmationIndex);
}

function replaceLastSessionInHistory(
  history: BankedSessionLog[],
  previousSession: BankedSessionLog,
  updatedSession: BankedSessionLog
): BankedSessionLog[] {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index].id === previousSession.id) {
      return [
        ...history.slice(0, index),
        updatedSession,
        ...history.slice(index + 1),
      ];
    }
  }
  return history;
}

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
  completedSets: CompletedSetRecord[],
  preferredAffirmationIndex?: number | null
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
  const affirmationIndex = selectSessionAffirmationIndex({
    previousIndex: resolvePreviousBankedAffirmationIndex(state),
    preferredIndex: preferredAffirmationIndex,
  });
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
    affirmationIndex,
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
  restCueScheduledFor: null,
  stationEnvironment: DEFAULT_STATION_ENVIRONMENT,
  pendingStationShift: null,
  loadedPlatesPerSideKg: [],
  lastSetUndo: null,
  savedActiveSession: null,
  sessionEffort: DEFAULT_EFFORT_LEVEL,
  sessionNote: '',
  feedbackMuted: false,
  lastSession: null,
  sessionHistory: [],
  dismissedReentryForSessionId: null,

  startEmptyBar: () => {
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
      restCueScheduledFor: null,
      pendingStationShift: null,
      loadedPlatesPerSideKg: [],
      lastSetUndo: null,
      savedActiveSession: null,
      sessionEffort: DEFAULT_EFFORT_LEVEL,
      sessionNote: '',
    });
    void cancelRestCueNotification();
    persistActiveSessionSnapshot(Date.now());
  },

  completeCurrentSet: (actualReps?: number) => {
    let banked = false;
    let changed = false;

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
      const completedSet: CompletedSetRecord = {
        liftId: currentSet.liftId,
        role: currentSet.role,
        ordinal: currentSet.ordinal,
        reps,
        targetReps: currentSet.reps,
        targetWeightKg,
        achievedWeightKg: loadingPlan.achievedWeightKg,
        batteryMode: state.battery,
      };
      const completedSets: CompletedSetRecord[] = [
        ...state.completedSets,
        completedSet,
      ];
      const previousLoadedPlatesPerSideKg = [
        ...state.loadedPlatesPerSideKg,
      ];
      const createUndoRecord = (
        context: 'rest' | 'breather' | 'stationShift'
      ): LastSetUndoRecord => ({
        context,
        set: { ...completedSet },
        previousLoadedPlatesPerSideKg: [...previousLoadedPlatesPerSideKg],
        // Progression is evaluated at bank time on current main; no live
        // stall/outcome delta has been applied yet.
        liveProgressionDelta: null,
      });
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
          changed = true;
          return {
            completedSets,
            lastSetFeedback: null,
            phase: 'batteryChoice',
            breatherEndsAt: null,
            restEndsAt: null,
            restDurationMs: REST_DURATION_MS,
            restCuePlayed: false,
            restCueScheduledFor: null,
            pendingStationShift: null,
            loadedPlatesPerSideKg: completedSetPlates,
            lastSetUndo: null,
            savedActiveSession: null,
          };
        }
        banked = true;
        changed = true;
        return {
          ...buildBankedPartial(state, completedSets),
          lastSetFeedback: null,
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          restCueScheduledFor: null,
          pendingStationShift: null,
          loadedPlatesPerSideKg: completedSetPlates,
          lastSetUndo: null,
          savedActiveSession: null,
        };
      }

      const currentWeightKg = targetWeightKg;
      const nextWeightKg = selectSetWeightKg(state, nextSet);

      if (isExerciseTransition(currentSet, nextSet)) {
        changed = true;
        return {
          completedSets,
          lastSetFeedback: null,
          phase: 'stationShift',
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          restCueScheduledFor: null,
          loadedPlatesPerSideKg: platesForWeight(
            currentWeightKg,
            state.loadedPlatesPerSideKg,
            currentSet.role,
            equipmentConfig
          ),
          lastSetUndo: createUndoRecord('stationShift'),
          pendingStationShift: {
            fromLiftId: currentSet.liftId,
            toLiftId: nextSet.liftId,
            fromWeightKg: currentWeightKg,
            toWeightKg: nextWeightKg,
            nextReps: nextSet.reps,
            nextSetRole: nextSet.role,
            nextSetOrdinal: nextSet.ordinal,
            nextSetTotalInRole: nextSet.totalInRole,
          },
        };
      }

      // The completed set's plates remain on the bar; the next active screen
      // compares the upcoming target against this stack so delta guidance
      // stays visible (including each warm-up ramp step and the breather).
      const completedSetPlates = loadingPlan.targetPlatesPerSideKg;

      if (currentSet.role === 'warmup' && nextSet.role === 'warmup') {
        // Intermediate warm-ups flow straight into the next warm-up set.
        changed = true;
        return {
          completedSets,
          lastSetFeedback: null,
          phase: 'active',
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          restCueScheduledFor: null,
          pendingStationShift: null,
          loadedPlatesPerSideKg: completedSetPlates,
          lastSetUndo: null,
        };
      }

      // S3A: the 60-second Pre-work Set Breather is always enabled for v1
      // whenever a lift generated at least one warm-up set. Legacy saved
      // breather preference values are ignored so a hidden/missing flag can
      // never skip the intra-lift breather before Work set 1.
      if (isFinalWarmupBeforeWorkSetOne(currentSet, nextSet)) {
        changed = true;
        return {
          completedSets,
          lastSetFeedback: null,
          phase: 'breather',
          breatherEndsAt: Date.now() + BREATHER_DURATION_MS,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          restCueScheduledFor: null,
          pendingStationShift: null,
          loadedPlatesPerSideKg: completedSetPlates,
          lastSetUndo: createUndoRecord('breather'),
        };
      }

      changed = true;
      return {
        completedSets,
        lastSetFeedback: shortWorkFeedback,
        phase: 'rest',
        breatherEndsAt: null,
        restEndsAt: Date.now() + REST_DURATION_MS,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        restCueScheduledFor: null,
        pendingStationShift: null,
        loadedPlatesPerSideKg: completedSetPlates,
        // Screen 3 Undo applies only to a work set; the final warm-up rest
        // fallback (breather preference off) does not expose Undo.
        lastSetUndo: isWorkSet ? createUndoRecord('rest') : null,
      };
    });

    if (changed) {
      void cancelRestCueNotification();
      if (banked) {
        void clearActiveSession();
        void persistCurrentLedger();
        void persistProgression();
      } else {
        persistActiveSessionSnapshot();
      }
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
        restCueScheduledFor: null,
        pendingStationShift: null,
        lastSetUndo: null,
        savedActiveSession: null,
      };
    });

    if (banked) {
      void clearActiveSession();
      void cancelRestCueNotification();
      void persistCurrentLedger();
      void persistProgression();
    }
  },

  keepGoing: () => {
    let changed = false;
    set((state) => {
      if (
        state.phase !== 'batteryChoice' ||
        state.sessionExtended ||
        (state.battery !== 'half' && state.battery !== 'low')
      ) {
        return state;
      }
      changed = true;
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
        restCueScheduledFor: null,
        pendingStationShift: null,
        lastSetUndo: null,
      };
    });
    if (changed) {
      persistActiveSessionSnapshot();
      refreshWidgetSnapshotFromCurrentSession();
    }
  },

  finishBreather: () => {
    let changed = false;
    set((state) => {
      if (state.phase !== 'breather') {
        return state;
      }
      changed = true;
      return resolveBreatherExitPatch(state, resolveEquipmentConfig(state));
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
    }
  },

  skipBreather: () => {
    let changed = false;
    set((state) => {
      if (state.phase !== 'breather') {
        return state;
      }
      changed = true;
      return resolveBreatherExitPatch(state, resolveEquipmentConfig(state));
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
    }
  },

  finishRest: () => {
    let changed = false;
    set((state) => {
      if (state.phase !== 'rest') {
        return state;
      }
      changed = true;
      return resolveRestExitPatch();
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
    }
  },

  extendRest: () => {
    let changed = false;
    set((state) => {
      if (state.phase !== 'rest' || !state.restEndsAt) {
        return state;
      }
      const extension = resolveRestExtension(state.restEndsAt, Date.now());
      if (extension.addedMs <= 0) {
        return state;
      }
      changed = true;
      return {
        restEndsAt: extension.restEndsAt,
        restDurationMs: state.restDurationMs + extension.addedMs,
        restCuePlayed: shouldKeepRestCuePlayed(
          state.restCuePlayed,
          extension.remainingMs
        ),
        restCueScheduledFor: null,
      };
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
    }
  },

  skipRest: () => {
    let changed = false;
    set((state) => {
      if (state.phase !== 'rest') {
        return state;
      }
      changed = true;
      return resolveRestExitPatch();
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
    }
  },

  markRestCuePlayed: () => {
    let changed = false;
    set((state) => {
      if (state.phase !== 'rest' || state.restCuePlayed) {
        return state;
      }
      changed = true;
      return { restCuePlayed: true, restCueScheduledFor: null };
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
    }
  },

  markRestCueScheduled: (targetAt) => {
    let changed = false;
    set((state) => {
      if (
        state.phase !== 'rest' ||
        !state.restEndsAt ||
        state.restCuePlayed ||
        targetAt !== getRestCueTargetAt(state.restEndsAt) ||
        state.restCueScheduledFor === targetAt
      ) {
        return state;
      }
      changed = true;
      return { restCueScheduledFor: targetAt };
    });
    if (changed) {
      persistActiveSessionSnapshot();
    }
  },

  clearRestCueScheduled: () => {
    let changed = false;
    set((state) => {
      if (state.restCueScheduledFor === null) {
        return state;
      }
      changed = true;
      return { restCueScheduledFor: null };
    });
    if (changed) {
      persistActiveSessionSnapshot();
    }
  },

  undoLastSet: () => {
    let changed = false;
    set((state) => {
      const undo = selectUndoableSet(state);
      if (!undo) {
        return state;
      }
      const lastCompleted = state.completedSets[state.completedSets.length - 1];
      if (!lastCompleted || !completedSetsMatch(lastCompleted, undo.set)) {
        return state;
      }
      changed = true;
      return {
        phase: 'active',
        completedSets: state.completedSets.slice(0, -1),
        loadedPlatesPerSideKg: [...undo.previousLoadedPlatesPerSideKg],
        lastSetFeedback: null,
        restEndsAt: null,
        breatherEndsAt: null,
        restDurationMs: REST_DURATION_MS,
        restCuePlayed: false,
        restCueScheduledFor: null,
        pendingStationShift: null,
        lastSetUndo: null,
        // Any future live progression/outcome delta recorded in
        // `undo.liveProgressionDelta` is reverted here; on current main it is
        // always null because progression is evaluated at bank time.
      };
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
      refreshWidgetSnapshotFromCurrentSession();
    }
  },

  saveAndLeaveSession: () => {
    const state = useSessionStore.getState();
    if (!isActiveSessionPhase(state.phase)) {
      return;
    }
    const snapshot = buildActiveSessionSnapshot(state, Date.now());
    if (!snapshot) {
      return;
    }
    // Leaving to Launch cancels the pending T-minus cue, so the saved
    // snapshot must not claim a cue notification is still scheduled.
    const saved: PersistedActiveSession = {
      ...snapshot,
      restCueScheduledFor: null,
    };
    void saveActiveSession(saved);
    void cancelRestCueNotification();
    set((current) =>
      isActiveSessionPhase(current.phase)
        ? {
            ...getLaunchResetPatch(current),
            savedActiveSession: saved,
          }
        : current
    );
    refreshWidgetSnapshotFromCurrentSession();
  },

  discardActiveSession: () => {
    const state = useSessionStore.getState();
    if (state.phase === 'launch' && state.savedActiveSession === null) {
      return;
    }
    set((current) => getLaunchResetPatch(current));
    void clearActiveSession();
    void cancelRestCueNotification();
    refreshWidgetSnapshotFromCurrentSession();
  },

  resumeSavedSession: () => {
    const state = useSessionStore.getState();
    if (state.phase !== 'launch' || !state.savedActiveSession) {
      return false;
    }
    applyResumedActiveSession(state.savedActiveSession, Date.now());
    return true;
  },

  completeSessionAndReturnToLaunch: () => {
    const state = useSessionStore.getState();
    if (state.phase === 'banked') {
      state.ensureSessionCommitted();
      state.resetToLaunch();
      return;
    }
    if (state.phase === 'active' && state.completedSets.length > 0) {
      state.ensureSessionCommitted();
      state.resetToLaunch();
    }
  },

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

  continueStationShift: () => {
    let changed = false;
    set((state) => {
      if (state.phase !== 'stationShift' || !state.pendingStationShift) {
        return state;
      }
      changed = true;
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
        restCueScheduledFor: null,
        lastSetFeedback: null,
        pendingStationShift: null,
        loadedPlatesPerSideKg: state.loadedPlatesPerSideKg,
        // The exercise transition rest card has no Undo link.
        lastSetUndo: null,
      };
    });
    if (changed) {
      void cancelRestCueNotification();
      persistActiveSessionSnapshot();
    }
  },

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
        restCueScheduledFor: null,
        pendingStationShift: null,
        lastSetUndo: null,
        savedActiveSession: null,
      };
    });

    if (banked) {
      void clearActiveSession();
      void cancelRestCueNotification();
      void persistCurrentLedger();
      void persistProgression();
    }
  },

  ensureSessionCommitted: (options) => {
    const requestedAffirmationIndex = normalizeAffirmationIndex(
      options?.affirmationIndex
    );
    let shouldPersist = false;
    let reachedScreenFive = false;

    set((state) => {
      if (state.phase === 'banked') {
        // Already banked: never re-bank or advance rotation again. Re-persisting
        // protects a finished session if the app is force-closed on Screen 5.
        if (state.lastSession === null) {
          return state;
        }
        shouldPersist = true;
        reachedScreenFive = true;
        if (
          normalizeAffirmationIndex(state.lastSession.affirmationIndex) !== null
        ) {
          return state;
        }
        // Legacy persisted session without an affirmation index: backfill the
        // same quote the view preselected so re-renders/reopens never swap.
        const affirmationIndex = selectSessionAffirmationIndex({
          previousIndex: previousAffirmationIndex(
            state.sessionHistory,
            state.lastSession.id
          ),
          preferredIndex: requestedAffirmationIndex,
        });
        const updated: BankedSessionLog = {
          ...state.lastSession,
          affirmationIndex,
        };
        return {
          lastSession: updated,
          sessionHistory: replaceLastSessionInHistory(
            state.sessionHistory,
            state.lastSession,
            updated
          ),
        };
      }
      if (state.phase === 'active' && state.completedSets.length > 0) {
        shouldPersist = true;
        reachedScreenFive = true;
        return {
          ...buildBankedPartial(
            state,
            state.completedSets,
            requestedAffirmationIndex
          ),
          lastSetFeedback: null,
          breatherEndsAt: null,
          restEndsAt: null,
          restDurationMs: REST_DURATION_MS,
          restCuePlayed: false,
          restCueScheduledFor: null,
          pendingStationShift: null,
          lastSetUndo: null,
          savedActiveSession: null,
        };
      }
      return state;
    });

    if (reachedScreenFive) {
      void clearActiveSession();
      void cancelRestCueNotification();
    }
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
    if (isActiveSessionPhase(useSessionStore.getState().phase)) {
      persistActiveSessionSnapshot();
    }
  },

  setReentryDismissal: (sessionId) => {
    const dismissed = normalizeReentryDismissalSessionId(sessionId);
    set({ dismissedReentryForSessionId: dismissed });
    void saveReentryDismissal(dismissed);
  },

  resetToLaunch: () => {
    set((state) => getLaunchResetPatch(state));
    void clearActiveSession();
    void cancelRestCueNotification();
    refreshWidgetSnapshotFromCurrentSession();
    void persistCurrentLedger();
    void persistProgression();
  },
}));

function getLaunchResetPatch(
  state: SessionStoreState
): Partial<SessionStoreState> {
  return {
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
    restCueScheduledFor: null,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    equipmentConfig: resolveEquipmentConfig(state),
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
  };
}

function refreshWidgetSnapshotFromCurrentSession(): void {
  void syncWidgetSnapshotForSource(
    selectSessionStateForWidget(useSessionStore.getState())
  );
}

function persistActiveSessionSnapshot(
  lastActiveAt: number = Date.now()
): void {
  const state = useSessionStore.getState();
  if (!isActiveSessionPhase(state.phase)) {
    return;
  }
  const snapshot = buildActiveSessionSnapshot(state, lastActiveAt);
  if (!snapshot) {
    return;
  }
  void saveActiveSession(snapshot);
}

function applyResumedActiveSession(
  snapshot: PersistedActiveSession,
  now: number
): void {
  const current = useSessionStore.getState();
  const equipmentConfig = resolveEquipmentConfig(current);
  const resumed = resolveActiveSessionResume(snapshot, now, equipmentConfig);
  const result = resumed.state;
  useSessionStore.setState({
    phase: result.phase,
    programId: result.programId,
    workoutId: result.workoutId,
    battery: result.battery,
    sessionExtended: result.sessionExtended,
    targetWeightKg: result.targetWeightKg,
    liftWeights: result.liftWeights,
    equipmentConfig: resolveEquipmentConfig(useSessionStore.getState()),
    completedSets: result.completedSets,
    loadedPlatesPerSideKg: result.loadedPlatesPerSideKg,
    breatherEndsAt: result.breatherEndsAt,
    restEndsAt: result.restEndsAt,
    restDurationMs: result.restDurationMs,
    restCuePlayed: result.restCuePlayed,
    restCueScheduledFor: result.restCueScheduledFor,
    pendingStationShift: result.pendingStationShift,
    lastSetFeedback: result.lastSetFeedback,
    lastSetUndo: result.lastSetUndo,
    sessionEffort: result.sessionEffort,
    sessionNote: result.sessionNote,
    savedActiveSession: null,
  });
  void cancelRestCueNotification();
  persistActiveSessionSnapshot(now);
  refreshWidgetSnapshotFromCurrentSession();
}

export interface HydrateActiveSessionResult {
  status: 'none' | 'resumed' | 'stale' | 'skipped';
  snapshot: PersistedActiveSession | null;
}

/**
 * Loads the persisted active-session snapshot at cold launch:
 * - Fresh (< 24h): auto-resumes the exact saved phase/lift/set/countdown,
 *   applying silent timer catch-up when a timer expired while closed.
 * - Stale (>= 24h): never auto-resumes; exposes the snapshot via
 *   `savedActiveSession` for the Launch Unfinished workout card.
 */
export async function hydrateActiveSessionFromStorage(
  options: { now?: number } = {}
): Promise<HydrateActiveSessionResult> {
  const snapshot = await loadActiveSession();
  if (!snapshot) {
    return { status: 'none', snapshot: null };
  }
  const state = useSessionStore.getState();
  if (isActiveSessionPhase(state.phase) || state.completedSets.length > 0) {
    return { status: 'skipped', snapshot };
  }
  const now = options.now ?? Date.now();
  if (isActiveSessionFresh(snapshot.lastActiveAt, now)) {
    applyResumedActiveSession(snapshot, now);
    return { status: 'resumed', snapshot };
  }
  useSessionStore.setState({ savedActiveSession: snapshot });
  void cancelRestCueNotification();
  refreshWidgetSnapshotFromCurrentSession();
  return { status: 'stale', snapshot };
}

/** Saved unfinished session for the Launch Unfinished workout card. */
export function selectUnfinishedWorkoutSession(
  state: Pick<SessionStoreState, 'phase' | 'savedActiveSession'>
): PersistedActiveSession | null {
  return state.phase === 'launch' ? state.savedActiveSession : null;
}

export const selectSavedActiveSession = selectUnfinishedWorkoutSession;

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
void hydrateActiveSessionFromStorage();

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
