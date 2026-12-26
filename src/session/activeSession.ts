import { REST_DURATION_MS, SINGLE_CUE_THRESHOLD_MS } from '../rest/restTimer';
import { getRestCueTargetAt } from '../rest/restCueSchedule';
import { solvePlateLoading } from '../solver/plateSolver';
import {
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  getCurrentPlannedSet,
  isExerciseTransition,
  LiftId,
  LIFT_NAMES,
  PlannedSet,
  PlanEquipmentOptions,
  ProgramId,
  SetRole,
  WorkoutId,
} from '../program/programEngine';
import {
  getSetTargetWeightKg,
  WorkingWeightsKg,
} from '../program/liftWeights';
import {
  REST_MISSED_REP_HEADLINE,
  sanitizeLiftWeights,
} from '../program/progression';
import { EquipmentConfig } from '../settings/settings';

export type SmokePhase =
  | 'launch'
  | 'active'
  | 'breather'
  | 'rest'
  | 'stationShift'
  | 'batteryChoice'
  | 'banked';

export type ActiveSessionPhase = Exclude<SmokePhase, 'launch' | 'banked'>;

export const ACTIVE_SESSION_PHASES: readonly ActiveSessionPhase[] = [
  'active',
  'breather',
  'rest',
  'stationShift',
  'batteryChoice',
];

export const ACTIVE_SESSION_VERSION = 1 as const;

/** Sessions saved at least 24 hours ago are stale and never auto-resume. */
export const ACTIVE_SESSION_FRESH_MS = 24 * 60 * 60 * 1000;

export interface PendingStationShift {
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromWeightKg: number;
  toWeightKg: number;
  nextReps: number;
  /** Role of Lift N+1's actual first set (warm-up or work). */
  nextSetRole?: SetRole;
  /** Ordinal of Lift N+1's actual first set. */
  nextSetOrdinal?: number;
  /** Number of sets in Lift N+1's first-set role. */
  nextSetTotalInRole?: number;
}

export interface ShortSetFeedback {
  liftId: LiftId;
  liftName: string;
  role: 'work';
  actualReps: number;
  targetReps: number;
  message: string;
}

/** Phases that support lightweight single-set Undo. */
export type UndoableSetContext = 'rest' | 'breather' | 'stationShift';

/**
 * Reserved seam for future live progression/outcome deltas applied before
 * Screen 5. On current main progression is evaluated only at bank time, so
 * undo records store `liveProgressionDelta: null`; if live deltas are added
 * later, persist the before/after delta here so Undo can revert it atomically.
 */
export interface LiveProgressionDelta {
  liftId: LiftId;
  previousStallCount?: number;
  nextStallCount?: number;
  previousOutcome?: 'met' | 'under-target';
  nextOutcome?: 'met' | 'under-target';
  previousLiftWeightKg?: number;
  nextLiftWeightKg?: number;
}

export interface LastSetUndoRecord {
  context: UndoableSetContext;
  /** The most recently logged set this Undo record can pop. */
  set: CompletedSetRecord;
  /** Exact tracked plate stack before that set was completed. */
  previousLoadedPlatesPerSideKg: number[];
  /** Null while progression is evaluated at bank time. */
  liveProgressionDelta: LiveProgressionDelta | null;
}

export interface PersistedActiveSession {
  version: typeof ACTIVE_SESSION_VERSION;
  /** Epoch ms of the most recent active-session write. */
  lastActiveAt: number;
  phase: ActiveSessionPhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  /** True after a half/low session opts into the full scheduled workout. */
  sessionExtended?: boolean;
  targetWeightKg: number;
  liftWeights: WorkingWeightsKg;
  completedSets: CompletedSetRecord[];
  loadedPlatesPerSideKg: number[];
  restEndsAt: number | null;
  breatherEndsAt: number | null;
  restDurationMs: number;
  restCuePlayed: boolean;
  restCueScheduledFor: number | null;
  pendingStationShift: PendingStationShift | null;
  lastSetFeedback: ShortSetFeedback | null;
  lastSetUndo: LastSetUndoRecord | null;
  sessionEffort: 'easy' | 'solid' | 'grind' | null;
  sessionNote: string;
  safeBonusEnabled: boolean;
}

export interface ActiveSessionSnapshotSource {
  phase: SmokePhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  sessionExtended?: boolean;
  targetWeightKg: number;
  liftWeights: WorkingWeightsKg;
  completedSets: readonly CompletedSetRecord[];
  loadedPlatesPerSideKg: readonly number[];
  restEndsAt: number | null;
  breatherEndsAt: number | null;
  restDurationMs: number;
  restCuePlayed: boolean;
  restCueScheduledFor?: number | null;
  pendingStationShift: PendingStationShift | null;
  lastSetFeedback: ShortSetFeedback | null;
  lastSetUndo?: LastSetUndoRecord | null;
  sessionEffort: 'easy' | 'solid' | 'grind' | null;
  sessionNote: string;
  /** Legacy v1 field tolerated from older callers/snapshots; default false. */
  safeBonusEnabled?: boolean;
}

export function isActiveSessionPhase(
  phase: SmokePhase
): phase is ActiveSessionPhase {
  return (ACTIVE_SESSION_PHASES as readonly string[]).includes(phase);
}

export function planEquipmentOptions(
  equipmentConfig: EquipmentConfig
): PlanEquipmentOptions {
  return {
    barWeightKg: equipmentConfig.barWeightKg,
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
    maxLoadKg: equipmentConfig.maxLoadKg,
  };
}

export function solvePlatesForWeight(
  weightKg: number,
  currentPlatesPerSideKg: readonly number[] = [],
  role: 'warmup' | 'work' = 'work',
  equipmentConfig: EquipmentConfig
): number[] {
  return solvePlateLoading({
    targetWeightKg: weightKg,
    barWeightKg: equipmentConfig.barWeightKg,
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
    currentPlatesPerSideKg: [...currentPlatesPerSideKg],
    mode: role === 'warmup' ? 'warmup' : 'workset',
  }).targetPlatesPerSideKg;
}

function resolveSetWeightKg(
  programId: ProgramId,
  liftWeights: WorkingWeightsKg,
  equipmentConfig: EquipmentConfig,
  set: Pick<PlannedSet, 'liftId' | 'role' | 'ordinal'>
): number {
  return getSetTargetWeightKg(
    set,
    liftWeights,
    equipmentConfig.barWeightKg,
    {
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      programId,
    }
  );
}

export function buildActiveSessionSnapshot(
  source: ActiveSessionSnapshotSource,
  now: number = Date.now()
): PersistedActiveSession | null {
  if (!isActiveSessionPhase(source.phase)) {
    return null;
  }
  return {
    version: ACTIVE_SESSION_VERSION,
    lastActiveAt: now,
    phase: source.phase,
    programId: source.programId,
    workoutId: source.workoutId,
    battery: source.battery,
    sessionExtended: source.sessionExtended === true,
    targetWeightKg: source.targetWeightKg,
    liftWeights: { ...source.liftWeights },
    completedSets: source.completedSets.map((set) => ({ ...set })),
    loadedPlatesPerSideKg: [...source.loadedPlatesPerSideKg],
    restEndsAt: source.restEndsAt,
    breatherEndsAt: source.breatherEndsAt,
    restDurationMs: source.restDurationMs,
    restCuePlayed: source.restCuePlayed,
    restCueScheduledFor: source.restCueScheduledFor ?? null,
    pendingStationShift: source.pendingStationShift
      ? { ...source.pendingStationShift }
      : null,
    lastSetFeedback: source.lastSetFeedback
      ? { ...source.lastSetFeedback }
      : null,
    lastSetUndo: source.lastSetUndo
      ? {
          context: source.lastSetUndo.context,
          set: { ...source.lastSetUndo.set },
          previousLoadedPlatesPerSideKg: [
            ...source.lastSetUndo.previousLoadedPlatesPerSideKg,
          ],
          liveProgressionDelta: source.lastSetUndo.liveProgressionDelta
            ? { ...source.lastSetUndo.liveProgressionDelta }
            : null,
        }
      : null,
    sessionEffort: source.sessionEffort,
    sessionNote: source.sessionNote,
    safeBonusEnabled: source.safeBonusEnabled === true,
  };
}

export function isActiveSessionFresh(
  lastActiveAt: number | null | undefined,
  now: number = Date.now()
): boolean {
  if (
    typeof lastActiveAt !== 'number' ||
    !Number.isFinite(lastActiveAt) ||
    lastActiveAt <= 0
  ) {
    return false;
  }
  return now - lastActiveAt < ACTIVE_SESSION_FRESH_MS;
}

export function isActiveSessionStale(
  lastActiveAt: number | null | undefined,
  now: number = Date.now()
): boolean {
  return !isActiveSessionFresh(lastActiveAt, now);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : fallback;
}

function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' &&
    (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function isLiftId(value: unknown): value is LiftId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(LIFT_NAMES, value)
  );
}

function nullableTimestamp(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function sanitizePlates(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (plate): plate is number =>
      typeof plate === 'number' && Number.isFinite(plate) && plate > 0
  );
}

function sanitizeCompletedSet(value: unknown): CompletedSetRecord | null {
  if (!isRecord(value) || !isLiftId(value.liftId)) {
    return null;
  }
  const role =
    value.role === 'warmup' || value.role === 'work' ? value.role : null;
  if (!role) {
    return null;
  }
  const record: CompletedSetRecord = {
    liftId: value.liftId,
    role,
    ordinal: Math.max(1, Math.round(finiteNumber(value.ordinal, 1))),
    reps: Math.max(0, Math.round(finiteNumber(value.reps, 0))),
  };
  if (
    typeof value.targetReps === 'number' &&
    Number.isFinite(value.targetReps) &&
    value.targetReps > 0
  ) {
    record.targetReps = Math.max(1, Math.round(value.targetReps));
  }
  if (
    typeof value.targetWeightKg === 'number' &&
    Number.isFinite(value.targetWeightKg) &&
    value.targetWeightKg >= 0
  ) {
    record.targetWeightKg = value.targetWeightKg;
  }
  if (
    typeof value.achievedWeightKg === 'number' &&
    Number.isFinite(value.achievedWeightKg) &&
    value.achievedWeightKg >= 0
  ) {
    record.achievedWeightKg = value.achievedWeightKg;
  }
  if (value.batteryMode === 'low' || value.batteryMode === 'half' || value.batteryMode === 'full') {
    record.batteryMode = value.batteryMode;
  }
  if (
    value.outcome === 'complete' ||
    value.outcome === 'shortfall' ||
    value.outcome === 'deload_triggered'
  ) {
    record.outcome = value.outcome;
  }
  return record;
}

function sanitizeShortSetFeedback(value: unknown): ShortSetFeedback | null {
  if (!isRecord(value) || !isLiftId(value.liftId)) {
    return null;
  }
  const actualReps = Math.max(0, Math.round(finiteNumber(value.actualReps, 0)));
  const targetReps = Math.max(1, Math.round(finiteNumber(value.targetReps, 5)));
  if (actualReps >= targetReps) {
    return null;
  }
  return {
    liftId: value.liftId,
    liftName:
      typeof value.liftName === 'string'
        ? value.liftName
        : LIFT_NAMES[value.liftId],
    role: 'work',
    actualReps,
    targetReps,
    message:
      typeof value.message === 'string' && value.message.length > 0
        ? value.message
        : REST_MISSED_REP_HEADLINE,
  };
}

function sanitizePendingStationShift(
  value: unknown
): PendingStationShift | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    !isLiftId(value.fromLiftId) ||
    !isLiftId(value.toLiftId) ||
    typeof value.fromWeightKg !== 'number' ||
    !Number.isFinite(value.fromWeightKg) ||
    value.fromWeightKg <= 0 ||
    typeof value.toWeightKg !== 'number' ||
    !Number.isFinite(value.toWeightKg) ||
    value.toWeightKg <= 0
  ) {
    return null;
  }
  const pendingShift: PendingStationShift = {
    fromLiftId: value.fromLiftId,
    toLiftId: value.toLiftId,
    fromWeightKg: value.fromWeightKg,
    toWeightKg: value.toWeightKg,
    nextReps: Math.max(1, Math.round(finiteNumber(value.nextReps, 5))),
  };
  if (value.nextSetRole === 'warmup' || value.nextSetRole === 'work') {
    pendingShift.nextSetRole = value.nextSetRole;
  }
  if (
    typeof value.nextSetOrdinal === 'number' &&
    Number.isFinite(value.nextSetOrdinal) &&
    value.nextSetOrdinal > 0
  ) {
    pendingShift.nextSetOrdinal = Math.round(value.nextSetOrdinal);
  }
  if (
    typeof value.nextSetTotalInRole === 'number' &&
    Number.isFinite(value.nextSetTotalInRole) &&
    value.nextSetTotalInRole > 0
  ) {
    pendingShift.nextSetTotalInRole = Math.round(value.nextSetTotalInRole);
  }
  return pendingShift;
}

function sanitizeLiveProgressionDelta(
  value: unknown
): LiveProgressionDelta | null {
  if (!isRecord(value) || !isLiftId(value.liftId)) {
    return null;
  }
  const delta: LiveProgressionDelta = { liftId: value.liftId };
  if (typeof value.previousStallCount === 'number' && Number.isFinite(value.previousStallCount)) {
    delta.previousStallCount = value.previousStallCount;
  }
  if (typeof value.nextStallCount === 'number' && Number.isFinite(value.nextStallCount)) {
    delta.nextStallCount = value.nextStallCount;
  }
  if (value.previousOutcome === 'met' || value.previousOutcome === 'under-target') {
    delta.previousOutcome = value.previousOutcome;
  }
  if (value.nextOutcome === 'met' || value.nextOutcome === 'under-target') {
    delta.nextOutcome = value.nextOutcome;
  }
  if (
    typeof value.previousLiftWeightKg === 'number' &&
    Number.isFinite(value.previousLiftWeightKg)
  ) {
    delta.previousLiftWeightKg = value.previousLiftWeightKg;
  }
  if (
    typeof value.nextLiftWeightKg === 'number' &&
    Number.isFinite(value.nextLiftWeightKg)
  ) {
    delta.nextLiftWeightKg = value.nextLiftWeightKg;
  }
  return delta;
}

export function completedSetsMatch(
  first: CompletedSetRecord | null | undefined,
  second: CompletedSetRecord | null | undefined
): boolean {
  if (!first || !second) {
    return false;
  }
  return (
    first.liftId === second.liftId &&
    first.role === second.role &&
    first.ordinal === second.ordinal &&
    first.reps === second.reps &&
    (first.targetReps ?? first.reps) === (second.targetReps ?? second.reps) &&
    (first.targetWeightKg ?? null) === (second.targetWeightKg ?? null)
  );
}

function undoContextMatchesPhase(
  context: UndoableSetContext,
  phase: ActiveSessionPhase
): boolean {
  if (phase === 'rest') {
    return context === 'rest';
  }
  if (phase === 'breather') {
    return context === 'breather';
  }
  if (phase === 'stationShift') {
    return context === 'stationShift';
  }
  return false;
}

function sanitizeUndoRecord(
  value: unknown,
  phase: ActiveSessionPhase,
  completedSets: readonly CompletedSetRecord[]
): LastSetUndoRecord | null {
  if (!isRecord(value)) {
    return null;
  }
  const context = oneOf<UndoableSetContext | 'invalid'>(
    value.context,
    ['rest', 'breather', 'stationShift'],
    'invalid'
  );
  if (context === 'invalid' || !undoContextMatchesPhase(context, phase)) {
    return null;
  }
  const set = sanitizeCompletedSet(value.set);
  if (!set) {
    return null;
  }
  const lastCompleted = completedSets[completedSets.length - 1];
  if (!lastCompleted || !completedSetsMatch(lastCompleted, set)) {
    return null;
  }
  return {
    context,
    set,
    previousLoadedPlatesPerSideKg: sanitizePlates(
      value.previousLoadedPlatesPerSideKg
    ),
    liveProgressionDelta: sanitizeLiveProgressionDelta(
      value.liveProgressionDelta
    ),
  };
}

const PROGRAM_IDS: readonly ProgramId[] = [
  'stronglifts-5x5',
  'starting-strength',
];
const WORKOUT_IDS: readonly WorkoutId[] = ['A', 'B'];
const BATTERY_LEVELS: readonly BatteryLevel[] = ['low', 'half', 'full'];
const EFFORT_LEVELS: readonly ('easy' | 'solid' | 'grind')[] = [
  'easy',
  'solid',
  'grind',
];

function sanitizeEffort(
  value: unknown
): 'easy' | 'solid' | 'grind' | null {
  return typeof value === 'string' &&
    (EFFORT_LEVELS as readonly string[]).includes(value)
    ? (value as 'easy' | 'solid' | 'grind')
    : null;
}

/**
 * Tolerant hydration for the active-session persistence key. Accepts
 * snapshots missing newer optional fields (undo snapshot, cue schedule flag,
 * station shift, feedback flags, etc.) and falls back safely without throwing.
 * Returns null for corrupt, non-object, or unrecognized-phase payloads.
 */
export function normalizeActiveSessionSnapshot(
  raw: unknown
): PersistedActiveSession | null {
  if (!isRecord(raw)) {
    return null;
  }
  const rawPhase = raw.phase;
  if (
    rawPhase !== 'active' &&
    rawPhase !== 'breather' &&
    rawPhase !== 'rest' &&
    rawPhase !== 'stationShift' &&
    rawPhase !== 'batteryChoice'
  ) {
    return null;
  }

  const completedSets = Array.isArray(raw.completedSets)
    ? raw.completedSets
        .map(sanitizeCompletedSet)
        .filter((set): set is CompletedSetRecord => set !== null)
    : [];

  const pendingStationShift =
    rawPhase === 'stationShift'
      ? sanitizePendingStationShift(raw.pendingStationShift)
      : null;
  // A station-shift snapshot without a usable shift cannot render Screen 4;
  // fall back to the active set for its next planned set instead.
  const phase: ActiveSessionPhase =
    rawPhase === 'stationShift' && !pendingStationShift
      ? 'active'
      : rawPhase;

  const restEndsAt = phase === 'rest' ? nullableTimestamp(raw.restEndsAt) : null;
  const breatherEndsAt =
    phase === 'breather' ? nullableTimestamp(raw.breatherEndsAt) : null;
  const restCuePlayed = phase === 'rest' && raw.restCuePlayed === true;
  const restCueScheduledFor =
    phase === 'rest' && !restCuePlayed
      ? nullableTimestamp(raw.restCueScheduledFor)
      : null;
  const restDurationMsRaw = finiteNumber(raw.restDurationMs, REST_DURATION_MS);

  return {
    version: ACTIVE_SESSION_VERSION,
    lastActiveAt: Math.max(0, finiteNumber(raw.lastActiveAt, 0)),
    phase,
    programId: oneOf(raw.programId, PROGRAM_IDS, 'stronglifts-5x5'),
    workoutId: oneOf(raw.workoutId, WORKOUT_IDS, 'A'),
    battery: oneOf(raw.battery, BATTERY_LEVELS, 'full'),
    sessionExtended: raw.sessionExtended === true,
    targetWeightKg: Math.max(0.001, finiteNumber(raw.targetWeightKg, 20)),
    liftWeights: sanitizeLiftWeights(raw.liftWeights),
    completedSets,
    loadedPlatesPerSideKg: sanitizePlates(raw.loadedPlatesPerSideKg),
    restEndsAt,
    breatherEndsAt,
    restDurationMs:
      restDurationMsRaw > 0 ? restDurationMsRaw : REST_DURATION_MS,
    restCuePlayed,
    restCueScheduledFor,
    pendingStationShift: phase === 'stationShift' ? pendingStationShift : null,
    lastSetFeedback: sanitizeShortSetFeedback(raw.lastSetFeedback),
    lastSetUndo: sanitizeUndoRecord(raw.lastSetUndo, phase, completedSets),
    sessionEffort: sanitizeEffort(raw.sessionEffort),
    sessionNote: typeof raw.sessionNote === 'string' ? raw.sessionNote : '',
    safeBonusEnabled: raw.safeBonusEnabled === true,
  };
}

export interface RestExitPatch {
  phase: 'active';
  breatherEndsAt: null;
  restEndsAt: null;
  restDurationMs: number;
  restCuePlayed: false;
  restCueScheduledFor: null;
  lastSetFeedback: null;
  lastSetUndo: null;
  pendingStationShift: null;
}

/** Patch applied when rest ends (Skip rest, expiry, or resume catch-up). */
export function resolveRestExitPatch(): RestExitPatch {
  return {
    phase: 'active',
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    lastSetFeedback: null,
    lastSetUndo: null,
    pendingStationShift: null,
  };
}

export interface BreatherExitInput {
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  sessionExtended?: boolean;
  liftWeights: WorkingWeightsKg;
  completedSets: readonly CompletedSetRecord[];
  loadedPlatesPerSideKg: readonly number[];
}

export interface BreatherExitPatch {
  phase: 'active';
  breatherEndsAt: null;
  restEndsAt: null;
  restDurationMs: number;
  restCuePlayed: false;
  restCueScheduledFor: null;
  lastSetFeedback: null;
  lastSetUndo: null;
  pendingStationShift: null;
  loadedPlatesPerSideKg: number[];
}

/**
 * Leaving the breather (CTA, silent expiry, or resume catch-up) commits the
 * bar to Work set 1's target stack for an intra-lift breather, but keeps Lift
 * N's completed plates for the exercise transition rest card so Lift N+1's
 * first active set still shows the same physical diff.
 */
export function resolveBreatherExitPatch(
  input: BreatherExitInput,
  equipmentConfig: EquipmentConfig
): BreatherExitPatch {
  const plan = generateSessionPlan(
    input.programId,
    input.workoutId,
    input.sessionExtended ? 'full' : input.battery,
    planEquipmentOptions(equipmentConfig),
    input.liftWeights
  );
  const upcomingSet = getCurrentPlannedSet(
    plan,
    [...input.completedSets],
    input.liftWeights
  );
  const previousSet = input.completedSets[input.completedSets.length - 1];
  const isTransition = isExerciseTransition(previousSet, upcomingSet);
  const targetPlatesPerSideKg =
    isTransition || !upcomingSet
      ? [...input.loadedPlatesPerSideKg]
      : solvePlatesForWeight(
          resolveSetWeightKg(
            input.programId,
            input.liftWeights,
            equipmentConfig,
            upcomingSet
          ),
          input.loadedPlatesPerSideKg,
          upcomingSet.role,
          equipmentConfig
        );
  return {
    phase: 'active',
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    lastSetFeedback: null,
    lastSetUndo: null,
    pendingStationShift: null,
    loadedPlatesPerSideKg: targetPlatesPerSideKg,
  };
}

export interface ActiveSessionResumeState {
  phase: ActiveSessionPhase;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  sessionExtended: boolean;
  targetWeightKg: number;
  liftWeights: WorkingWeightsKg;
  completedSets: CompletedSetRecord[];
  loadedPlatesPerSideKg: number[];
  restEndsAt: number | null;
  breatherEndsAt: number | null;
  restDurationMs: number;
  restCuePlayed: boolean;
  restCueScheduledFor: number | null;
  pendingStationShift: PendingStationShift | null;
  lastSetFeedback: ShortSetFeedback | null;
  lastSetUndo: LastSetUndoRecord | null;
  sessionEffort: 'easy' | 'solid' | 'grind' | null;
  sessionNote: string;
  safeBonusEnabled: boolean;
}

export type ActiveSessionCatchUp =
  | 'none'
  | 'rest-expired'
  | 'breather-expired';

export interface ActiveSessionResumeResult {
  state: ActiveSessionResumeState;
  catchUp: ActiveSessionCatchUp;
  /**
   * True when a scheduled rest-cue notification already became due while the
   * app was closed/backgrounded; no retroactive in-app chime/haptic should play.
   */
  suppressedCue: boolean;
}

/**
 * Resolves a normalized snapshot into live session state at `now`. Expired
 * timer phases apply the same silent catch-up patches used on foreground
 * expiry (including plate-commit handoffs) without any chime or haptic.
 */
export function resolveActiveSessionResume(
  snapshot: PersistedActiveSession,
  now: number,
  equipmentConfig: EquipmentConfig
): ActiveSessionResumeResult {
  const state: ActiveSessionResumeState = {
    phase: snapshot.phase,
    programId: snapshot.programId,
    workoutId: snapshot.workoutId,
    battery: snapshot.battery,
    sessionExtended: snapshot.sessionExtended === true,
    targetWeightKg: snapshot.targetWeightKg,
    liftWeights: { ...snapshot.liftWeights },
    completedSets: snapshot.completedSets.map((set) => ({ ...set })),
    loadedPlatesPerSideKg: [...snapshot.loadedPlatesPerSideKg],
    restEndsAt: snapshot.restEndsAt,
    breatherEndsAt: snapshot.breatherEndsAt,
    restDurationMs: snapshot.restDurationMs,
    restCuePlayed: snapshot.restCuePlayed,
    restCueScheduledFor: snapshot.restCueScheduledFor,
    pendingStationShift: snapshot.pendingStationShift
      ? { ...snapshot.pendingStationShift }
      : null,
    lastSetFeedback: snapshot.lastSetFeedback
      ? { ...snapshot.lastSetFeedback }
      : null,
    lastSetUndo: snapshot.lastSetUndo
      ? {
          context: snapshot.lastSetUndo.context,
          set: { ...snapshot.lastSetUndo.set },
          previousLoadedPlatesPerSideKg: [
            ...snapshot.lastSetUndo.previousLoadedPlatesPerSideKg,
          ],
          liveProgressionDelta: snapshot.lastSetUndo.liveProgressionDelta
            ? { ...snapshot.lastSetUndo.liveProgressionDelta }
            : null,
        }
      : null,
    sessionEffort: snapshot.sessionEffort,
    sessionNote: snapshot.sessionNote,
    safeBonusEnabled: snapshot.safeBonusEnabled,
  };

  let catchUp: ActiveSessionCatchUp = 'none';
  let suppressedCue = false;

  if (state.phase === 'rest') {
    const restEndsAt = state.restEndsAt;
    if (restEndsAt === null || now >= restEndsAt) {
      Object.assign(state, resolveRestExitPatch());
      catchUp = 'rest-expired';
    } else {
      const remainingMs = restEndsAt - now;
      const targetAt = getRestCueTargetAt(restEndsAt);
      if (state.restCuePlayed) {
        state.restCueScheduledFor = null;
      } else if (remainingMs <= SINGLE_CUE_THRESHOLD_MS) {
        if (
          state.restCueScheduledFor === targetAt &&
          now >= state.restCueScheduledFor
        ) {
          // The local notification was the interval's single cue while the
          // app was closed/backgrounded; don't replay it in-app.
          state.restCuePlayed = true;
          state.restCueScheduledFor = null;
          suppressedCue = true;
        } else {
          state.restCueScheduledFor = null;
        }
      } else {
        // Let RestTimerScreen reschedule with the current cue mode.
        state.restCueScheduledFor = null;
      }
    }
  } else if (state.phase === 'breather') {
    if (state.breatherEndsAt === null || now >= state.breatherEndsAt) {
      Object.assign(
        state,
        resolveBreatherExitPatch(state, equipmentConfig)
      );
      catchUp = 'breather-expired';
    }
  } else if (state.phase === 'batteryChoice') {
    state.restEndsAt = null;
    state.breatherEndsAt = null;
    state.restCuePlayed = false;
    state.restCueScheduledFor = null;
    state.lastSetFeedback = null;
    state.lastSetUndo = null;
    state.pendingStationShift = null;
  } else {
    state.restEndsAt = null;
    state.breatherEndsAt = null;
    state.restCuePlayed = false;
    state.restCueScheduledFor = null;
    state.lastSetFeedback = null;
  }

  return { state, catchUp, suppressedCue };
}

export type SessionBackDecision =
  | { kind: 'none' }
  | { kind: 'exit-to-launch' }
  | { kind: 'pause-sheet' }
  | { kind: 'finish-session-complete' };

/**
 * Pure Android back-handling decision matrix:
 * - launch: no interception
 * - Screen 2 with 0 logged sets: exit straight to Launch (discard, no history)
 * - Screen 2 with >=1 set, breather, rest, station shift: Pause workout sheet
 * - Screen 5 (banked): match Done directly (flush effort/note, no guard sheet)
 */
export function resolveSessionBackDecision(
  state: Pick<{ phase: SmokePhase; completedSets: readonly CompletedSetRecord[] }, 'phase' | 'completedSets'>
): SessionBackDecision {
  switch (state.phase) {
    case 'launch':
      return { kind: 'none' };
    case 'banked':
      return { kind: 'finish-session-complete' };
    case 'active':
      return state.completedSets.length === 0
        ? { kind: 'exit-to-launch' }
        : { kind: 'pause-sheet' };
    case 'breather':
    case 'rest':
    case 'stationShift':
    case 'batteryChoice':
      return { kind: 'pause-sheet' };
  }
}

export function getUndoContextForPhase(
  phase: SmokePhase
): UndoableSetContext | null {
  if (phase === 'rest') {
    return 'rest';
  }
  if (phase === 'breather') {
    return 'breather';
  }
  if (phase === 'stationShift') {
    return 'stationShift';
  }
  return null;
}

/**
 * Returns the undoable record only when the current phase matches its
 * context and the logged set still matches the latest completed set. Prevents
 * stale or double-undo markers from popping an older set.
 */
export function selectUndoableSet(state: {
  phase: SmokePhase;
  completedSets: readonly CompletedSetRecord[];
  lastSetUndo: LastSetUndoRecord | null;
}): LastSetUndoRecord | null {
  const undo = state.lastSetUndo;
  if (!undo) {
    return null;
  }
  const expectedContext = getUndoContextForPhase(state.phase);
  if (!expectedContext || undo.context !== expectedContext) {
    return null;
  }
  const lastCompleted = state.completedSets[state.completedSets.length - 1];
  if (!completedMatchesUndo(lastCompleted, undo)) {
    return null;
  }
  return undo;
}

function completedMatchesUndo(
  completed: CompletedSetRecord | undefined,
  undo: LastSetUndoRecord
): boolean {
  return completedSetsMatch(completed, undo.set);
}
