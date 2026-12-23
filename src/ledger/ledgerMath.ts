import {
  BATTERY_META,
  BatteryLevel,
  CompletedSetRecord,
  generateSessionPlan,
  LiftId,
  LIFT_NAMES,
  nextWorkoutId,
  PROGRAMS,
  ProgramId,
  WorkoutId,
} from '../program/programEngine';
import {
  CARRYOVER_COPY,
  EFFORT_COPY,
  HERO_SUMMARY_COPY,
  VAULT_COPY,
} from '../copy/ledgerCopy';
import {
  formatNextUpLabel,
  sentenceCaseLiftName as sentenceCaseLiftNameFromCopy,
} from '../copy/format';
import {
  DEFAULT_BAR_WEIGHT_KG,
  formatWeightKg,
  roundPlateWeight,
} from '../solver/plateSolver';

export type EffortLevel = 'easy' | 'solid' | 'grind';

export const EFFORT_OPTIONS: ReadonlyArray<{
  id: EffortLevel;
  label: string;
}> = [
  { id: 'easy', label: EFFORT_COPY.easy },
  { id: 'solid', label: EFFORT_COPY.solid },
  { id: 'grind', label: EFFORT_COPY.grind },
];

/** No effort chip is pre-selected; effort is only stored when tapped. */
export const DEFAULT_EFFORT_LEVEL: EffortLevel | null = null;

export function effortLabel(effort: EffortLevel): string {
  return EFFORT_OPTIONS.find((option) => option.id === effort)?.label ?? effort;
}

export function formatCarryoverSummary(
  effort: EffortLevel | null,
  note: string
): string {
  const trimmed = note.trim();
  if (!effort && !trimmed) {
    return '';
  }
  if (!effort) {
    return `${CARRYOVER_COPY.prefix} ${CARRYOVER_COPY.quote}${trimmed}${CARRYOVER_COPY.quote}`;
  }
  return trimmed
    ? `${CARRYOVER_COPY.prefix} ${effortLabel(effort)}${CARRYOVER_COPY.effortSeparator}${CARRYOVER_COPY.quote}${trimmed}${CARRYOVER_COPY.quote}`
    : `${CARRYOVER_COPY.prefix} ${effortLabel(effort)}`;
}

export interface BankedSessionLog {
  id: string;
  programId: ProgramId;
  workoutId: WorkoutId;
  battery: BatteryLevel;
  completedSets: CompletedSetRecord[];
  addedKg: number;
  effort: EffortLevel | null;
  note: string;
  safeBonus: boolean;
  nextUpWorkoutId: WorkoutId;
  nextUpLabel: string;
  bankedAt: string;
}

export interface LifetimeBankLedger {
  lifetimeBankKg: number;
  sessionsBanked: number;
  lastSession: BankedSessionLog | null;
  sessionHistory: BankedSessionLog[];
  feedbackMuted: boolean;
}

export const EMPTY_LIFETIME_LEDGER: LifetimeBankLedger = {
  lifetimeBankKg: 0,
  sessionsBanked: 0,
  lastSession: null,
  sessionHistory: [],
  feedbackMuted: false,
};

export const MAX_SESSION_HISTORY = 50;

/**
 * Effective load for a completed set. Prefer the actual weight logged for the
 * set (including each warm-up ramp step). Legacy records without a per-set
 * weight fall back to bar weight for warm-ups and the session target weight
 * for work sets.
 */
export function effectiveSetWeightKg(
  set: Pick<CompletedSetRecord, 'role'> & { targetWeightKg?: number },
  targetWeightKg: number,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): number {
  if (
    typeof set.targetWeightKg === 'number' &&
    Number.isFinite(set.targetWeightKg)
  ) {
    return set.targetWeightKg;
  }
  return set.role === 'warmup' ? barWeightKg : targetWeightKg;
}

/**
 * Additive lifetime ledger formula: sum of (reps × effective weight) across
 * every actually completed set, including warm-ups at their actual logged
 * loads (so every rep moved counts, even on warm-up-only exits).
 */
export function computeBankedKg(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): number {
  const total = completedSets.reduce((sum, set) => {
    const weightKg = effectiveSetWeightKg(set, targetWeightKg, barWeightKg);
    return sum + set.reps * weightKg;
  }, 0);
  return roundPlateWeight(total);
}

export interface NextUpSummary {
  workoutId: WorkoutId;
  liftName: string;
  weightKg: number;
  reps: number;
  label: string;
}

/** e.g. "Bench Press" -> "Bench press". */
export function sentenceCaseLiftName(liftId: LiftId): string {
  return sentenceCaseLiftNameFromCopy(liftId);
}

/**
 * Forward Momentum Bridge: banking any session advances to the next scheduled
 * workout, so the bridge previews that upcoming workout and its first lift.
 */
export function buildNextUp(
  programId: ProgramId,
  workoutId: WorkoutId,
  _completedSets?: readonly CompletedSetRecord[],
  _battery?: BatteryLevel
): NextUpSummary {
  const nextId = nextWorkoutId(workoutId);
  const nextWorkout = PROGRAMS[programId].workouts[nextId];
  const firstExercise = nextWorkout[0];
  const liftId = firstExercise?.liftId ?? 'squat';
  const liftName = sentenceCaseLiftName(liftId);
  const reps = firstExercise?.reps ?? 5;
  const weightKg = DEFAULT_BAR_WEIGHT_KG;

  return {
    workoutId: nextId,
    liftName,
    weightKg,
    reps,
    label: formatNextUpLabel({
      workoutId: nextId,
      liftName,
      reps,
      weightKg,
    }),
  };
}

export function sessionPrimaryLiftName(
  programId: ProgramId,
  workoutId: WorkoutId,
  battery: BatteryLevel,
  completedSets: readonly CompletedSetRecord[]
): string {
  const plan = generateSessionPlan(programId, workoutId, battery);
  const firstCompleted = completedSets[0];
  if (firstCompleted) {
    return sentenceCaseLiftName(firstCompleted.liftId);
  }
  return plan.exercises[0]?.name ?? LIFT_NAMES.squat;
}

export function formatVaultSessionLabel(
  liftName: string,
  battery: BatteryLevel
): string {
  return `${liftName}${VAULT_COPY.sessionSeparator}${
    BATTERY_META[battery].label
  } ${VAULT_COPY.sessionSuffix}`;
}

export function formatVaultDetails(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number,
  barWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): string {
  const workSets = completedSets.filter((set) => set.role === 'work').length;
  const warmupSets = completedSets.filter(
    (set) => set.role === 'warmup'
  ).length;
  const parts: string[] = [];

  if (workSets > 0) {
    parts.push(
      `${workSets} ${
        workSets === 1 ? VAULT_COPY.topSetSingular : VAULT_COPY.topSetPlural
      } ${VAULT_COPY.topSetOf} ${formatWeightKg(
        targetWeightKg
      )} ${VAULT_COPY.weightUnit}`
    );
  }
  if (warmupSets > 0) {
    parts.push(
      `${formatWeightKg(barWeightKg)} ${VAULT_COPY.weightUnit} ${
        VAULT_COPY.warmupLabel
      }`
    );
  }
  if (parts.length === 0) {
    parts.push(
      `${completedSets.length} ${
        completedSets.length === 1
          ? VAULT_COPY.loggedSetSingular
          : VAULT_COPY.loggedSetPlural
      }`
    );
  }
  return parts.join(VAULT_COPY.detailSeparator);
}

export function totalCompletedReps(
  completedSets: readonly CompletedSetRecord[]
): number {
  return completedSets.reduce((sum, set) => sum + set.reps, 0);
}

export interface HeroLiftRow {
  liftId: LiftId;
  liftName: string;
  summary: string;
}

function formatHeroWeightKg(weightKg: number): string {
  return `${formatWeightKg(weightKg)} ${HERO_SUMMARY_COPY.weightUnit}`;
}

function formatRepsCount(totalReps: number): string {
  return `${totalReps} ${
    totalReps === 1
      ? HERO_SUMMARY_COPY.repSingular
      : HERO_SUMMARY_COPY.repPlural
  }`;
}

/**
 * Work-set-only summary for one lift. Warm-up sets never contribute counts,
 * reps, or displayed working weights:
 * - Uniform work reps & weight: "3 × 5 @ 70 kg" / "1 × 5 @ 70 kg"
 * - Uneven work reps at one weight: "5, 5, 4 @ 70 kg"
 * - Work sets at different weights: "3 sets · 14 reps @ top 75 kg"
 * - No logged work sets: "2 warm-up sets · 10 reps" / "1 warm-up set · 5 reps"
 */
function formatHeroLiftSummary(
  sets: readonly CompletedSetRecord[],
  targetWeightKg: number
): string {
  const workSets = sets.filter((set) => set.role === 'work');
  if (workSets.length === 0) {
    const warmupSets = sets.filter((set) => set.role === 'warmup');
    const totalReps = warmupSets.reduce((sum, set) => sum + set.reps, 0);
    return `${warmupSets.length} ${
      warmupSets.length === 1
        ? HERO_SUMMARY_COPY.warmupSetSingular
        : HERO_SUMMARY_COPY.warmupSetPlural
    }${HERO_SUMMARY_COPY.setsSeparator}${formatRepsCount(totalReps)}`;
  }

  const workWeights = workSets.map((set) =>
    effectiveSetWeightKg(set, targetWeightKg)
  );
  const firstWeight = workWeights[0];
  const uniformWeight = workWeights.every(
    (weightKg) => Math.abs(weightKg - firstWeight) < 1e-9
  );

  if (!uniformWeight) {
    const topWeight = Math.max(...workWeights);
    const totalReps = workSets.reduce((sum, set) => sum + set.reps, 0);
    return `${workSets.length} ${HERO_SUMMARY_COPY.setsWord}${
      HERO_SUMMARY_COPY.setsSeparator
    }${formatRepsCount(totalReps)}${HERO_SUMMARY_COPY.atSeparator}${
      HERO_SUMMARY_COPY.topPrefix
    } ${formatHeroWeightKg(topWeight)}`;
  }

  const repsList = workSets.map((set) => set.reps);
  const uniformReps = repsList.every((reps) => reps === repsList[0]);
  if (uniformReps) {
    return `${workSets.length}${HERO_SUMMARY_COPY.timesSeparator}${
      repsList[0]
    }${HERO_SUMMARY_COPY.atSeparator}${formatHeroWeightKg(firstWeight)}`;
  }
  return `${repsList.join(HERO_SUMMARY_COPY.repsSeparator)}${
    HERO_SUMMARY_COPY.atSeparator
  }${formatHeroWeightKg(firstWeight)}`;
}

/**
 * One summary row per lift in first-logged order, with work-set-only summaries
 * (warm-ups are excluded from counts/weights and only surface as a fallback
 * for lifts with zero logged work sets).
 */
export function buildHeroLiftRows(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): HeroLiftRow[] {
  const setsByLift = new Map<LiftId, CompletedSetRecord[]>();
  for (const set of completedSets) {
    const existing = setsByLift.get(set.liftId);
    if (existing) {
      existing.push(set);
    } else {
      setsByLift.set(set.liftId, [set]);
    }
  }

  return [...setsByLift.entries()].map(([liftId, sets]) => ({
    liftId,
    liftName: sentenceCaseLiftName(liftId),
    summary: formatHeroLiftSummary(sets, targetWeightKg),
  }));
}

export interface TopLiftSummary {
  liftId: LiftId;
  /** Sentence case, e.g. "Squat", "Overhead press". */
  liftName: string;
  /** Effective weight for display in the medallion. */
  weightKg: number;
  isPersonalRecord: boolean;
}

function pickHeaviestSet(
  sets: readonly CompletedSetRecord[],
  targetWeightKg: number
): { set: CompletedSetRecord; weightKg: number } {
  let bestSet = sets[0];
  let bestWeightKg = effectiveSetWeightKg(bestSet, targetWeightKg);
  for (let index = 1; index < sets.length; index += 1) {
    const candidate = sets[index];
    const candidateWeightKg = effectiveSetWeightKg(candidate, targetWeightKg);
    if (candidateWeightKg > bestWeightKg + 1e-9) {
      bestSet = candidate;
      bestWeightKg = candidateWeightKg;
    }
  }
  return { set: bestSet, weightKg: bestWeightKg };
}

/**
 * Medallion top-lift summary for the session. Work sets take priority; a
 * warm-up-only early exit falls back to the heaviest logged set without a PR
 * flag. For work-set sessions, PR status compares the top work weight for its
 * lift against the best previous work set for that same lift (warm-ups ignored).
 */
export function buildTopLiftSummary(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number = DEFAULT_BAR_WEIGHT_KG,
  previousSessions: readonly BankedSessionLog[] = []
): TopLiftSummary | null {
  if (completedSets.length === 0) {
    return null;
  }

  const workSets = completedSets.filter((set) => set.role === 'work');
  if (workSets.length === 0) {
    const topSet = pickHeaviestSet(completedSets, targetWeightKg);
    return {
      liftId: topSet.set.liftId,
      liftName: sentenceCaseLiftName(topSet.set.liftId),
      weightKg: topSet.weightKg,
      isPersonalRecord: false,
    };
  }

  const topWorkSet = pickHeaviestSet(workSets, targetWeightKg);
  let previousBestWeightKg: number | null = null;
  for (const session of previousSessions) {
    for (const previousSet of session.completedSets) {
      if (
        previousSet.role !== 'work' ||
        previousSet.liftId !== topWorkSet.set.liftId
      ) {
        continue;
      }
      const previousWeightKg = effectiveSetWeightKg(
        previousSet,
        targetWeightKg
      );
      if (
        previousBestWeightKg === null ||
        previousWeightKg > previousBestWeightKg
      ) {
        previousBestWeightKg = previousWeightKg;
      }
    }
  }

  const isPersonalRecord =
    previousBestWeightKg === null ||
    topWorkSet.weightKg > previousBestWeightKg + 1e-9;

  return {
    liftId: topWorkSet.set.liftId,
    liftName: sentenceCaseLiftName(topWorkSet.set.liftId),
    weightKg: topWorkSet.weightKg,
    isPersonalRecord,
  };
}

/**
 * Legacy single-string hero summary kept for compatibility. The Screen 5 card
 * renders `buildHeroLiftRows` as stacked two-column rows instead.
 */
export function formatHeroSessionSummary(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number = DEFAULT_BAR_WEIGHT_KG
): string {
  const rows = buildHeroLiftRows(completedSets, targetWeightKg);
  if (rows.length === 0) {
    return HERO_SUMMARY_COPY.empty;
  }
  if (rows.length === 1) {
    return `${rows[0].liftName}${HERO_SUMMARY_COPY.liftSeparator}${rows[0].summary}`;
  }
  return rows
    .map((row) => `${row.liftName} ${row.summary}`)
    .join(HERO_SUMMARY_COPY.multiLiftSeparator);
}

export { formatSessionCount } from '../copy/format';
