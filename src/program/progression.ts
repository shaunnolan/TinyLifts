import type { BankedSessionLog } from '../ledger/ledgerMath';
import {
  BatteryLevel,
  CompletedSetRecord,
  LiftId,
  LIFT_NAMES,
  ProgramId,
} from './programEngine';
import {
  getWorkingWeightKg,
  WorkingWeightsKg,
} from './liftWeights';
import {
  getCompleteLiftIncrementKg,
  getStrongLiftsBatteryScheme,
} from './strongLiftsBaseline';
import {
  DELOAD_MESSAGE,
  PROGRESSION_COPY,
} from '../copy/progressionCopy';
import { roundPlateWeight } from '../copy/weight';
import {
  roundDownToLoadable,
  type PlateInventoryInput,
} from '../solver/plateSolver';
export { roundDownToLoadable } from '../solver/plateSolver';
export type { PlateInventoryInput } from '../solver/plateSolver';

export {
  DELOAD_MESSAGE,
  DELOAD_NOTICE_COPY,
  formatDeloadNotice,
  formatDeloadNoticeLine,
  getMaintenanceCue,
  getReducedSessionChoiceCopy,
  isMaintenanceBatteryMode,
  MAINTENANCE_CUE_COPY,
  PROGRESSION_COPY,
  PROGRESSION_POLICY,
  REDUCED_SESSION_CHOICE_COPY,
  REST_MISSED_REP_HEADLINE,
  SHORT_SET_MESSAGE,
  formatReducedSessionChoiceBody,
} from '../copy/progressionCopy';

export const STALL_THRESHOLD = 3;
export const DELOAD_FACTOR = 0.9;
/** Legacy fixed-rounding increment, kept for backward-compatible exports. */
export const DELOAD_INCREMENT_KG = 2.5;
export const MIN_WORKING_WEIGHT_KG = 20;

const WEIGHT_EPSILON = 1e-6;
const WEIGHT_CHANGE_EPSILON = 1e-9;
const BATTERY_LEVELS: readonly BatteryLevel[] = ['low', 'half', 'full'];
const PROGRESSION_OUTCOMES: readonly ProgressionOutcome[] = [
  'complete',
  'shortfall',
  'deload_triggered',
];

export type LiftSessionOutcome = 'met' | 'under-target';
export type ProgressionOutcome =
  | 'complete'
  | 'shortfall'
  | 'deload_triggered';

export interface LiftSessionOutcomeRecord {
  entryId: string;
  liftId: LiftId;
  targetWeightKg: number;
  outcome: LiftSessionOutcome;
  /** Battery mode of the logged session; legacy entries default to full. */
  batteryMode?: BatteryLevel;
}

export interface DeloadEvent {
  liftId: LiftId;
  liftName: string;
  previousWeightKg: number;
  newWeightKg: number;
  message: string;
}

export interface ProgressionEvaluation {
  deloads: DeloadEvent[];
  liftWeights: WorkingWeightsKg;
}

/** Per-lift stall counter map persisted alongside working weights. */
export type LiftStallCounts = Partial<Record<LiftId, number>>;

export interface PersistedProgressionState {
  version: 1;
  liftWeights: WorkingWeightsKg;
  /** Per-lift consecutive full shortfall counts; absent on legacy payloads. */
  stallCounts?: LiftStallCounts;
  pendingDeloads: DeloadEvent[];
}

/**
 * Per-lift logging schema persisted on every newly banked session log.
 * Legacy logs may omit `liftLogs` entirely; all readers tolerate that.
 */
export interface LiftLogEntry {
  liftId: LiftId;
  batteryMode: BatteryLevel;
  targetWeight: number;
  prescribedSets: number;
  completedReps: number[];
  outcome: ProgressionOutcome;
}

export interface LiftProgressionInput {
  liftId: LiftId;
  batteryMode: BatteryLevel;
  sessionResult: 'complete' | 'shortfall';
  currentWeightKg: number;
  stallCount?: number;
  emptyBarWeightKg?: number;
  inventory?: PlateInventoryInput;
  programId?: ProgramId;
}

export interface LiftProgressionResult {
  liftId: LiftId;
  batteryMode: BatteryLevel;
  outcome: ProgressionOutcome;
  previousWeightKg: number;
  nextWeightKg: number;
  previousStallCount: number;
  stallCount: number;
  deload: DeloadEvent | null;
}

export interface SessionProgressionInput {
  completedSets: readonly CompletedSetRecord[];
  batteryMode: BatteryLevel;
  programId?: ProgramId;
  liftWeights: WorkingWeightsKg;
  stallCounts?: LiftStallCounts;
  emptyBarWeightKg?: number;
  inventory?: PlateInventoryInput;
  /**
   * Prescribed work-set count per lift for the session plan that was run.
   * Omitted in pure/legacy callers; falls back to the baseline battery scheme
   * or the number of completed work sets.
   */
  prescribedWorkSetsByLift?: Partial<Record<LiftId, number>>;
}

export interface SessionProgressionEvaluation {
  liftLogs: LiftLogEntry[];
  liftWeights: WorkingWeightsKg;
  stallCounts: LiftStallCounts;
  deloads: DeloadEvent[];
}

function roundWeight(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function normalizeBarWeightKg(emptyBarWeightKg: number | undefined): number {
  if (
    typeof emptyBarWeightKg === 'number' &&
    Number.isFinite(emptyBarWeightKg) &&
    emptyBarWeightKg > 0
  ) {
    return roundPlateWeight(emptyBarWeightKg);
  }
  return MIN_WORKING_WEIGHT_KG;
}

export function normalizeStallCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(
    STALL_THRESHOLD,
    Math.max(0, Math.floor(value))
  );
}

export function sanitizeStallCounts(raw: unknown): LiftStallCounts {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {};
  }
  const result: LiftStallCounts = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!Object.prototype.hasOwnProperty.call(LIFT_NAMES, key)) {
      continue;
    }
    const count = normalizeStallCount(value);
    if (count > 0) {
      result[key as LiftId] = count;
    }
  }
  return result;
}

export function getTargetReps(set: CompletedSetRecord): number {
  return set.targetReps ?? set.reps;
}

export function getSetTargetWeightKg(
  set: CompletedSetRecord,
  liftWeights?: WorkingWeightsKg,
  options?: { programId?: ProgramId; barWeightKg?: number }
): number {
  if (
    typeof set.targetWeightKg === 'number' &&
    Number.isFinite(set.targetWeightKg) &&
    set.targetWeightKg > 0
  ) {
    return set.targetWeightKg;
  }
  return getWorkingWeightKg(set.liftId, liftWeights, options);
}

export function isShortSet(set: CompletedSetRecord): boolean {
  return set.reps < getTargetReps(set);
}

/** Last completed WORK set that fell short of its target reps, if any. */
export function getLastMissedWorkSet(
  completedSets: readonly CompletedSetRecord[]
): CompletedSetRecord | null {
  for (let index = completedSets.length - 1; index >= 0; index -= 1) {
    const set = completedSets[index];
    if (set.role === 'work' && isShortSet(set)) {
      return set;
    }
  }
  return null;
}

export function formatRestMissedRepDetail(
  set: Pick<CompletedSetRecord, 'reps' | 'targetReps'>
): string {
  const targetReps = set.targetReps ?? set.reps;
  return PROGRESSION_COPY.formatRestMissedRepDetail(
    set.reps,
    targetReps
  );
}

export function formatVaultMissedRepAffirmation(
  set: Pick<CompletedSetRecord, 'reps' | 'targetReps'>
): string {
  const targetReps = set.targetReps ?? set.reps;
  return PROGRESSION_COPY.formatVaultMissedRepAffirmation(
    set.reps,
    targetReps
  );
}

/** Round a weight to the smallest loadable barbell increment (2.5 kg by default). */
export function roundToLoadableIncrement(
  weightKg: number,
  incrementKg: number = DELOAD_INCREMENT_KG
): number {
  if (!Number.isFinite(weightKg) || incrementKg <= 0) {
    return weightKg;
  }
  return roundWeight(Math.round(weightKg / incrementKg) * incrementKg);
}

export interface DeloadWeightOptions {
  /** Legacy option retained for backwards-compatible callers. */
  incrementKg?: number;
  /** Legacy floor alias; `emptyBarWeightKg` wins when both are supplied. */
  minimumWeightKg?: number;
  emptyBarWeightKg?: number;
  availablePlatesKg?: readonly number[];
  platePairLimits?: Readonly<Record<number, number>>;
  inventory?: PlateInventoryInput;
}

/**
 * Apply the automated -10% deload, rounded down to the nearest loadable
 * weight for the active plate inventory and floored at the empty bar weight.
 */
export function calculateDeloadWeight(
  weightKg: number,
  options?: DeloadWeightOptions
): number {
  const emptyBarWeightKg =
    options?.emptyBarWeightKg ??
    options?.minimumWeightKg ??
    MIN_WORKING_WEIGHT_KG;
  const reduced = Number.isFinite(weightKg)
    ? weightKg * DELOAD_FACTOR
    : emptyBarWeightKg;
  const inventory =
    options?.inventory ??
    (options?.availablePlatesKg !== undefined ||
    options?.platePairLimits !== undefined
      ? {
          availablePlatesKg: options.availablePlatesKg,
          platePairLimits: options.platePairLimits,
        }
      : undefined);
  return roundDownToLoadable(reduced, emptyBarWeightKg, inventory);
}

function getPrescribedWorkSetsForLift(
  liftId: LiftId,
  batteryMode: BatteryLevel,
  programId: ProgramId
): number | undefined {
  if (programId !== 'stronglifts-5x5') {
    return undefined;
  }
  return getStrongLiftsBatteryScheme(liftId, batteryMode)?.sets;
}

/**
 * Pure battery-mode progression matrix for one lift.
 *
 * - full + complete: advance by the configured increment and reset stall to 0
 * - full + shortfall: increment stall; on the 3rd consecutive full shortfall
 *   deload -10% rounded down to loadable weight and reset stall to 0 (even if
 *   already floored at the empty bar)
 * - half/low (complete or shortfall): hold weight and pause stall unchanged
 */
export function evaluateLiftProgression(
  input: LiftProgressionInput
): LiftProgressionResult {
  const programId = input.programId ?? 'stronglifts-5x5';
  const emptyBarWeightKg = normalizeBarWeightKg(input.emptyBarWeightKg);
  const currentWeightKg =
    typeof input.currentWeightKg === 'number' &&
    Number.isFinite(input.currentWeightKg) &&
    input.currentWeightKg > 0
      ? roundPlateWeight(input.currentWeightKg)
      : getWorkingWeightKg(input.liftId, undefined, {
          programId,
          barWeightKg: emptyBarWeightKg,
        });
  const previousStallCount = normalizeStallCount(input.stallCount);
  const baseResult = {
    liftId: input.liftId,
    batteryMode: input.batteryMode,
    previousWeightKg: currentWeightKg,
    previousStallCount,
  };

  switch (input.batteryMode) {
    case 'half':
    case 'low': {
      return {
        ...baseResult,
        outcome: input.sessionResult === 'shortfall' ? 'shortfall' : 'complete',
        nextWeightKg: currentWeightKg,
        stallCount: previousStallCount,
        deload: null,
      };
    }
    case 'full': {
      if (input.sessionResult === 'complete') {
        const incrementKg = getCompleteLiftIncrementKg(
          input.liftId,
          'full',
          currentWeightKg,
          programId
        );
        return {
          ...baseResult,
          outcome: 'complete',
          nextWeightKg: roundPlateWeight(currentWeightKg + incrementKg),
          stallCount: 0,
          deload: null,
        };
      }

      const nextStallCount = previousStallCount + 1;
      if (nextStallCount >= STALL_THRESHOLD) {
        const newWeightKg = roundDownToLoadable(
          currentWeightKg * DELOAD_FACTOR,
          emptyBarWeightKg,
          input.inventory
        );
        const deload: DeloadEvent = {
          liftId: input.liftId,
          liftName: LIFT_NAMES[input.liftId],
          previousWeightKg: currentWeightKg,
          newWeightKg,
          message: DELOAD_MESSAGE,
        };
        return {
          ...baseResult,
          outcome: 'deload_triggered',
          nextWeightKg: newWeightKg,
          stallCount: 0,
          deload,
        };
      }

      return {
        ...baseResult,
        outcome: 'shortfall',
        nextWeightKg: currentWeightKg,
        stallCount: nextStallCount,
        deload: null,
      };
    }
  }
}

function isProgressionOutcome(value: unknown): value is ProgressionOutcome {
  return (
    typeof value === 'string' &&
    (PROGRESSION_OUTCOMES as readonly string[]).includes(value)
  );
}

export function sanitizeLiftLogEntry(raw: unknown): LiftLogEntry | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  if (
    typeof record.liftId !== 'string' ||
    !Object.prototype.hasOwnProperty.call(LIFT_NAMES, record.liftId)
  ) {
    return null;
  }
  const completedReps = Array.isArray(record.completedReps)
    ? record.completedReps
        .filter(
          (reps): reps is number =>
            typeof reps === 'number' && Number.isFinite(reps) && reps >= 0
        )
        .map((reps) => Math.round(reps))
    : [];
  const targetWeight =
    typeof record.targetWeight === 'number' &&
    Number.isFinite(record.targetWeight) &&
    record.targetWeight >= 0
      ? record.targetWeight
      : 0;
  const prescribedSets =
    typeof record.prescribedSets === 'number' &&
    Number.isFinite(record.prescribedSets) &&
    record.prescribedSets >= 0
      ? Math.round(record.prescribedSets)
      : completedReps.length;
  return {
    liftId: record.liftId as LiftId,
    batteryMode:
      typeof record.batteryMode === 'string' &&
      (BATTERY_LEVELS as readonly string[]).includes(record.batteryMode)
        ? (record.batteryMode as BatteryLevel)
        : 'full',
    targetWeight,
    prescribedSets,
    completedReps,
    outcome: isProgressionOutcome(record.outcome)
      ? record.outcome
      : 'complete',
  };
}

/**
 * Evaluate every lift with logged work sets in a completed session, produce
 * the persisted lift log entries, updated working weights, updated stall
 * counters, and any deload events.
 */
export function evaluateSessionProgression(
  input: SessionProgressionInput
): SessionProgressionEvaluation {
  const programId = input.programId ?? 'stronglifts-5x5';
  const emptyBarWeightKg = normalizeBarWeightKg(input.emptyBarWeightKg);
  const workSetsByLift = new Map<LiftId, CompletedSetRecord[]>();
  for (const set of input.completedSets) {
    if (set.role !== 'work') {
      continue;
    }
    const existing = workSetsByLift.get(set.liftId);
    if (existing) {
      existing.push(set);
    } else {
      workSetsByLift.set(set.liftId, [set]);
    }
  }

  const liftLogs: LiftLogEntry[] = [];
  const liftWeights: WorkingWeightsKg = { ...input.liftWeights };
  const stallCounts: LiftStallCounts = {
    ...sanitizeStallCounts(input.stallCounts),
  };
  const deloads: DeloadEvent[] = [];

  for (const [liftId, sets] of workSetsByLift) {
    const orderedSets = [...sets].sort((a, b) => a.ordinal - b.ordinal);
    const completedReps = orderedSets.map((set) => set.reps);
    const setTargetWeightKg = getSetTargetWeightKg(
      orderedSets[0],
      input.liftWeights,
      { programId, barWeightKg: emptyBarWeightKg }
    );
    // If the lifter adjusted the lift's baseline mid-session, progress from
    // the current stored target (still clamped to the configured bar) rather
    // than the older weight captured by the first completed set.
    const explicitWeightKg = input.liftWeights[liftId];
    const targetWeightKg =
      typeof explicitWeightKg === 'number' &&
      Number.isFinite(explicitWeightKg) &&
      explicitWeightKg > 0
        ? Math.max(roundPlateWeight(explicitWeightKg), emptyBarWeightKg)
        : setTargetWeightKg;
    const configuredPrescribedSets = input.prescribedWorkSetsByLift?.[liftId];
    const prescribedSets =
      typeof configuredPrescribedSets === 'number' &&
      Number.isFinite(configuredPrescribedSets) &&
      configuredPrescribedSets > 0
        ? Math.round(configuredPrescribedSets)
        : getPrescribedWorkSetsForLift(liftId, input.batteryMode, programId) ??
          orderedSets.length;
    const allPrescribedCompleted = orderedSets.length >= prescribedSets;
    const anyShortSet = orderedSets.some(isShortSet);
    const sessionResult: 'complete' | 'shortfall' =
      allPrescribedCompleted && !anyShortSet ? 'complete' : 'shortfall';
    const currentStallCount = stallCounts[liftId] ?? 0;
    const progression = evaluateLiftProgression({
      liftId,
      batteryMode: input.batteryMode,
      sessionResult,
      currentWeightKg: targetWeightKg,
      stallCount: currentStallCount,
      emptyBarWeightKg,
      inventory: input.inventory,
      programId,
    });

    if (
      Math.abs(progression.nextWeightKg - targetWeightKg) >
      WEIGHT_CHANGE_EPSILON
    ) {
      liftWeights[liftId] = progression.nextWeightKg;
    }
    if (progression.stallCount > 0) {
      stallCounts[liftId] = progression.stallCount;
    } else {
      delete stallCounts[liftId];
    }
    if (progression.deload) {
      deloads.push(progression.deload);
    }
    liftLogs.push({
      liftId,
      batteryMode: input.batteryMode,
      targetWeight: targetWeightKg,
      prescribedSets,
      completedReps,
      outcome: progression.outcome,
    });
  }

  return { liftLogs, liftWeights, stallCounts, deloads };
}

/**
 * Reduce session history to one outcome per lift per session. Only work sets
 * count; a session is under-target for a lift when any work set logged fewer
 * reps than its planned target. Retained for legacy history evaluation.
 */
export function getSessionLiftOutcomes(
  history: readonly BankedSessionLog[],
  liftWeights?: WorkingWeightsKg
): LiftSessionOutcomeRecord[] {
  const outcomes: LiftSessionOutcomeRecord[] = [];

  for (const entry of history) {
    const workSetsByLift = new Map<LiftId, CompletedSetRecord[]>();
    for (const set of entry.completedSets) {
      if (set.role !== 'work') {
        continue;
      }
      const existing = workSetsByLift.get(set.liftId);
      if (existing) {
        existing.push(set);
      } else {
        workSetsByLift.set(set.liftId, [set]);
      }
    }

    for (const [liftId, sets] of workSetsByLift) {
      const targetWeightKg = getSetTargetWeightKg(sets[0], liftWeights, {
        programId: entry.programId,
      });
      const underTarget = sets.some(isShortSet);
      outcomes.push({
        entryId: entry.id,
        liftId,
        targetWeightKg,
        outcome: underTarget ? 'under-target' : 'met',
        batteryMode: entry.battery,
      });
    }
  }

  return outcomes;
}

/**
 * Count consecutive full-battery sessions ending at the latest session for
 * this lift where target reps were not completed at the same working weight.
 * Half/low sessions pause the streak (neither increment nor reset).
 */
export function getConsecutiveUnderTargetCount(
  history: readonly BankedSessionLog[],
  liftId: LiftId,
  workingWeightKg?: number,
  liftWeights?: WorkingWeightsKg
): number {
  const outcomes = getSessionLiftOutcomes(history, liftWeights).filter(
    (outcome) => outcome.liftId === liftId
  );

  let anchoredWeightKg = workingWeightKg;
  let count = 0;

  for (let index = outcomes.length - 1; index >= 0; index -= 1) {
    const outcome = outcomes[index];
    if (outcome.batteryMode === 'half' || outcome.batteryMode === 'low') {
      continue;
    }
    if (anchoredWeightKg === undefined) {
      anchoredWeightKg = outcome.targetWeightKg;
    }
    if (
      Math.abs(outcome.targetWeightKg - anchoredWeightKg) > WEIGHT_EPSILON
    ) {
      break;
    }
    if (outcome.outcome !== 'under-target') {
      break;
    }
    count += 1;
  }

  return count;
}

/**
 * Legacy history-based deload evaluation retained for existing callers/tests.
 * New sessions use the stateful `evaluateSessionProgression` matrix instead.
 */
export function evaluateDeloads(params: {
  history: readonly BankedSessionLog[];
  liftWeights: WorkingWeightsKg;
  minimumWeightKg?: number;
  incrementKg?: number;
  inventory?: PlateInventoryInput;
}): ProgressionEvaluation {
  const { history, liftWeights, minimumWeightKg, incrementKg, inventory } = params;
  const updatedWeights: WorkingWeightsKg = { ...liftWeights };
  const deloads: DeloadEvent[] = [];

  const latestEntry = history[history.length - 1];
  if (!latestEntry) {
    return { deloads, liftWeights: updatedWeights };
  }
  if (latestEntry.battery === 'half' || latestEntry.battery === 'low') {
    return { deloads, liftWeights: updatedWeights };
  }

  const liftsInLatestSession = Array.from(
    new Set(
      latestEntry.completedSets
        .filter((set) => set.role === 'work')
        .map((set) => set.liftId)
    )
  );
  const outcomes = getSessionLiftOutcomes(history, liftWeights);

  for (const liftId of liftsInLatestSession) {
    const liftOutcomes = outcomes.filter(
      (outcome) => outcome.liftId === liftId
    );
    const latestOutcome = liftOutcomes[liftOutcomes.length - 1];
    if (!latestOutcome) {
      continue;
    }

    const workingWeightKg = latestOutcome.targetWeightKg;
    const existingTarget = liftWeights[liftId] ?? workingWeightKg;

    // If the target was already changed by an earlier deload, wait until a
    // session is logged at the new working weight before evaluating again.
    if (Math.abs(existingTarget - workingWeightKg) > WEIGHT_EPSILON) {
      continue;
    }

    const streak = getConsecutiveUnderTargetCount(
      history,
      liftId,
      workingWeightKg,
      liftWeights
    );
    if (streak < STALL_THRESHOLD) {
      continue;
    }

    const newWeightKg = calculateDeloadWeight(workingWeightKg, {
      minimumWeightKg,
      incrementKg,
      inventory,
    });
    if (newWeightKg >= existingTarget - WEIGHT_EPSILON) {
      continue;
    }

    updatedWeights[liftId] = newWeightKg;
    deloads.push({
      liftId,
      liftName: LIFT_NAMES[liftId],
      previousWeightKg: workingWeightKg,
      newWeightKg,
      message: DELOAD_MESSAGE,
    });
  }

  return { deloads, liftWeights: updatedWeights };
}

export function sanitizeLiftWeights(raw: unknown): WorkingWeightsKg {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {};
  }
  const result: WorkingWeightsKg = {};
  for (const [key, value] of Object.entries(raw)) {
    if (
      Object.prototype.hasOwnProperty.call(LIFT_NAMES, key) &&
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value > 0
    ) {
      result[key as LiftId] = value;
    }
  }
  return result;
}

export function sanitizeDeloadEvent(raw: unknown): DeloadEvent | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  if (
    typeof record.liftId !== 'string' ||
    !Object.prototype.hasOwnProperty.call(LIFT_NAMES, record.liftId) ||
    typeof record.previousWeightKg !== 'number' ||
    !Number.isFinite(record.previousWeightKg) ||
    record.previousWeightKg <= 0 ||
    typeof record.newWeightKg !== 'number' ||
    !Number.isFinite(record.newWeightKg) ||
    record.newWeightKg <= 0
  ) {
    return null;
  }
  return {
    liftId: record.liftId as LiftId,
    liftName: LIFT_NAMES[record.liftId as LiftId],
    previousWeightKg: record.previousWeightKg,
    newWeightKg: record.newWeightKg,
    message:
      typeof record.message === 'string' && record.message.length > 0
        ? record.message
        : DELOAD_MESSAGE,
  };
}

export function normalizeProgressionState(
  value: unknown
): PersistedProgressionState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {
      version: 1,
      liftWeights: {},
      stallCounts: {},
      pendingDeloads: [],
    };
  }
  const record = value as Record<string, unknown>;
  if (record.version !== 1) {
    return {
      version: 1,
      liftWeights: {},
      stallCounts: {},
      pendingDeloads: [],
    };
  }
  const pendingDeloads = Array.isArray(record.pendingDeloads)
    ? record.pendingDeloads
        .map(sanitizeDeloadEvent)
        .filter((event): event is DeloadEvent => event !== null)
    : [];
  return {
    version: 1,
    liftWeights: sanitizeLiftWeights(record.liftWeights),
    // Legacy payloads without stallCounts load safely with empty counters.
    stallCounts: sanitizeStallCounts(record.stallCounts),
    pendingDeloads,
  };
}
