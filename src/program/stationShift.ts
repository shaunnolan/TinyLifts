import { LiftId } from './programEngine';
import {
  DEFAULT_BAR_WEIGHT_KG,
  PlateLoadPlan,
  roundPlateWeight,
  solvePlateLoading,
} from '../solver/plateSolver';
import {
  formatStationCtaLabel,
  formatStationShiftHeader,
  formatStationStatusLine,
  sentenceCaseLiftName as formatSentenceCaseLiftName,
} from '../copy/format';
import {
  describeGroundBarPlates,
  describePlatesForUnload,
  describePlatesPerSide,
  STATION_SHIFT_COPY,
} from '../copy/stationShiftCopy';

export { describePlatesForUnload, describePlatesPerSide };

export type StationEnvironment = 'same-rack' | 'separate-station';

export const DEFAULT_STATION_ENVIRONMENT: StationEnvironment = 'same-rack';

export const STATION_ENVIRONMENT_OPTIONS: ReadonlyArray<{
  value: StationEnvironment;
  label: string;
}> = [
  { value: 'same-rack', label: STATION_SHIFT_COPY.environment.sameRack },
  {
    value: 'separate-station',
    label: STATION_SHIFT_COPY.environment.separateStation,
  },
];

export function isStationEnvironment(
  value: unknown
): value is StationEnvironment {
  return value === 'same-rack' || value === 'separate-station';
}

/** e.g. "Bench Press" -> "Bench press", "Squat" -> "Squat". */
export function sentenceCaseLiftName(liftId: LiftId): string {
  return formatSentenceCaseLiftName(liftId);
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

function pinsInstruction(toLiftId: LiftId): string {
  switch (toLiftId) {
    case 'bench-press':
      return STATION_SHIFT_COPY.pins.benchPress;
    case 'overhead-press':
      return STATION_SHIFT_COPY.pins.overheadPress;
    case 'barbell-row':
      return STATION_SHIFT_COPY.pins.barbellRow;
    case 'squat':
      return STATION_SHIFT_COPY.pins.squat;
    default:
      return STATION_SHIFT_COPY.pins.generic(
        lowercaseFirst(sentenceCaseLiftName(toLiftId))
      );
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
      ? STATION_SHIFT_COPY.setup.rollBenchIntoRack
      : STATION_SHIFT_COPY.setup.moveToBenchStation;
  }

  if (toLiftId === 'overhead-press') {
    if (environment === 'same-rack') {
      return fromLiftId === 'bench-press'
        ? STATION_SHIFT_COPY.setup.clearBenchFromRack
        : STATION_SHIFT_COPY.setup.clearStandingSpace;
    }
    return STATION_SHIFT_COPY.setup.moveToPressStation;
  }

  if (fromLiftId === 'bench-press' && environment === 'same-rack') {
    return STATION_SHIFT_COPY.setup.clearBenchFromRack;
  }

  return environment === 'same-rack'
    ? STATION_SHIFT_COPY.setup.stayAtRack(lowercaseFirst(toName))
    : STATION_SHIFT_COPY.setup.moveToStation(lowercaseFirst(toName));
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
          ? STATION_SHIFT_COPY.steps.weightDropUnloadAll(
              describePlatesForUnload(platesToRemove)
            )
          : STATION_SHIFT_COPY.steps.weightDropUnloadHeavy(
              describePlatesForUnload(platesToRemove)
            ),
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
      const liftNameLower = lowercaseFirst(toName);
      const text =
        platePlan.toAdd.length > 0
          ? STATION_SHIFT_COPY.steps.weightDropLoadAdd(
              describePlatesPerSide(platePlan.toAdd),
              achievedWeightKg,
              liftNameLower
            )
          : STATION_SHIFT_COPY.steps.weightDropLoadKeep(
              describePlatesPerSide(platePlan.sharedPrefix),
              achievedWeightKg,
              liftNameLower
            );
      steps.push({
        id: 'load',
        kind: 'load',
        text,
      });
    }

    return steps;
  }

  if (scenario === 'floor-platform') {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: STATION_SHIFT_COPY.steps.floorUnloadWithPlates(
          describePlatesForUnload(currentPlates)
        ),
      });
    } else {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: STATION_SHIFT_COPY.steps.floorUnloadEmpty(barWeightKg),
      });
    }

    steps.push({
      id: 'platform',
      kind: 'setup',
      text:
        environment === 'same-rack'
          ? STATION_SHIFT_COPY.steps.floorPlatformSameRack(
              lowercaseFirst(toName)
            )
          : STATION_SHIFT_COPY.steps.floorPlatformSeparate(
              lowercaseFirst(toName)
            ),
    });

    if (targetIsEmpty) {
      steps.push({
        id: 'target',
        kind: 'check',
        text: STATION_SHIFT_COPY.steps.floorTargetEmpty(
          toName,
          nextReps,
          achievedWeightKg
        ),
      });
    } else {
      steps.push({
        id: 'target',
        kind: 'check',
        text: STATION_SHIFT_COPY.steps.floorTargetLoaded(
          toName,
          achievedWeightKg,
          describeGroundBarPlates(targetPlates)
        ),
      });
    }

    return steps;
  }

  if (scenario === 'bench-to-overhead-press') {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: STATION_SHIFT_COPY.steps.benchToOverheadUnload(
          describePlatesForUnload(currentPlates),
          barWeightKg
        ),
      });
    }

    steps.push({
      id: 'pins',
      kind: 'adjust',
      text: STATION_SHIFT_COPY.pins.benchToOverheadPress,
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
        text: STATION_SHIFT_COPY.steps.benchToOverheadLoad(
          describePlatesPerSide(targetPlates),
          achievedWeightKg,
          lowercaseFirst(toName)
        ),
      });
    }

    return steps;
  }

  // Direct transfer / re-use
  if (!weightsMatch) {
    steps.push({
      id: 'adjust-plates',
      kind: 'load',
      text: STATION_SHIFT_COPY.steps.adjustPlates(platePlan.instruction),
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
      ? STATION_SHIFT_COPY.directives.weightDropEmpty
      : STATION_SHIFT_COPY.directives.weightDropHeavy(
          lowercaseFirst(toLiftName)
        );
  } else if (scenario === 'floor-platform') {
    directive = STATION_SHIFT_COPY.directives.floorPlatform;
  } else if (scenario === 'bench-to-overhead-press') {
    directive = STATION_SHIFT_COPY.directives.benchToOverheadPress;
  } else {
    directive = weightsMatch
      ? STATION_SHIFT_COPY.directives.directTransferSame
      : STATION_SHIFT_COPY.directives.directTransferAdjust(
          lowercaseFirst(toLiftName)
        );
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
  const statusLine = formatStationStatusLine({
    liftName: toLiftName,
    reps: nextReps,
    weightKg: achievedWeightKg,
    isEmptyBar: nextIsEmptyBar,
  });

  return {
    scenario,
    environment: input.environment,
    fromLiftId: input.fromLiftId,
    toLiftId: input.toLiftId,
    fromLiftName,
    toLiftName,
    fromWeightKg,
    toWeightKg: achievedWeightKg,
    header: formatStationShiftHeader(fromLiftName, toLiftName),
    directive,
    steps,
    nextReps,
    nextIsEmptyBar,
    statusLine,
    ctaLabel: formatStationCtaLabel(toLiftName),
    currentPlatesPerSideKg: normalizedCurrent,
    nextPlatesPerSideKg: nextPlates,
    platePlan,
  };
}
