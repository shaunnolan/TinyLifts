import { LiftId, SetRole } from './programEngine';
import {
  DEFAULT_BAR_WEIGHT_KG,
  getPlateChange,
  PlateChange,
  PlateLoadPlan,
  roundPlateWeight,
  solvePlateLoading,
} from '../solver/plateSolver';
import {
  formatStationCtaLabel,
  formatStationFirstSetLabel,
  formatStationShiftHeader,
  formatStationStatusLine,
  sentenceCaseLiftName as formatSentenceCaseLiftName,
} from '../copy/format';
import {
  describePlatesForUnload,
  describePlatesPerSide,
  formatStationSourceBarName,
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
  | 'keep'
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
  platePairLimits?: Readonly<Record<number, number>>;
  /** Reps planned for the next lift's first set. Defaults to 5. */
  nextReps?: number;
  /** Role of Lift N+1's actual first set. Defaults to 'work'. */
  nextSetRole?: SetRole;
  /** Ordinal of Lift N+1's actual first set. Defaults to 1. */
  nextSetOrdinal?: number;
}

export interface StationShiftPlan {
  scenario: StationShiftScenario;
  environment: StationEnvironment;
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromLiftName: string;
  toLiftName: string;
  fromWeightKg: number;
  /** Achieved total weight for Lift N+1's first set (nearest loadable). */
  toWeightKg: number;
  header: string;
  directive: string;
  steps: StationShiftStep[];
  nextReps: number;
  nextSetRole: SetRole;
  nextSetOrdinal: number;
  /** e.g. `Empty bar`, `Warm-up 1`, `Work set 1`. */
  nextSetLabel: string;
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

function sumPlates(plates: readonly number[]): number {
  return roundPlateWeight(
    plates.reduce((total, plate) => total + plate, 0)
  );
}

function stationSetupInstructionForTarget(
  toLiftId: LiftId,
  environment: StationEnvironment
): string {
  if (toLiftId === 'bench-press') {
    return environment === 'same-rack'
      ? STATION_SHIFT_COPY.setup.rollBenchIntoRack
      : STATION_SHIFT_COPY.setup.moveToBenchStation;
  }

  if (toLiftId === 'overhead-press') {
    return environment === 'same-rack'
      ? STATION_SHIFT_COPY.setup.clearStandingSpace
      : STATION_SHIFT_COPY.setup.moveToPressStation;
  }

  const toNameLower = lowercaseFirst(sentenceCaseLiftName(toLiftId));
  return environment === 'same-rack'
    ? STATION_SHIFT_COPY.setup.stayAtRack(toNameLower)
    : STATION_SHIFT_COPY.setup.moveToStation(toNameLower);
}

function stationNameForTarget(toLiftId: LiftId): string {
  if (toLiftId === 'bench-press') {
    return STATION_SHIFT_COPY.stations.bench;
  }
  if (toLiftId === 'overhead-press') {
    return STATION_SHIFT_COPY.stations.press;
  }
  return lowercaseFirst(sentenceCaseLiftName(toLiftId));
}

function classifyScenario(params: {
  toLiftId: LiftId;
  stacksMatch: boolean;
  targetIsEmptyBar: boolean;
  achievedWeightKg: number;
  prevAchievedWeightKg: number;
}): StationShiftScenario {
  const {
    toLiftId,
    stacksMatch,
    targetIsEmptyBar,
    achievedWeightKg,
    prevAchievedWeightKg,
  } = params;

  if (FLOOR_LIFT_IDS.has(toLiftId)) {
    return 'floor-platform';
  }

  if (stacksMatch) {
    return 'direct-transfer';
  }

  if (
    targetIsEmptyBar ||
    achievedWeightKg < prevAchievedWeightKg - EPSILON
  ) {
    return 'weight-drop';
  }

  return 'direct-transfer';
}

interface BuildStepsParams {
  environment: StationEnvironment;
  fromLiftId: LiftId;
  toLiftId: LiftId;
  barWeightKg: number;
  currentPlates: readonly number[];
  nextPlates: readonly number[];
  platePlan: PlateLoadPlan;
  plateChange: PlateChange;
  achievedWeightKg: number;
  nextIsEmptyBar: boolean;
  nextNameLower: string;
  sourceBar: string;
}

function buildFloorPlatformSteps(params: BuildStepsParams): StationShiftStep[] {
  const {
    environment,
    fromLiftId,
    barWeightKg,
    currentPlates,
    nextPlates,
    achievedWeightKg,
    nextIsEmptyBar,
    nextNameLower,
    sourceBar,
  } = params;
  const steps: StationShiftStep[] = [];
  const oldPlatesText = describePlatesForUnload(currentPlates);

  if (environment === 'same-rack') {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: STATION_SHIFT_COPY.steps.unloadRackBarCompletely(oldPlatesText),
      });
    } else {
      steps.push({
        id: 'unload',
        kind: 'setup',
        text: STATION_SHIFT_COPY.steps.rackBarAlreadyEmpty(barWeightKg),
      });
    }

    // Clearing the flat bench is only needed when moving FROM Bench press in
    // the same rack; Separate station never mentions clearing a bench.
    if (fromLiftId === 'bench-press') {
      steps.push({
        id: 'clear-bench',
        kind: 'setup',
        text: STATION_SHIFT_COPY.setup.clearBenchFromRack,
      });
    }

    steps.push({
      id: 'platform',
      kind: 'setup',
      text: STATION_SHIFT_COPY.steps.platformSameRack(nextNameLower),
    });
  } else {
    if (currentPlates.length > 0) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: STATION_SHIFT_COPY.steps.unloadSourceBarCompletely(
          sourceBar,
          oldPlatesText
        ),
      });
    } else {
      steps.push({
        id: 'unload',
        kind: 'setup',
        text: STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty(
          sourceBar,
          barWeightKg
        ),
      });
    }

    steps.push({
      id: 'platform',
      kind: 'setup',
      text: STATION_SHIFT_COPY.steps.platformSeparate(nextNameLower),
    });
  }

  // An empty-bar next target is confirmed by the Next summary card; skip the
  // redundant final Load card.
  if (!nextIsEmptyBar) {
    steps.push({
      id: 'load',
      kind: 'load',
      text: STATION_SHIFT_COPY.steps.addOnGroundBar(
        describePlatesPerSide(nextPlates),
        achievedWeightKg,
        nextNameLower
      ),
    });
  }

  return steps;
}

function buildRackToRackSteps(params: BuildStepsParams): StationShiftStep[] {
  const {
    environment,
    toLiftId,
    barWeightKg,
    currentPlates,
    nextPlates,
    platePlan,
    plateChange,
    achievedWeightKg,
    nextIsEmptyBar,
    nextNameLower,
    sourceBar,
  } = params;
  const steps: StationShiftStep[] = [];
  const oldPlatesText = describePlatesForUnload(currentPlates);
  const newPlatesText = describePlatesPerSide(nextPlates);
  const sourceIsEmpty = currentPlates.length === 0;
  const targetIsEmpty = nextIsEmptyBar;
  const targetSetupText = stationSetupInstructionForTarget(
    toLiftId,
    environment
  );

  if (environment === 'same-rack') {
    if (sourceIsEmpty && targetIsEmpty) {
      steps.push({
        id: 'source-empty',
        kind: 'setup',
        text: STATION_SHIFT_COPY.steps.barAlreadyEmpty(barWeightKg),
      });
      steps.push({ id: 'setup', kind: 'setup', text: targetSetupText });
      return steps;
    }

    if (sourceIsEmpty) {
      steps.push({
        id: 'source-empty',
        kind: 'setup',
        text: STATION_SHIFT_COPY.steps.barAlreadyEmpty(barWeightKg),
      });
      steps.push({ id: 'setup', kind: 'setup', text: targetSetupText });
      steps.push({
        id: 'load',
        kind: 'load',
        text: STATION_SHIFT_COPY.steps.addPerSide(
          newPlatesText,
          achievedWeightKg,
          nextNameLower
        ),
      });
      return steps;
    }

    if (targetIsEmpty) {
      steps.push({
        id: 'unload',
        kind: 'unload',
        text: STATION_SHIFT_COPY.steps.removeAllToTree(oldPlatesText),
      });
      steps.push({ id: 'setup', kind: 'setup', text: targetSetupText });
      return steps;
    }

    // Both source and target are loaded.
    const isExactMatch =
      plateChange.remove.length === 0 && plateChange.add.length === 0;
    if (isExactMatch) {
      steps.push({
        id: 'keep',
        kind: 'keep',
        text: STATION_SHIFT_COPY.steps.keepPlates(
          newPlatesText,
          achievedWeightKg,
          nextNameLower
        ),
      });
      steps.push({ id: 'setup', kind: 'setup', text: targetSetupText });
      return steps;
    }

    if (plateChange.unchangedCount > 0) {
      steps.push({
        id: 'adjust',
        kind: 'adjust',
        text: STATION_SHIFT_COPY.steps.adjustPlates(
          platePlan.instruction,
          achievedWeightKg,
          nextNameLower
        ),
      });
      steps.push({ id: 'setup', kind: 'setup', text: targetSetupText });
      return steps;
    }

    // Zero overlap: strip the old stack and reload the target stack.
    steps.push({
      id: 'unload',
      kind: 'unload',
      text: STATION_SHIFT_COPY.steps.removeAllToTree(oldPlatesText),
    });
    steps.push({ id: 'setup', kind: 'setup', text: targetSetupText });
    steps.push({
      id: 'load',
      kind: 'load',
      text: STATION_SHIFT_COPY.steps.addPerSide(
        newPlatesText,
        achievedWeightKg,
        nextNameLower
      ),
    });
    return steps;
  }

  // Separate station: never Keep/Adjust; tidy the old bar, move, then load.
  if (sourceIsEmpty) {
    steps.push({
      id: 'source-empty',
      kind: 'setup',
      text: STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty(
        sourceBar,
        barWeightKg
      ),
    });
  } else {
    steps.push({
      id: 'unload',
      kind: 'unload',
      text: STATION_SHIFT_COPY.steps.unloadSourceBar(sourceBar, oldPlatesText),
    });
  }

  steps.push({ id: 'setup', kind: 'setup', text: targetSetupText });

  if (!targetIsEmpty) {
    steps.push({
      id: 'load',
      kind: 'load',
      text: STATION_SHIFT_COPY.steps.addPerSide(
        newPlatesText,
        achievedWeightKg,
        nextNameLower
      ),
    });
  }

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
  const requestedToWeightKg = roundPlateWeight(
    Number.isFinite(input.toWeightKg) ? input.toWeightKg : barWeightKg
  );
  const nextSetRole: SetRole = input.nextSetRole ?? 'work';
  const nextSetOrdinal =
    Number.isFinite(input.nextSetOrdinal) &&
    (input.nextSetOrdinal as number) > 0
      ? Math.round(input.nextSetOrdinal as number)
      : 1;

  const initialCurrentPlates =
    input.fromPlatesPerSideKg !== undefined
      ? [...input.fromPlatesPerSideKg]
      : solvePlateLoading({
          targetWeightKg: fromWeightKg,
          barWeightKg,
          availablePlatesKg: input.availablePlatesKg,
          platePairLimits: input.platePairLimits,
          mode: 'workset',
        }).targetPlatesPerSideKg;

  // Station Shift targets Lift N+1's actual first set; warm-up targets use the
  // same warm-up solving mode as the Exercise Transition Rest Card so the
  // plate diff stays consistent across the handoff.
  const platePlan = solvePlateLoading({
    targetWeightKg: requestedToWeightKg,
    barWeightKg,
    availablePlatesKg: input.availablePlatesKg,
    platePairLimits: input.platePairLimits,
    currentPlatesPerSideKg: initialCurrentPlates,
    mode: nextSetRole === 'warmup' ? 'warmup' : 'workset',
  });

  const normalizedCurrent = platePlan.currentPlatesPerSideKg;
  const nextPlates = platePlan.targetPlatesPerSideKg;
  const achievedWeightKg = platePlan.achievedWeightKg;
  const prevAchievedWeightKg = roundPlateWeight(
    barWeightKg + sumPlates(normalizedCurrent) * 2
  );
  const plateChange = getPlateChange(normalizedCurrent, nextPlates);
  const nextIsEmptyBar = nextPlates.length === 0;
  const sourceIsEmpty = normalizedCurrent.length === 0;
  const stackSame =
    Math.abs(prevAchievedWeightKg - achievedWeightKg) < EPSILON &&
    plateChange.remove.length === 0 &&
    plateChange.add.length === 0;

  const scenario = classifyScenario({
    toLiftId: input.toLiftId,
    stacksMatch: stackSame,
    targetIsEmptyBar: nextIsEmptyBar,
    achievedWeightKg,
    prevAchievedWeightKg,
  });

  const fromLiftName = sentenceCaseLiftName(input.fromLiftId);
  const toLiftName = sentenceCaseLiftName(input.toLiftId);
  const nextNameLower = lowercaseFirst(toLiftName);
  const nextReps = input.nextReps ?? 5;
  const sourceBar = formatStationSourceBarName(input.fromLiftId);
  const stationName = stationNameForTarget(input.toLiftId);
  const isFloorTransition = scenario === 'floor-platform';

  let directive: string;
  if (isFloorTransition) {
    directive = STATION_SHIFT_COPY.directives.floorPlatform;
  } else if (input.environment === 'separate-station') {
    if (nextIsEmptyBar && sourceIsEmpty) {
      directive =
        STATION_SHIFT_COPY.directives.separateStation.setupEmptyBar(
          nextNameLower
        );
    } else if (nextIsEmptyBar) {
      directive =
        STATION_SHIFT_COPY.directives.separateStation.moveToStationForEmptyTarget(
          stationName
        );
    } else if (sourceIsEmpty) {
      directive =
        STATION_SHIFT_COPY.directives.separateStation.moveToStationForLift(
          stationName,
          nextNameLower
        );
    } else {
      directive =
        STATION_SHIFT_COPY.directives.separateStation.unloadAndMoveToStation(
          stationName
        );
    }
  } else if (sourceIsEmpty && nextIsEmptyBar) {
    directive = STATION_SHIFT_COPY.directives.rackToRack.setupEmptyBar(
      nextNameLower
    );
  } else if (sourceIsEmpty) {
    directive = STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
      nextNameLower
    );
  } else if (nextIsEmptyBar) {
    directive = STATION_SHIFT_COPY.directives.rackToRack.stripToEmpty;
  } else if (
    plateChange.remove.length === 0 &&
    plateChange.add.length === 0
  ) {
    directive = STATION_SHIFT_COPY.directives.rackToRack.keepLoaded;
  } else if (plateChange.unchangedCount > 0) {
    directive = STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
      nextNameLower
    );
  } else if (achievedWeightKg < prevAchievedWeightKg - EPSILON) {
    directive = STATION_SHIFT_COPY.directives.rackToRack.dropHeavyPlates(
      nextNameLower
    );
  } else {
    directive = STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
      nextNameLower
    );
  }

  const stepsParams: BuildStepsParams = {
    environment: input.environment,
    fromLiftId: input.fromLiftId,
    toLiftId: input.toLiftId,
    barWeightKg,
    currentPlates: normalizedCurrent,
    nextPlates,
    platePlan,
    plateChange,
    achievedWeightKg,
    nextIsEmptyBar,
    nextNameLower,
    sourceBar,
  };
  const steps = isFloorTransition
    ? buildFloorPlatformSteps(stepsParams)
    : buildRackToRackSteps(stepsParams);

  const nextSetLabel = formatStationFirstSetLabel({
    isEmptyBar: nextIsEmptyBar,
    role: nextSetRole,
    ordinal: nextSetOrdinal,
  });
  const statusLine = formatStationStatusLine({
    liftName: toLiftName,
    reps: nextReps,
    weightKg: achievedWeightKg,
    isEmptyBar: nextIsEmptyBar,
    role: nextSetRole,
    ordinal: nextSetOrdinal,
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
    nextSetRole,
    nextSetOrdinal,
    nextSetLabel,
    nextIsEmptyBar,
    statusLine,
    ctaLabel: formatStationCtaLabel(toLiftName),
    currentPlatesPerSideKg: normalizedCurrent,
    nextPlatesPerSideKg: nextPlates,
    platePlan,
  };
}
