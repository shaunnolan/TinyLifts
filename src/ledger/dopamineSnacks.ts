import { DOPAMINE_SNACKS, SESSION_AFFIRMATIONS } from '../copy/ledgerCopy';

export { DOPAMINE_SNACKS, SESSION_AFFIRMATIONS };

export type DopamineSnack = (typeof DOPAMINE_SNACKS)[number];
export type AffirmationQuote = DopamineSnack;

export interface AffirmationSessionLike {
  id?: string;
  affirmationIndex?: number;
}

const MAX_RANDOM = 0.999999;

function normalizedRandom(random: () => number): number {
  const raw = random();
  return Number.isFinite(raw)
    ? Math.min(Math.max(raw, 0), MAX_RANDOM)
    : 0;
}

/**
 * Validates a persisted or supplied affirmation index against the current
 * pool. Missing, non-integer, non-finite, or out-of-range values return null
 * so legacy/corrupt records fall back safely instead of crashing.
 */
export function normalizeAffirmationIndex(value: unknown): number | null {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < 0 ||
    value >= DOPAMINE_SNACKS.length
  ) {
    return null;
  }
  return value;
}

/**
 * Pick an affirmation index with an injectable RNG. When `previousIndex` is a
 * valid pool index, the selection is drawn from the remaining
 * `poolLength - 1` entries so consecutive banked sessions never repeat.
 * Null/missing/invalid previous indices use the full pool; pools of length 0
 * or 1 safely return index 0.
 */
export function selectAffirmationIndex(
  random: () => number = Math.random,
  previousIndex?: number | null,
  poolLength: number = DOPAMINE_SNACKS.length
): number {
  const safePoolLength = Number.isFinite(poolLength)
    ? Math.max(0, Math.floor(poolLength))
    : 0;
  if (safePoolLength <= 1) {
    return 0;
  }

  const previous =
    typeof previousIndex === 'number' &&
    Number.isInteger(previousIndex) &&
    previousIndex >= 0 &&
    previousIndex < safePoolLength
      ? previousIndex
      : null;
  const candidateCount =
    previous === null ? safePoolLength : safePoolLength - 1;
  const normalized = normalizedRandom(random);
  let offset = Math.floor(normalized * candidateCount);
  if (!Number.isFinite(offset) || offset < 0) {
    offset = 0;
  } else if (offset >= candidateCount) {
    offset = candidateCount - 1;
  }
  return previous !== null && offset >= previous ? offset + 1 : offset;
}

/**
 * Resolve the index stored on a newly committed (or backfilled legacy)
 * session. A valid preferred index is kept unless it would repeat the
 * previous banked session; otherwise choose with the injectable RNG.
 */
export function selectSessionAffirmationIndex(
  options: {
    previousIndex?: number | null;
    preferredIndex?: number | null;
    random?: () => number;
  } = {}
): number {
  const previousIndex = normalizeAffirmationIndex(options.previousIndex);
  const preferredIndex = normalizeAffirmationIndex(options.preferredIndex);
  const random = options.random ?? Math.random;

  if (preferredIndex !== null) {
    if (
      previousIndex !== null &&
      preferredIndex === previousIndex &&
      DOPAMINE_SNACKS.length > 1
    ) {
      return (preferredIndex + 1) % DOPAMINE_SNACKS.length;
    }
    return preferredIndex;
  }

  return selectAffirmationIndex(random, previousIndex);
}

/**
 * Immediately preceding banked session's valid quote index, skipping the
 * current session id when it is already present in history.
 */
export function previousAffirmationIndex(
  sessions: readonly AffirmationSessionLike[],
  currentSessionId?: string | null
): number | null {
  for (let index = sessions.length - 1; index >= 0; index -= 1) {
    const session = sessions[index];
    if (currentSessionId && session.id === currentSessionId) {
      continue;
    }
    return normalizeAffirmationIndex(session.affirmationIndex);
  }
  return null;
}

export function affirmationAtIndex(
  index: number | null | undefined
): DopamineSnack {
  const normalized = normalizeAffirmationIndex(index);
  return DOPAMINE_SNACKS[normalized ?? 0];
}

/** Pick a snack from the pool using an injectable RNG for deterministic tests. */
export function pickDopamineSnack(
  random: () => number = Math.random,
  previousIndex?: number | null
): DopamineSnack {
  return DOPAMINE_SNACKS[selectAffirmationIndex(random, previousIndex)];
}
