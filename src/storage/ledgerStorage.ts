import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BankedSessionLog,
  EffortLevel,
  EMPTY_LIFETIME_LEDGER,
  LifetimeBankLedger,
  MAX_SESSION_HISTORY,
} from '../ledger/ledgerMath';
import { normalizeAffirmationIndex } from '../ledger/dopamineSnacks';
import {
  BatteryLevel,
  CompletedSetRecord,
  ProgramId,
  WorkoutId,
} from '../program/programEngine';
import {
  sanitizeLiftLogEntry,
  type LiftLogEntry,
} from '../program/progression';

export const LIFETIME_LEDGER_STORAGE_KEY = 'tiny-lifts/lifetime-bank/v1';

const EFFORT_LEVELS: readonly EffortLevel[] = ['easy', 'solid', 'grind'];
const BATTERY_LEVELS: readonly BatteryLevel[] = ['low', 'half', 'full'];
const PROGRESSION_OUTCOMES: readonly NonNullable<
  CompletedSetRecord['outcome']
>[] = ['complete', 'shortfall', 'deload_triggered'];
const PROGRAM_IDS: readonly ProgramId[] = ['stronglifts-5x5', 'starting-strength'];
const WORKOUT_IDS: readonly WorkoutId[] = ['A', 'B'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function sanitizeCompletedSet(value: unknown): CompletedSetRecord | null {
  if (!isRecord(value)) {
    return null;
  }
  const role = value.role === 'warmup' ? 'warmup' : value.role === 'work' ? 'work' : null;
  if (!role) {
    return null;
  }
  const record: CompletedSetRecord = {
    liftId: (typeof value.liftId === 'string'
      ? value.liftId
      : 'squat') as CompletedSetRecord['liftId'],
    role,
    ordinal: Math.max(1, Math.round(finiteNumber(value.ordinal, 1))),
    reps: Math.max(0, Math.round(finiteNumber(value.reps, 0))),
  };
  if (typeof value.targetReps === 'number' && value.targetReps > 0) {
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
  if (
    typeof value.batteryMode === 'string' &&
    (BATTERY_LEVELS as readonly string[]).includes(value.batteryMode)
  ) {
    record.batteryMode = value.batteryMode as BatteryLevel;
  }
  if (
    typeof value.outcome === 'string' &&
    (PROGRESSION_OUTCOMES as readonly string[]).includes(value.outcome)
  ) {
    record.outcome = value.outcome as CompletedSetRecord['outcome'];
  }
  return record;
}

function sanitizeEffort(value: unknown): EffortLevel | null {
  return typeof value === 'string' &&
    (EFFORT_LEVELS as readonly string[]).includes(value)
    ? (value as EffortLevel)
    : null;
}

/**
 * Defensive session parse. Legacy optional fields such as the retired
 * `safeBonus` flag are ignored silently rather than rejecting the payload.
 */
function sanitizeSession(value: unknown): BankedSessionLog | null {
  if (!isRecord(value)) {
    return null;
  }
  const completedSets = Array.isArray(value.completedSets)
    ? value.completedSets
        .map(sanitizeCompletedSet)
        .filter((set): set is CompletedSetRecord => set !== null)
    : [];
  const liftLogs = Array.isArray(value.liftLogs)
    ? value.liftLogs
        .map(sanitizeLiftLogEntry)
        .filter((entry): entry is LiftLogEntry => entry !== null)
    : undefined;

  const affirmationIndex = normalizeAffirmationIndex(value.affirmationIndex);

  const session: BankedSessionLog = {
    id: typeof value.id === 'string' ? value.id : 'session',
    programId: oneOf(value.programId, PROGRAM_IDS, 'stronglifts-5x5'),
    workoutId: oneOf(value.workoutId, WORKOUT_IDS, 'A'),
    battery: oneOf(value.battery, BATTERY_LEVELS, 'full'),
    completedSets,
    addedKg: Math.max(0, finiteNumber(value.addedKg)),
    effort: sanitizeEffort(value.effort),
    note: typeof value.note === 'string' ? value.note : '',
    ...(affirmationIndex !== null ? { affirmationIndex } : {}),
    nextUpWorkoutId: oneOf(value.nextUpWorkoutId, WORKOUT_IDS, 'B'),
    nextUpLabel: typeof value.nextUpLabel === 'string' ? value.nextUpLabel : '',
    bankedAt: typeof value.bankedAt === 'string' ? value.bankedAt : '',
  };
  if (liftLogs !== undefined) {
    session.liftLogs = liftLogs;
  }
  return session;
}

/** Defensive parse so a corrupt or old payload can never crash app launch. */
export function normalizeLifetimeLedger(value: unknown): LifetimeBankLedger {
  if (!isRecord(value)) {
    return { ...EMPTY_LIFETIME_LEDGER };
  }

  const sessionHistory = Array.isArray(value.sessionHistory)
    ? value.sessionHistory
        .map(sanitizeSession)
        .filter((session): session is BankedSessionLog => session !== null)
        .slice(-MAX_SESSION_HISTORY)
    : [];
  const lastSession =
    sanitizeSession(value.lastSession) ??
    sessionHistory[sessionHistory.length - 1] ??
    null;

  return {
    lifetimeBankKg: Math.max(0, finiteNumber(value.lifetimeBankKg)),
    sessionsBanked: Math.max(0, Math.round(finiteNumber(value.sessionsBanked))),
    lastSession,
    sessionHistory,
    feedbackMuted: value.feedbackMuted === true,
  };
}

export async function loadLifetimeLedger(): Promise<LifetimeBankLedger | null> {
  try {
    const raw = await AsyncStorage.getItem(LIFETIME_LEDGER_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return normalizeLifetimeLedger(JSON.parse(raw));
  } catch {
    return null;
  }
}

let writeQueue: Promise<void> = Promise.resolve();

/** Writes are serialized so quick effort/note taps cannot land out of order. */
export function saveLifetimeLedger(ledger: LifetimeBankLedger): Promise<void> {
  const payload = JSON.stringify(ledger);
  writeQueue = writeQueue
    .then(() => AsyncStorage.setItem(LIFETIME_LEDGER_STORAGE_KEY, payload))
    .catch(() => {
      // Persistence is a convenience, never a gate on the workout flow.
    });
  return writeQueue;
}

/** Test/helper hook that resolves once every queued ledger write has landed. */
export function flushLedgerPersistence(): Promise<void> {
  return writeQueue;
}

export async function clearLifetimeLedgerStorage(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LIFETIME_LEDGER_STORAGE_KEY);
  } catch {
    // Ignore storage failures during reset.
  }
}
