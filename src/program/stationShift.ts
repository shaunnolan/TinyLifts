import { LIFT_NAMES, LiftId } from './programEngine';
import {
  DEFAULT_BAR_WEIGHT_KG,
  PlateLoadPlan,
  formatWeightKg,
  roundPlateWeight,
  solvePlateLoading,
} from '../solver/plateSolver';

export type StationEnvironment = 'same-rack' | 'separate-station';

export const DEFAULT_STATION_ENVIRONMENT: StationEnvironment = 'same-rack';

export const STATION_ENVIRONMENT_OPTIONS: ReadonlyArray<{
  value: StationEnvironment;
  label: string;
}> = [
  { value: 'same-rack', label: 'Same rack' },
  { value: 'separate-station', label: 'Separate station' },
];

export function isStationEnvironment(
  value: unknown
): value is StationEnvironment {
  return value === 'same-rack' || value === 'separate-station';
}

/** e.g. "Bench Press" -> "Bench press", "Squat" -> "Squat". */
export function sentenceCaseLiftName(liftId: LiftId): string {
  return LIFT_NAMES[liftId]
    .split(' ')
    .map((word, index) =>
      index === 0 ? word : word.charAt(0).toLowerCase() + word.slice(1)
    )
    .join(' ');
}

export type StationShiftScenario =
  | 'weight-drop'
  | 'floor-platform'
  | 'direct-transfer'
  | 'bench-to-overhead-press';

export type StationShiftStepKind =
  | 'unload'
  | 'adjust'
  | 'setup'
  | 'load'
  | 'check';

export interface StationShiftStep {
  id: string;
  kind: StationShiftStepKind;
  text: string;
}

export interface StationShiftInput {
  fromLiftId: LiftId;
  toLiftId: LiftId;
  /** Total weight (bar + plates) loaded for the lift that just finished. */
  fromWeightKg: number;
  /** Plates loaded on one side, inside -> outside. Derived if omitted. */
  fromPlatesPerSideKg?: readonly number[];
  /** Target total weight for the next lift's first set. */
  toWeightKg: number;
  environment: StationEnvironment;
  barWeightKg?: number;
  availablePlatesKg?: readonly number[];
  /** Reps planned for the next lift's first set. Defaults to 5. */
  nextReps?: number;
}

export interface StationShiftPlan {
  scenario: StationShiftScenario;
  environment: StationEnvironment;
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromLiftName: string;
  toLiftName: string;
  fromWeightKg: number;
  toWeightKg: number;
  header: string;
  directive: string;
  steps: StationShiftStep[];
  nextReps: number;
  nextIsEmptyBar: boolean;
  statusLine: string;
  ctaLabel: string;
  currentPlatesPerSideKg: number[];
  nextPlatesPerSideKg: number[];
  platePlan: PlateLoadPlan;
}

const EPSILON = 1e-9;
const FLOOR_LIFT_IDS: ReadonlySet<LiftId> = new Set([
  'deadlift',
  'barbell-row',
  'power-clean',
]);

function lowercaseFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function stacksMatch(
  first: readonly number[],
  second: readonly number[]
): boolean {
  return (
    first.length === second.length &&
    first.every(
      (plate, index) => Math.abs(plate - second[index]) < EPSILON
    )
  );
}

function formatPlateWeights(
  plates: readonly number[],
  preserveOrder = false
): string {
  const counts = new Map<number, number>();
  for (const plate of plates) {
    counts.set(plate, (counts.get(plate) ?? 0) + 1);
  }
  const entries = [...counts.entries()];
  if (!preserveOrder) {
    entries.sort((a, b) => b[0] - a[0]);
  }
  const parts = entries.map(([weight, count]) =>
    count > 1
      ? `${formatWeightKg(weight)} kg × ${count}`
      : `${formatWeightKg(weight)} kg`
  );

  if (parts.length === 1) {
    return parts[0];
  }
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** e.g. [20, 5] -> "20 kg and 5 kg plates", [20] -> "20 kg plate". */
export function describePlatesPerSide(plates: readonly number[]): string {
  if (plates.length === 0) {
    return 'no plates';
  }
  const weights = formatPlateWeights(plates);
  return plates.length === 1 ? `${weights} plate` : `${weights} plates`;
}

/**
 * Describes an inside -> outside stack in physical removal order
 * (outermost first): e.g. [20, 5] -> "5 kg and 20 kg plates".
 */
export function describePlatesForUnload(
  platesInsideToOutside: readonly number[]
): string {
  if (platesInsideToOutside.length === 0) {
    return 'no plates';
  }
  const removalOrder = [...platesInsideToOutside].reverse();
  const weights = formatPlateWeights(removalOrder, true);
  return removalOrder.length === 1
    ? `${weights} plate`
    : `${weights} plates`;
}

function describeGroundBarPlates(plates: readonly number[]): string {
  if (plates.length === 0) {
    return 'empty bar';
  }
  if (plates.length === 1 && plates[0] >= 20) {
    return `${formatWeightKg(plates[0])} kg big plates`;
  }
  return `${formatPlateWeights(plates)} plates`;
}

function pinsInstruction(toLiftId: LiftId): string {
  switch (toLiftId) {
    case 'bench-press':
      return 'Lower J-cups to #9, safeties to #5';
    case 'overhead-press':
      return 'Set J-cups to #11, safeties to #5';
    case 'barbell-row':
      return 'Set J-cups to #9, safeties to #5';
    case 'squat':
      return 'Set J-cups to #12, safeties to #7';
    default:
      return `Adjust J-cups and safeties for ${lowercaseFirst(
        sentenceCaseLiftName(toLiftId)
      )}`;
  }
}

/**
 * Exercise-specific environment setup. Bench instructions appear only when the
 * transition actually involves Bench Press:
 * - moving TO Bench Press rolls the bench in (same rack);
 * - moving FROM Bench Press clears it (same rack only);
 * - Squat <-> Overhead Press clears standing space or moves to the press
 *   station, with no mention of a bench.
 */
function stationSetupInstruction(
  fromLiftId: LiftId,
  toLiftId: LiftId,
  environment: StationEnvironment
): string {
  const toName = sentenceCaseLiftName(toLiftId);

  if (toLiftId === 'bench-press') {
    return environment === 'same-rack'
      ? 'Roll flat bench into rack'
      : 'Move to bench station';
  }

  if (toLiftId === 'overhead-press') {
    if (environment === 'same-rack') {
      return fromLiftId === 'bench-press'
        ? 'Clear flat bench from rack'
        : 'Clear standing space inside rack';
    }
    return 'Move to press station';
  }

  if (fromLiftId === 'bench-press' && environment === 'same-rack') {
    return 'Clear flat bench from rack';
  }

  return environment === 'same-rack'
    ? `Stay at rack · set up for ${lowercaseFirst(toName)}`
    : `Move to ${lowercaseFirst(toName)} station`;
}

function classifyScenario(params: {
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromWeightKg: number;
  toWeightKg: number;
  barWeightKg: number;
  currentPlates: readonly number[];
  targetPlates: readonly number[];
}): StationShiftScenario {
  const {
    fromLiftId,
    toLiftId,
    fromWeightKg,
    toWeightKg,
    barWeightKg,
    currentPlates,
    targetPlates,
  } = params;

  if (fromLiftId === 'bench-press' && toLiftId === 'overhead-press') {
    return 'bench-to-overhead-press';
  }

  const weightsMatch =
    Math.abs(fromWeightKg - toWeightKg) < EPSILON &&
    stacksMatch(currentPlates, targetPlates);

  if (
    FLOOR_LIFT_IDS.has(toLiftId) &&
    !(toLiftId === 'barbell-row' && weightsMatch)
  ) {
    return 'floor-platform';
  }

  if (weightsMatch) {
    return 'direct-transfer';
  }

  if (toWeightKg <= barWeightKg || toWeightKg < fromWeightKg) {
    return 'weight-drop';
  }

  return 'direct-transfer';
}

function buildSteps(params: {
  scenario: StationShiftScenario;
  input: StationShiftInput;
  fromLiftId: LiftId;
  toLiftId: LiftId;
  barWeightKg: number;
  fromWeightKg: number;
  toWeightKg: number;
  currentPlates: readonly number[];
  platePlan: PlateLoadPlan;
  nextReps: number;
  weightsMatch: boolean;
}): StationShiftStep[] {
  const {
    scenario,
    fromLiftId,
    toLiftId,
    barWeightKg,
    fromWeightKg,
    currentPlates,
    platePlan,
    nextReps,
    weightsMatch,
  } = params;
  const environment = params.input.environment;
  const toName = sentenceCaseLiftName(toLiftId);
  const targetPlates = platePlan.targetPlatesPerSideKg;
  const achievedWeightKg = platePlan.achievedWeightKg;
  const targetIsEmpty = targetPlates.length === 0;
  const steps: StationShiftStep[] = [];

  if (scenario === 'weight-drop') {
    if (currentPlates.length > 0) {
      const platesToRemove = targetIsEmpty
        ? currentPlates
        : platePlan.toRemove.length > 0
          ? [...platePlan.toRemove].reverse()
          : currentPlates;
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: targetIsEmpty
          ? `Remove all plates: slide off the ${describePlatesForUnload(
              platesToRemove
            )} per side · return plates to tree`
          : `Remove heavy plates: slide off the ${describePlatesForUnload(
              platesToRemove
            )} per side · return plates to tree`,
      });
    }

    steps.push({
      id: 'pins',
      kind: 'adjust',
      text: pinsInstruction(toLiftId),
    });
    steps.push({
      id: 'setup',
      kind: 'setup',
      text: stationSetupInstruction(fromLiftId, toLiftId, environment),
    });

    // An empty-bar next target is confirmed by the Next summary card; skip a
    // redundant final Load card.
    if (!targetIsEmpty) {
      const addText =
        platePlan.toAdd.length > 0
          ? `Add ${describePlatesPerSide(platePlan.toAdd)} per side`
          : `Keep the ${describePlatesPerSide(
              platePlan.sharedPrefix
            )} per side`;
      steps.push({
        id: 'load',
        kind: 'load',
        text: `${addText} · ${formatWeightKg(
          achievedWeightKg
        )} kg for ${lowercaseFirst(toName)}`,
      });
    }

    return steps;
  }

  if (scenario === 'floor-platform') {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: `Unload rack bar completely: remove the ${describePlatesForUnload(
          currentPlates
        )} per side · leave station tidy`,
      });
    } else {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: `Unload rack bar completely · bar is already empty (${formatWeightKg(
          barWeightKg
        )} kg), leave station tidy`,
      });
    }

    steps.push({
      id: 'platform',
      kind: 'setup',
      text:
        environment === 'same-rack'
          ? `Move to floor platform by your rack for ${lowercaseFirst(
              toName
            )} · set up ground bar`
          : `Move to floor platform for ${lowercaseFirst(
              toName
            )} · set up ground bar`,
    });

    if (targetIsEmpty) {
      steps.push({
        id: 'target',
        kind: 'check',
        text: `Next target: ${toName} empty bar (${nextReps} reps × ${formatWeightKg(
          achievedWeightKg
        )} kg) · set up ground bar empty`,
      });
    } else {
      steps.push({
        id: 'target',
        kind: 'check',
        text: `Next target: ${toName} ${formatWeightKg(
          achievedWeightKg
        )} kg (${describeGroundBarPlates(targetPlates)} on ground bar)`,
      });
    }

    return steps;
  }

  if (scenario === 'bench-to-overhead-press') {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: `Remove all plates: slide off the ${describePlatesForUnload(
          currentPlates
        )} per side · strip bench bar to empty (${formatWeightKg(
          barWeightKg
        )} kg)`,
      });
    }

    steps.push({
      id: 'pins',
      kind: 'adjust',
      text: 'Raise J-cups to collarbone height (#11) · safeties to #5',
    });
    steps.push({
      id: 'setup',
      kind: 'setup',
      text: stationSetupInstruction(fromLiftId, toLiftId, environment),
    });

    if (!targetIsEmpty) {
      steps.push({
        id: 'load',
        kind: 'load',
        text: `Load the ${describePlatesPerSide(
          targetPlates
        )} per side · ${formatWeightKg(
          achievedWeightKg
        )} kg for ${lowercaseFirst(toName)}`,
      });
    }

    return steps;
  }

  // Direct transfer / re-use
  if (!weightsMatch) {
    steps.push({
      id: 'adjust-plates',
      kind: 'load',
      text: `Adjust plates: ${platePlan.instruction}`,
    });
  }

  steps.push({
    id: 'pins',
    kind: 'adjust',
    text: pinsInstruction(toLiftId),
  });
  steps.push({
    id: 'setup',
    kind: 'setup',
    text: stationSetupInstruction(fromLiftId, toLiftId, environment),
  });

  return steps;
}

export function buildStationShiftPlan(
  input: StationShiftInput
): StationShiftPlan {
  const barWeightKg = roundPlateWeight(
    input.barWeightKg ?? DEFAULT_BAR_WEIGHT_KG
  );
  const fromWeightKg = roundPlateWeight(
    Number.isFinite(input.fromWeightKg)
      ? input.fromWeightKg
      : barWeightKg
  );
  const toWeightKg = roundPlateWeight(
    Number.isFinite(input.toWeightKg) ? input.toWeightKg : barWeightKg
  );
  const currentPlates =
    input.fromPlatesPerSideKg !== undefined
      ? [...input.fromPlatesPerSideKg]
      : solvePlateLoading({
          targetWeightKg: fromWeightKg,
          barWeightKg,
          availablePlatesKg: input.availablePlatesKg,
          mode: 'workset',
        }).targetPlatesPerSideKg;

  const platePlan = solvePlateLoading({
    targetWeightKg: toWeightKg,
    barWeightKg,
    availablePlatesKg: input.availablePlatesKg,
    currentPlatesPerSideKg: currentPlates,
    mode: 'workset',
  });

  const normalizedCurrent = platePlan.currentPlatesPerSideKg;
  const nextPlates = platePlan.targetPlatesPerSideKg;
  const weightsMatch =
    Math.abs(fromWeightKg - toWeightKg) < EPSILON &&
    stacksMatch(normalizedCurrent, nextPlates);

  const scenario = classifyScenario({
    fromLiftId: input.fromLiftId,
    toLiftId: input.toLiftId,
    fromWeightKg,
    toWeightKg,
    barWeightKg,
    currentPlates: normalizedCurrent,
    targetPlates: nextPlates,
  });

  const fromLiftName = sentenceCaseLiftName(input.fromLiftId);
  const toLiftName = sentenceCaseLiftName(input.toLiftId);
  const nextReps = input.nextReps ?? 5;
  const nextIsEmptyBar =
    nextPlates.length === 0 && toWeightKg <= barWeightKg + EPSILON;

  let directive: string;
  if (scenario === 'weight-drop') {
    directive = nextIsEmptyBar
      ? 'Drop weight down: Strip bar to empty'
      : `Drop weight down: Remove heavy plates for ${lowercaseFirst(
          toLiftName
        )}`;
  } else if (scenario === 'floor-platform') {
    directive = 'Transition to ground platform.';
  } else if (scenario === 'bench-to-overhead-press') {
    directive = 'Raise J-cups to collarbone height (#11). Empty bar setup.';
  } else {
    directive = weightsMatch
      ? 'Keep plates loaded (weight matches next target).'
      : `Adjust plates for ${lowercaseFirst(
          toLiftName
        )} and reuse your station.`;
  }

  const steps = buildSteps({
    scenario,
    input,
    fromLiftId: input.fromLiftId,
    toLiftId: input.toLiftId,
    barWeightKg,
    fromWeightKg,
    toWeightKg,
    currentPlates: normalizedCurrent,
    platePlan,
    nextReps,
    weightsMatch,
  });

  const achievedWeightKg = platePlan.achievedWeightKg;
  const statusLine = nextIsEmptyBar
    ? `Next: ${toLiftName} — Empty bar (${nextReps} reps × ${formatWeightKg(
        achievedWeightKg
      )} kg)`
    : `Next: ${toLiftName} — ${nextReps} reps × ${formatWeightKg(
        achievedWeightKg
      )} kg`;

  return {
    scenario,
    environment: input.environment,
    fromLiftId: input.fromLiftId,
    toLiftId: input.toLiftId,
    fromLiftName,
    toLiftName,
    fromWeightKg,
    toWeightKg: achievedWeightKg,
    header: `Moving from ${fromLiftName} to ${toLiftName}`,
    directive,
    steps,
    nextReps,
    nextIsEmptyBar,
    statusLine,
    ctaLabel: `Continue to ${toLiftName}`,
    currentPlatesPerSideKg: normalizedCurrent,
    nextPlatesPerSideKg: nextPlates,
    platePlan,
  };
}
