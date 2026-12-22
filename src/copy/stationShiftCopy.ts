import { CHECKMARK } from './launchCopy';
import { formatWeightKg } from './weight';

export const STATION_SHIFT_COPY = {
  checkmark: CHECKMARK,
  environment: {
    sameRack: 'Same rack',
    separateStation: 'Separate station',
  },
  environmentLabel: 'Environment',
  transitionPlanLabel: 'Transition plan',
  stepKindLabels: {
    unload: '− Unload',
    adjust: '↕ Adjust',
    setup: 'Setup',
    load: '+ Load',
    check: 'Check',
  },
  plates: {
    none: 'no plates',
    singleSuffix: ' plate',
    pluralSuffix: ' plates',
    weightKg: (weightKg: number) => `${formatWeightKg(weightKg)} kg`,
    countedWeightKg: (weightKg: number, count: number) =>
      `${formatWeightKg(weightKg)} kg × ${count}`,
    listSeparator: ', ',
    pairSeparator: ' and ',
  },
  groundBar: {
    empty: 'empty bar',
    bigPlates: (weightKg: number) =>
      `${formatWeightKg(weightKg)} kg big plates`,
    plates: (weightsText: string) => `${weightsText} plates`,
  },
  pins: {
    benchPress: 'Lower J-cups to #9, safeties to #5',
    overheadPress: 'Set J-cups to #11, safeties to #5',
    barbellRow: 'Set J-cups to #9, safeties to #5',
    squat: 'Set J-cups to #12, safeties to #7',
    generic: (liftNameLower: string) =>
      `Adjust J-cups and safeties for ${liftNameLower}`,
    benchToOverheadPress:
      'Raise J-cups to collarbone height (#11) · safeties to #5',
  },
  setup: {
    rollBenchIntoRack: 'Roll flat bench into rack',
    moveToBenchStation: 'Move to bench station',
    clearBenchFromRack: 'Clear flat bench from rack',
    clearStandingSpace: 'Clear standing space inside rack',
    moveToPressStation: 'Move to press station',
    stayAtRack: (liftNameLower: string) =>
      `Stay at rack · set up for ${liftNameLower}`,
    moveToStation: (liftNameLower: string) =>
      `Move to ${liftNameLower} station`,
  },
  directives: {
    weightDropEmpty: 'Drop weight down: Strip bar to empty',
    weightDropHeavy: (liftNameLower: string) =>
      `Drop weight down: Remove heavy plates for ${liftNameLower}`,
    floorPlatform: 'Transition to ground platform.',
    benchToOverheadPress:
      'Raise J-cups to collarbone height (#11). Empty bar setup.',
    directTransferSame: 'Keep plates loaded (weight matches next target).',
    directTransferAdjust: (liftNameLower: string) =>
      `Adjust plates for ${liftNameLower} and reuse your station.`,
  },
  steps: {
    weightDropUnloadAll: (platesDescription: string) =>
      `Remove all plates: slide off the ${platesDescription} per side · return plates to tree`,
    weightDropUnloadHeavy: (platesDescription: string) =>
      `Remove heavy plates: slide off the ${platesDescription} per side · return plates to tree`,
    weightDropLoadAdd: (
      platesDescription: string,
      weightKg: number,
      liftNameLower: string
    ) =>
      `Add ${platesDescription} per side · ${formatWeightKg(
        weightKg
      )} kg for ${liftNameLower}`,
    weightDropLoadKeep: (
      platesDescription: string,
      weightKg: number,
      liftNameLower: string
    ) =>
      `Keep the ${platesDescription} per side · ${formatWeightKg(
        weightKg
      )} kg for ${liftNameLower}`,
    floorUnloadWithPlates: (platesDescription: string) =>
      `Unload rack bar completely: remove the ${platesDescription} per side · leave station tidy`,
    floorUnloadEmpty: (barWeightKg: number) =>
      `Unload rack bar completely · bar is already empty (${formatWeightKg(
        barWeightKg
      )} kg), leave station tidy`,
    floorPlatformSameRack: (liftNameLower: string) =>
      `Move to floor platform by your rack for ${liftNameLower} · set up ground bar`,
    floorPlatformSeparate: (liftNameLower: string) =>
      `Move to floor platform for ${liftNameLower} · set up ground bar`,
    floorTargetEmpty: (
      liftName: string,
      reps: number,
      weightKg: number
    ) =>
      `Next target: ${liftName} empty bar (${reps} reps × ${formatWeightKg(
        weightKg
      )} kg) · set up ground bar empty`,
    floorTargetLoaded: (
      liftName: string,
      weightKg: number,
      groundBarPlates: string
    ) =>
      `Next target: ${liftName} ${formatWeightKg(
        weightKg
      )} kg (${groundBarPlates} on ground bar)`,
    benchToOverheadUnload: (
      platesDescription: string,
      barWeightKg: number
    ) =>
      `Remove all plates: slide off the ${platesDescription} per side · strip bench bar to empty (${formatWeightKg(
        barWeightKg
      )} kg)`,
    benchToOverheadLoad: (
      platesDescription: string,
      weightKg: number,
      liftNameLower: string
    ) =>
      `Load the ${platesDescription} per side · ${formatWeightKg(
        weightKg
      )} kg for ${liftNameLower}`,
    adjustPlates: (instruction: string) =>
      `Adjust plates: ${instruction}`,
  },
} as const;

export const STATION_SHIFT_POLICY = {
  bannedStepPhrases: ['pairs per side'],
  benchMentionTerm: 'bench',
  legacyPhrases: ['Bar stack synced', 'Keep current plates on'],
} as const;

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
      ? STATION_SHIFT_COPY.plates.countedWeightKg(weight, count)
      : STATION_SHIFT_COPY.plates.weightKg(weight)
  );

  if (parts.length === 1) {
    return parts[0];
  }
  return `${parts
    .slice(0, -1)
    .join(STATION_SHIFT_COPY.plates.listSeparator)}${
    STATION_SHIFT_COPY.plates.pairSeparator
  }${parts[parts.length - 1]}`;
}

/** e.g. [20, 5] -> "20 kg and 5 kg plates", [20] -> "20 kg plate". */
export function describePlatesPerSide(plates: readonly number[]): string {
  if (plates.length === 0) {
    return STATION_SHIFT_COPY.plates.none;
  }
  const weights = formatPlateWeights(plates);
  return `${weights}${
    plates.length === 1
      ? STATION_SHIFT_COPY.plates.singleSuffix
      : STATION_SHIFT_COPY.plates.pluralSuffix
  }`;
}

/**
 * Describes an inside -> outside stack in physical removal order
 * (outermost first): e.g. [20, 5] -> "5 kg and 20 kg plates".
 */
export function describePlatesForUnload(
  platesInsideToOutside: readonly number[]
): string {
  if (platesInsideToOutside.length === 0) {
    return STATION_SHIFT_COPY.plates.none;
  }
  const removalOrder = [...platesInsideToOutside].reverse();
  const weights = formatPlateWeights(removalOrder, true);
  return `${weights}${
    removalOrder.length === 1
      ? STATION_SHIFT_COPY.plates.singleSuffix
      : STATION_SHIFT_COPY.plates.pluralSuffix
  }`;
}

export function describeGroundBarPlates(
  plates: readonly number[]
): string {
  if (plates.length === 0) {
    return STATION_SHIFT_COPY.groundBar.empty;
  }
  if (plates.length === 1 && plates[0] >= 20) {
    return STATION_SHIFT_COPY.groundBar.bigPlates(plates[0]);
  }
  return STATION_SHIFT_COPY.groundBar.plates(formatPlateWeights(plates));
}
