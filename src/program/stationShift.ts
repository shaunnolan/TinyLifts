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
  { value: 'same-rack', label: 'Same Rack' },
  { value: 'separate-station', label: 'Separate Station' },
];

export function isStationEnvironment(
  value: unknown
): value is StationEnvironment {
  return value === 'same-rack' || value === 'separate-station';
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

function formatPlateWeights(plates: readonly number[]): string {
  const counts = new Map<number, number>();
  for (const plate of plates) {
    counts.set(plate, (counts.get(plate) ?? 0) + 1);
  }
  const parts = [...counts.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([weight, count]) =>
      count > 1
        ? `${formatWeightKg(weight)} kg × ${count}`
        : `${formatWeightKg(weight)} kg`
    );

  if (parts.length === 1) {
    return parts[0];
  }
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** e.g. [20, 5] -> "20 kg and 5 kg pairs", [20] -> "20 kg plate". */
export function describePlatesPerSide(plates: readonly number[]): string {
  if (plates.length === 0) {
    return 'no plates';
  }
  const weights = formatPlateWeights(plates);
  return plates.length === 1 ? `${weights} plate` : `${weights} pairs`;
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
      return 'Lower J-cups to #9, Safeties to #5';
    case 'overhead-press':
      return 'Set J-cups to #11, Safeties to #5';
    case 'barbell-row':
      return 'Set J-cups to #9, Safeties to #5';
    case 'squat':
      return 'Set J-cups to #12, Safeties to #7';
    default:
      return `Adjust J-cups and safeties for ${LIFT_NAMES[toLiftId]}`;
  }
}

function stationSetupInstruction(
  toLiftId: LiftId,
  environment: StationEnvironment
): string {
  const toName = LIFT_NAMES[toLiftId];
  if (toLiftId === 'bench-press') {
    return environment === 'same-rack'
      ? 'Roll flat bench into rack'
      : 'Move to Flat Bench station';
  }
  if (toLiftId === 'overhead-press') {
    return environment === 'same-rack'
      ? 'Clear flat bench from rack · set up for Overhead Press'
      : 'Move to Overhead Press station';
  }
  return environment === 'same-rack'
    ? `Stay at rack · set up for ${toName}`
    : `Move to ${toName} station`;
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
  const fromName = LIFT_NAMES[fromLiftId];
  const toName = LIFT_NAMES[toLiftId];
  const targetPlates = platePlan.targetPlatesPerSideKg;
  const achievedWeightKg = platePlan.achievedWeightKg;
  const targetIsEmpty = targetPlates.length === 0;
  const steps: StationShiftStep[] = [];

  if (scenario === 'weight-drop') {
    if (currentPlates.length > 0) {
      if (targetIsEmpty) {
        steps.push({
          id: 'unload',
          kind: 'unload',
          text: `Remove all plates: slide off ${describePlatesPerSide(
            currentPlates
          )} per side · return heavy plates to tree`,
        });
      } else {
        steps.push({
          id: 'unload',
          kind: 'unload',
          text: `Remove heavy plates: slide off ${describePlatesPerSide(
            platePlan.toRemove
          )} per side · return plates to tree`,
        });
      }
    } else {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: `Bar is already empty (${formatWeightKg(
          fromWeightKg
        )} kg) · no plates to remove`,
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
      text: stationSetupInstruction(toLiftId, environment),
    });

    if (targetIsEmpty) {
      steps.push({
        id: 'load',
        kind: 'load',
        text: `Bar stays empty (${formatWeightKg(
          achievedWeightKg
        )} kg) · ready for ${toName} (${nextReps} reps)`,
      });
    } else {
      const addText =
        platePlan.toAdd.length > 0
          ? `Add ${describePlatesPerSide(platePlan.toAdd)} per side`
          : `Keep ${describePlatesPerSide(platePlan.sharedPrefix)} on`;
      steps.push({
        id: 'load',
        kind: 'load',
        text: `${addText} · ${formatWeightKg(achievedWeightKg)} kg for ${toName}`,
      });
    }

    return steps;
  }

  if (scenario === 'floor-platform') {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: `Unload rack bar completely: remove ${describePlatesPerSide(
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
          ? `Move to floor platform by your rack for ${toName} · set up ground bar`
          : `Move to floor platform for ${toName} · set up ground bar`,
    });

    if (targetIsEmpty) {
      steps.push({
        id: 'target',
        kind: 'check',
        text: `Next target: ${toName} Empty Bar (${formatWeightKg(
          achievedWeightKg
        )} kg × ${nextReps}) · set up ground bar empty`,
      });
    } else {
      steps.push({
        id: 'target',
        kind: 'load',
        text: `Next target: ${toName} ${formatWeightKg(
          achievedWeightKg
        )} kg (${describeGroundBarPlates(targetPlates)} on ground bar)`,
      });
      steps.push({
        id: 'load',
        kind: 'load',
        text: `Load ground bar: add ${describePlatesPerSide(
          targetPlates
        )} per side (${formatWeightKg(achievedWeightKg)} kg total)`,
      });
    }

    return steps;
  }

  if (scenario === 'bench-to-overhead-press') {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: `Remove all plates: slide off ${describePlatesPerSide(
          currentPlates
        )} per side · strip bench bar to empty (${formatWeightKg(
          barWeightKg
        )} kg)`,
      });
    } else {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: `Bar is already empty (${formatWeightKg(
          barWeightKg
        )} kg) · no plates to remove`,
      });
    }

    steps.push({
      id: 'pins',
      kind: 'adjust',
      text: 'Raise J-cups to collarbone height (#11) · Safeties to #5',
    });
    steps.push({
      id: 'setup',
      kind: 'setup',
      text: stationSetupInstruction(toLiftId, environment),
    });

    if (targetIsEmpty) {
      steps.push({
        id: 'load',
        kind: 'load',
        text: `Bar stays empty (${formatWeightKg(
          achievedWeightKg
        )} kg) · ready for Overhead Press (${nextReps} reps)`,
      });
    } else {
      steps.push({
        id: 'load',
        kind: 'load',
        text: `Load ${describePlatesPerSide(
          targetPlates
        )} per side · ${formatWeightKg(achievedWeightKg)} kg for Overhead Press`,
      });
    }

    return steps;
  }

  // Direct transfer / re-use
  if (weightsMatch) {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'keep',
        kind: 'load',
        text: `Keep current plates on (${describePlatesPerSide(
          currentPlates
        )} per side) · weight stays ${formatWeightKg(fromWeightKg)} kg`,
      });
    } else {
      steps.push({
        id: 'keep',
        kind: 'load',
        text: `Keep bar as is (empty at ${formatWeightKg(
          fromWeightKg
        )} kg) · no plate changes`,
      });
    }
  } else {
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
    text: stationSetupInstruction(toLiftId, environment),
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

  const fromLiftName = LIFT_NAMES[input.fromLiftId];
  const toLiftName = LIFT_NAMES[input.toLiftId];
  const nextReps = input.nextReps ?? 5;
  const nextIsEmptyBar =
    nextPlates.length === 0 && toWeightKg <= barWeightKg + EPSILON;

  let directive: string;
  if (scenario === 'weight-drop') {
    directive = nextIsEmptyBar
      ? 'Drop weight down: Strip bar to empty'
      : `Drop weight down: Remove heavy plates for ${toLiftName}`;
  } else if (scenario === 'floor-platform') {
    directive = 'Transition to ground platform.';
  } else if (scenario === 'bench-to-overhead-press') {
    directive = 'Raise J-cups to collarbone height (#11). Empty bar setup.';
  } else {
    directive = weightsMatch
      ? 'Keep plates loaded (weight matches next target).'
      : `Adjust plates for ${toLiftName} and reuse your station.`;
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
    ? `Next: ${toLiftName} — Empty Bar (${formatWeightKg(
        achievedWeightKg
      )} kg × ${nextReps})`
    : `Next: ${toLiftName} — ${formatWeightKg(
        achievedWeightKg
      )} kg × ${nextReps} reps`;

  return {
    scenario,
    environment: input.environment,
    fromLiftId: input.fromLiftId,
    toLiftId: input.toLiftId,
    fromLiftName,
    toLiftName,
    fromWeightKg,
    toWeightKg: achievedWeightKg,
    header: `Station Shift: Moving from ${fromLiftName} to ${toLiftName}`,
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
