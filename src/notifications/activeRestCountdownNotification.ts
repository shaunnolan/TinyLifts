import {
  formatExerciseTransitionCountdownCopy,
  formatPreworkBreatherCountdownCopy,
  formatRestCountdownCopy,
} from '../copy/notificationsCopy';
import { sentenceCaseLiftName } from '../copy/format';
import {
  getSetTargetWeightKg,
  type WorkingWeightsKg,
} from '../program/liftWeights';
import {
  generateSessionPlan,
  getCurrentPlannedSet,
  isExerciseTransition,
  type BatteryLevel,
  type CompletedSetRecord,
  type LiftId,
  type ProgramId,
  type WorkoutId,
} from '../program/programEngine';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
  type EquipmentConfig,
} from '../settings/settings';
import { solvePlateLoading } from '../solver/plateSolver';
import { hasNotificationPermissionAsync } from './notificationScheduler';
import {
  getTinyLiftsCountdownNativeModule,
  hideActiveRestCountdownNative,
  showActiveRestCountdownNative,
  type TinyLiftsCountdownNativeModule,
} from './activeRestCountdownNative';

const WEIGHT_EPSILON = 1e-9;

export type ActiveRestCountdownKind =
  | 'rest'
  | 'transition-rest'
  | 'breather';

export interface ActiveRestCountdownSessionState {
  phase: string;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  sessionExtended?: boolean;
  liftWeights: WorkingWeightsKg;
  completedSets: readonly CompletedSetRecord[];
  loadedPlatesPerSideKg: readonly number[];
  restEndsAt: number | null;
  breatherEndsAt: number | null;
  equipmentConfig?: EquipmentConfig;
}

export interface ActiveRestCountdownPayload {
  kind: ActiveRestCountdownKind;
  title: string;
  body: string;
  endsAt: number;
  liftId: LiftId;
}

export interface SyncActiveRestCountdownOptions {
  now?: number;
  nativeModule?: TinyLiftsCountdownNativeModule | null;
  platformOs?: string;
  hasPermission?: () => Promise<boolean>;
}

function isFutureEndsAt(value: number | null, now: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isFinite(now) &&
    value > now
  );
}

function resolveUpcomingSetWeight(input: {
  upcomingSet: {
    liftId: LiftId;
    role: 'warmup' | 'work';
    ordinal: number;
  };
  liftWeights: WorkingWeightsKg;
  equipmentConfig: EquipmentConfig;
  programId: ProgramId;
  loadedPlatesPerSideKg: readonly number[];
}): {
  requestedWeightKg: number;
  achievedWeightKg: number;
  isEmptyBar: boolean;
} {
  const { upcomingSet, liftWeights, equipmentConfig, programId } = input;
  const requestedWeightKg = getSetTargetWeightKg(
    upcomingSet,
    liftWeights,
    equipmentConfig.barWeightKg,
    {
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      programId,
    }
  );
  const loadingPlan = solvePlateLoading({
    targetWeightKg: requestedWeightKg,
    barWeightKg: equipmentConfig.barWeightKg,
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
    currentPlatesPerSideKg: input.loadedPlatesPerSideKg,
    mode: upcomingSet.role === 'warmup' ? 'warmup' : 'workset',
  });
  return {
    requestedWeightKg,
    achievedWeightKg: loadingPlan.achievedWeightKg,
    isEmptyBar:
      loadingPlan.achievedWeightKg <=
      equipmentConfig.barWeightKg + WEIGHT_EPSILON,
  };
}

/**
 * Pure resolver for the read-only Android active-rest countdown notification.
 * Covers Screen 3 rest, the Exercise Transition Rest Card, and the Pre-work
 * Set Breather; returns null for non-timer/expired states so callers cancel.
 */
export function resolveActiveRestCountdown(
  state: ActiveRestCountdownSessionState,
  now: number = Date.now()
): ActiveRestCountdownPayload | null {
  const endsAt =
    state.phase === 'rest'
      ? state.restEndsAt
      : state.phase === 'breather'
        ? state.breatherEndsAt
        : null;
  if (!isFutureEndsAt(endsAt, now)) {
    return null;
  }

  const equipmentConfig =
    state.equipmentConfig ??
    deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment);
  const plan = generateSessionPlan(
    state.programId,
    state.workoutId,
    state.sessionExtended ? 'full' : state.battery,
    {
      barWeightKg: equipmentConfig.barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      maxLoadKg: equipmentConfig.maxLoadKg,
    },
    state.liftWeights
  );
  const upcomingSet = getCurrentPlannedSet(
    plan,
    state.completedSets as CompletedSetRecord[],
    state.liftWeights
  );
  if (!upcomingSet) {
    return null;
  }
  const liftName = sentenceCaseLiftName(upcomingSet.liftId);
  const weight = resolveUpcomingSetWeight({
    upcomingSet,
    liftWeights: state.liftWeights,
    equipmentConfig,
    programId: state.programId,
    loadedPlatesPerSideKg: state.loadedPlatesPerSideKg,
  });

  if (state.phase === 'rest') {
    const copy = formatRestCountdownCopy({
      liftName,
      role: upcomingSet.role,
      ordinal: upcomingSet.ordinal,
      totalInRole: upcomingSet.totalInRole,
      reps: upcomingSet.reps,
      achievedWeightKg: weight.achievedWeightKg,
    });
    return {
      kind: 'rest',
      title: copy.title,
      body: copy.body,
      endsAt,
      liftId: upcomingSet.liftId,
    };
  }

  if (state.phase === 'breather') {
    const lastCompleted = state.completedSets[state.completedSets.length - 1];
    if (isExerciseTransition(lastCompleted, upcomingSet)) {
      const copy = formatExerciseTransitionCountdownCopy({
        liftName,
        role: upcomingSet.role,
        ordinal: upcomingSet.ordinal,
        achievedWeightKg: weight.achievedWeightKg,
        barWeightKg: equipmentConfig.barWeightKg,
        isEmptyBar: weight.isEmptyBar,
      });
      return {
        kind: 'transition-rest',
        title: copy.title,
        body: copy.body,
        endsAt,
        liftId: upcomingSet.liftId,
      };
    }
    const copy = formatPreworkBreatherCountdownCopy({
      liftName,
      achievedWeightKg: weight.achievedWeightKg,
    });
    return {
      kind: 'breather',
      title: copy.title,
      body: copy.body,
      endsAt,
      liftId: upcomingSet.liftId,
    };
  }

  return null;
}

let activeRestCountdownQueue: Promise<unknown> = Promise.resolve();

function enqueueActiveRestCountdownOperation<T>(
  operation: () => Promise<T>
): Promise<T> {
  const next = activeRestCountdownQueue.then(operation, operation);
  activeRestCountdownQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function resolveNativeModule(
  options: SyncActiveRestCountdownOptions
): TinyLiftsCountdownNativeModule | null {
  if (options.nativeModule !== undefined) {
    return options.nativeModule;
  }
  return getTinyLiftsCountdownNativeModule(options.platformOs);
}

/**
 * Reconciles the live read-only countdown notification with the current
 * session timer: posts/replaces for active rest/breather/transition timers,
 * hides for every other state or when permission is unavailable. Never
 * prompts for permission and no-ops silently without the Android module.
 */
export function syncActiveRestCountdownNotification(
  state: ActiveRestCountdownSessionState,
  options: SyncActiveRestCountdownOptions = {}
): Promise<boolean> {
  return enqueueActiveRestCountdownOperation(async () => {
    const nativeModule = resolveNativeModule(options);
    if (!nativeModule) {
      return false;
    }
    const now = options.now ?? Date.now();
    const payload = resolveActiveRestCountdown(state, now);
    if (!payload) {
      await hideActiveRestCountdownNative(nativeModule);
      return false;
    }
    try {
      const hasPermission = options.hasPermission ?? hasNotificationPermissionAsync;
      if (!(await hasPermission())) {
        await hideActiveRestCountdownNative(nativeModule);
        return false;
      }
    } catch {
      await hideActiveRestCountdownNative(nativeModule);
      return false;
    }
    return showActiveRestCountdownNative(
      payload.title,
      payload.body,
      payload.endsAt,
      nativeModule
    );
  });
}

export const syncActiveRestNotification = syncActiveRestCountdownNotification;

/** Cancels the live countdown and its scheduled expiry alarm. */
export function clearActiveRestCountdownNotification(
  options: SyncActiveRestCountdownOptions = {}
): Promise<boolean> {
  return enqueueActiveRestCountdownOperation(async () => {
    const nativeModule = resolveNativeModule(options);
    if (!nativeModule) {
      return false;
    }
    return hideActiveRestCountdownNative(nativeModule);
  });
}

export const clearActiveRestNotification = clearActiveRestCountdownNotification;

/** Resolves once every queued countdown sync/cancel operation has settled. */
export function flushActiveRestCountdownQueue(): Promise<void> {
  return activeRestCountdownQueue.then(
    () => undefined,
    () => undefined
  );
}
