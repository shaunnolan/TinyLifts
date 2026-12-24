import { BankedSessionLog } from '../ledger/ledgerMath';
import {
  CompletedSetRecord,
  LiftId,
  LIFT_NAMES,
} from './programEngine';
import {
  getWorkingWeightKg,
  WorkingWeightsKg,
} from './liftWeights';
import {
  DELOAD_MESSAGE,
  PROGRESSION_COPY,
} from '../copy/progressionCopy';

export {
  DELOAD_MESSAGE,
  PROGRESSION_COPY,
  PROGRESSION_POLICY,
  REST_MISSED_REP_HEADLINE,
  SHORT_SET_MESSAGE,
} from '../copy/progressionCopy';

export const STALL_THRESHOLD = 3;
export const DELOAD_FACTOR = 0.9;
export const DELOAD_INCREMENT_KG = 2.5;
export const MIN_WORKING_WEIGHT_KG = 20;

export type LiftSessionOutcome = 'met' | 'under-target';

export interface LiftSessionOutcomeRecord {
  entryId: string;
  liftId: LiftId;
  targetWeightKg: number;
  outcome: LiftSessionOutcome;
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

export interface PersistedProgressionState {
  version: 1;
  liftWeights: WorkingWeightsKg;
  pendingDeloads: DeloadEvent[];
}

const WEIGHT_EPSILON = 1e-6;

export function getTargetReps(set: CompletedSetRecord): number {
  return set.targetReps ?? set.reps;
}

export function getSetTargetWeightKg(
  set: CompletedSetRecord,
  liftWeights?: WorkingWeightsKg
): number {
  if (
    typeof set.targetWeightKg === 'number' &&
    Number.isFinite(set.targetWeightKg) &&
    set.targetWeightKg > 0
  ) {
    return set.targetWeightKg;
  }
  return getWorkingWeightKg(set.liftId, liftWeights);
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

function roundWeight(value: number): number {
  return Math.round(value * 1000) / 1000;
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

/** Apply the automated 10% deload, rounded to a loadable increment. */
export function calculateDeloadWeight(
  weightKg: number,
  options?: { incrementKg?: number; minimumWeightKg?: number }
): number {
  const incrementKg = options?.incrementKg ?? DELOAD_INCREMENT_KG;
  const minimumWeightKg = options?.minimumWeightKg ?? MIN_WORKING_WEIGHT_KG;
  const reduced = roundToLoadableIncrement(
    weightKg * DELOAD_FACTOR,
    incrementKg
  );
  return roundWeight(Math.max(minimumWeightKg, reduced));
}

/**
 * Reduce session history to one outcome per lift per session. Only work sets
 * count; a session is under-target for a lift when any work set logged fewer
 * reps than its planned target.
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
      const targetWeightKg = getSetTargetWeightKg(sets[0], liftWeights);
      const underTarget = sets.some(isShortSet);
      outcomes.push({
        entryId: entry.id,
        liftId,
        targetWeightKg,
        outcome: underTarget ? 'under-target' : 'met',
      });
    }
  }

  return outcomes;
}

/**
 * Count consecutive sessions ending at the latest session for this lift where
 * the target reps were not completed at the same working weight. A completed
 * target or any change in working weight resets the streak.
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
 * Evaluate the most recent session in history and apply a 10% deload when a
 * lift has three consecutive under-target sessions at the same working weight.
 */
export function evaluateDeloads(params: {
  history: readonly BankedSessionLog[];
  liftWeights: WorkingWeightsKg;
  minimumWeightKg?: number;
  incrementKg?: number;
}): ProgressionEvaluation {
  const { history, liftWeights, minimumWeightKg, incrementKg } = params;
  const updatedWeights: WorkingWeightsKg = { ...liftWeights };
  const deloads: DeloadEvent[] = [];

  const latestEntry = history[history.length - 1];
  if (!latestEntry) {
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
    return { version: 1, liftWeights: {}, pendingDeloads: [] };
  }
  const record = value as Record<string, unknown>;
  if (record.version !== 1) {
    return { version: 1, liftWeights: {}, pendingDeloads: [] };
  }
  const pendingDeloads = Array.isArray(record.pendingDeloads)
    ? record.pendingDeloads
        .map(sanitizeDeloadEvent)
        .filter((event): event is DeloadEvent => event !== null)
    : [];
  return {
    version: 1,
    liftWeights: sanitizeLiftWeights(record.liftWeights),
    pendingDeloads,
  };
}
