import { formatWeightKg } from './weight';

function capitalizeFirst(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export const STATION_SHIFT_COPY = {
  environment: {
    sameRack: 'Same rack',
    separateStation: 'Separate station',
  },
  environmentLabel: 'Environment',
  transitionPlanLabel: 'Transition plan',
  stations: {
    bench: 'bench',
    press: 'press',
  },
  stepKindLabels: {
    unload: '− Unload',
    adjust: '↕ Adjust',
    setup: 'Setup',
    load: '+ Load',
    keep: 'Keep',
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
    rackToRack: {
      setupEmptyBar: (liftNameLower: string) =>
        `Set up ${liftNameLower} with the empty bar.`,
      adjustPlates: (liftNameLower: string) =>
        `Adjust plates for ${liftNameLower}.`,
      stripToEmpty: 'Drop weight down: Strip bar to empty',
      keepLoaded: 'Keep plates loaded — weight matches next target.',
      dropHeavyPlates: (liftNameLower: string) =>
        `Drop weight down: Remove heavy plates for ${liftNameLower}`,
    },
    floorPlatform: 'Transition to ground platform.',
    separateStation: {
      setupEmptyBar: (liftNameLower: string) =>
        `Set up ${liftNameLower} with the empty bar.`,
      moveToStationForEmptyTarget: (stationName: string) =>
        `Move to ${stationName} station · empty bar target.`,
      moveToStationForLift: (stationName: string, liftNameLower: string) =>
        `Move to ${stationName} station for ${liftNameLower}.`,
      unloadAndMoveToStation: (stationName: string) =>
        `Unload and move to ${stationName} station.`,
    },
  },
  steps: {
    barAlreadyEmpty: (barWeightKg: number) =>
      `Bar is already empty (${formatWeightKg(barWeightKg)} kg).`,
    addPerSide: (
      platesDescription: string,
      weightKg: number,
      liftNameLower: string
    ) =>
      `Add ${platesDescription} per side · ${formatWeightKg(
        weightKg
      )} kg for ${liftNameLower}`,
    removeAllToTree: (platesDescription: string) =>
      `Remove all plates: slide off ${platesDescription} per side · return plates to tree`,
    keepPlates: (
      platesDescription: string,
      weightKg: number,
      liftNameLower: string
    ) =>
      `Keep ${platesDescription} per side · ${formatWeightKg(
        weightKg
      )} kg for ${liftNameLower}`,
    adjustPlates: (
      deltaDescription: string,
      weightKg: number,
      liftNameLower: string
    ) =>
      `Adjust plates: ${deltaDescription} · ${formatWeightKg(
        weightKg
      )} kg for ${liftNameLower}`,
    unloadSourceBar: (sourceBar: string, platesDescription: string) =>
      `Unload ${sourceBar}: slide off ${platesDescription} per side · leave station tidy`,
    sourceBarAlreadyEmpty: (sourceBar: string, barWeightKg: number) =>
      `${capitalizeFirst(
        sourceBar
      )} is already empty (${formatWeightKg(
        barWeightKg
      )} kg) · leave station tidy`,
    unloadRackBarCompletely: (platesDescription: string) =>
      `Unload rack bar completely: slide off ${platesDescription} per side · leave station tidy`,
    rackBarAlreadyEmpty: (barWeightKg: number) =>
      `Rack bar is already empty (${formatWeightKg(
        barWeightKg
      )} kg) · leave station tidy`,
    unloadSourceBarCompletely: (
      sourceBar: string,
      platesDescription: string
    ) =>
      `Unload ${sourceBar} completely: slide off ${platesDescription} per side · leave station tidy`,
    platformSameRack: (liftNameLower: string) =>
      `Move to floor platform by your rack for ${liftNameLower} · set up ground bar`,
    platformSeparate: (liftNameLower: string) =>
      `Move to floor platform for ${liftNameLower} · set up ground bar`,
    addOnGroundBar: (
      platesDescription: string,
      weightKg: number,
      liftNameLower: string
    ) =>
      `Add ${platesDescription} per side on ground bar · ${formatWeightKg(
        weightKg
      )} kg for ${liftNameLower}`,
  },
} as const;

export const STATION_SHIFT_POLICY = {
  bannedStepPhrases: ['pairs per side'],
  bannedHardwareTerms: [
    'J-cup',
    'rack pin',
    'pin',
    'hook',
    'safety',
    'catch arm',
  ],
  bannedHardwarePattern:
    /\b(?:j-?cups?|rack[\s-]?pins?|pins?|hooks?|safet(?:y|ies)|catch[\s-]?arms?)\b/i,
  benchMentionTerm: 'bench',
  /** Separate station never reuses plates: no Keep/Adjust wording anywhere. */
  bannedSeparateStationTerms: ['Keep plates loaded', 'Adjust plates'],
  bannedSeparateStationPattern: /\b(?:keep|adjust)(?:\s+plates)?\b/i,
  bannedSeparateStationStepKinds: ['keep', 'adjust'],
  legacyPhrases: ['Bar stack synced', 'Keep current plates on'],
} as const;

/**
 * Source bar label used in Separate station / floor copy:
 * e.g. `squat` -> `squat bar`, `bench-press` -> `bench bar`,
 * `overhead-press` -> `press bar`.
 */
export function formatStationSourceBarName(liftKey: string): string {
  const normalized = liftKey.trim().toLowerCase().replace(/_/g, '-');
  if (normalized === 'bench-press' || normalized === 'bench press') {
    return 'bench bar';
  }
  if (
    normalized === 'overhead-press' ||
    normalized === 'overhead press'
  ) {
    return 'press bar';
  }
  if (normalized === 'barbell-row' || normalized === 'barbell row') {
    return 'row bar';
  }
  if (normalized === 'power-clean' || normalized === 'power clean') {
    return 'power clean bar';
  }
  return `${normalized.replace(/-/g, ' ')} bar`;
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

/**
 * Describes an inside -> outside target stack in physical loading order
 * (innermost plate first): e.g. [20, 5] -> "20 kg and 5 kg plates".
 */
export function describePlatesPerSide(plates: readonly number[]): string {
  if (plates.length === 0) {
    return STATION_SHIFT_COPY.plates.none;
  }
  const weights = formatPlateWeights(plates, true);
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
