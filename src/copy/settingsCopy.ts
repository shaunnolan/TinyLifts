import {
  BarWeightPreset,
  EquipmentEnvironment,
  EquipmentSettings,
  FeedbackSetting,
  ThemeSetting,
  computeHomeMaxLoadKg,
  deriveEquipmentConfig,
  getSmallestActivePlateKg,
} from '../settings/settings';
import { fmtKg } from './weight';

export const SETTINGS_TITLE = 'Settings';
export const EQUIPMENT_TITLE = 'Equipment & plates';
export const SETTINGS_BACK_ACCESSIBILITY_LABEL = 'Go back';
export const SETTINGS_OPEN_ACCESSIBILITY_LABEL = 'Open settings';
export const APPEARANCE_TITLE = 'Appearance';
export const FEEDBACK_TITLE = 'Feedback';
export const EQUIPMENT_ROW_TITLE = 'Equipment & plates';
export const SAVED_LOCALLY_CAPTION = 'Progress is saved on this device.';
export const RESET_LOCAL_DATA_ROW_LABEL = 'Reset local data';
export const RESET_LOCAL_DATA_TITLE = 'Reset local data?';
export const RESET_LOCAL_DATA_BODY =
  "Clears saved workouts, weights, equipment, and settings on this device. This can't be undone.";
export const RESET_LOCAL_DATA_CANCEL_LABEL = 'Cancel';
export const RESET_LOCAL_DATA_CONFIRM_LABEL = 'Reset data';
export const RESET_LOCAL_DATA_ROW_ACCESSIBILITY_LABEL =
  RESET_LOCAL_DATA_ROW_LABEL;
export const RESET_LOCAL_DATA_CLOSE_ACCESSIBILITY_LABEL = 'Close';
export const RESET_LOCAL_DATA_CLOSE_GLYPH = '×';

export const RESET_LOCAL_DATA_COPY = {
  rowLabel: RESET_LOCAL_DATA_ROW_LABEL,
  rowAccessibilityLabel: RESET_LOCAL_DATA_ROW_ACCESSIBILITY_LABEL,
  title: RESET_LOCAL_DATA_TITLE,
  body: RESET_LOCAL_DATA_BODY,
  cancel: RESET_LOCAL_DATA_CANCEL_LABEL,
  confirm: RESET_LOCAL_DATA_CONFIRM_LABEL,
  closeAccessibilityLabel: RESET_LOCAL_DATA_CLOSE_ACCESSIBILITY_LABEL,
  closeGlyph: RESET_LOCAL_DATA_CLOSE_GLYPH,
} as const;
export const EQUIPMENT_ENVIRONMENT_TITLE = 'Environment';
export const BAR_WEIGHT_TITLE = 'Bar weight';
export const WEIGHT_UNIT_LABEL = 'kg';
export const CUSTOM_WEIGHT_LABEL = 'Custom weight';
export const CUSTOM_WEIGHT_SUFFIX = WEIGHT_UNIT_LABEL;
export const PLATE_TILE_UNIT = WEIGHT_UNIT_LABEL;
export const CUSTOM_WEIGHT_VALIDATION_NOTE = 'Enter 0.5–50 kg';
export const CUSTOM_WEIGHT_INPUT_ACCESSIBILITY_LABEL =
  'Custom bar weight in kilograms';
export const AVAILABLE_PLATES_TITLE = 'Available plates';
export const AVAILABLE_PLATES_HELPER = 'Tap the sizes stocked here.';
export const PAIRS_TITLE = 'Pairs';
export const MAX_BAR_LOAD_TITLE = 'Max bar load';

export const THEME_LABELS: Readonly<Record<ThemeSetting, string>> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

export const FEEDBACK_LABELS: Readonly<Record<FeedbackSetting, string>> = {
  sound_and_haptics: 'Sound & haptics',
  tactile_only: 'Tactile only',
};

export const ENVIRONMENT_LABELS: Readonly<
  Record<EquipmentEnvironment, string>
> = {
  commercial: 'Commercial gym',
  home: 'Home rack',
};

export const BAR_WEIGHT_OPTION_LABELS: Readonly<
  Record<BarWeightPreset, string>
> = {
  '20': '20 kg',
  '15': '15 kg',
  '10': '10 kg',
  custom: 'Custom',
};

export const THEME_OPTIONS: readonly {
  value: ThemeSetting;
  label: string;
}[] = [
  { value: 'light', label: THEME_LABELS.light },
  { value: 'dark', label: THEME_LABELS.dark },
  { value: 'system', label: THEME_LABELS.system },
];

export const FEEDBACK_OPTIONS: readonly {
  value: FeedbackSetting;
  label: string;
}[] = [
  {
    value: 'sound_and_haptics',
    label: FEEDBACK_LABELS.sound_and_haptics,
  },
  { value: 'tactile_only', label: FEEDBACK_LABELS.tactile_only },
];

export const ENVIRONMENT_OPTIONS: readonly {
  value: EquipmentEnvironment;
  label: string;
}[] = [
  { value: 'commercial', label: ENVIRONMENT_LABELS.commercial },
  { value: 'home', label: ENVIRONMENT_LABELS.home },
];

export const BAR_WEIGHT_OPTIONS: readonly {
  value: BarWeightPreset;
  label: string;
}[] = [
  { value: '20', label: BAR_WEIGHT_OPTION_LABELS['20'] },
  { value: '15', label: BAR_WEIGHT_OPTION_LABELS['15'] },
  { value: '10', label: BAR_WEIGHT_OPTION_LABELS['10'] },
  { value: 'custom', label: BAR_WEIGHT_OPTION_LABELS.custom },
];

export const SETTINGS_COPY = {
  title: SETTINGS_TITLE,
  equipmentTitle: EQUIPMENT_TITLE,
  backAccessibilityLabel: SETTINGS_BACK_ACCESSIBILITY_LABEL,
  openAccessibilityLabel: SETTINGS_OPEN_ACCESSIBILITY_LABEL,
  appearanceTitle: APPEARANCE_TITLE,
  feedbackTitle: FEEDBACK_TITLE,
  equipmentRowTitle: EQUIPMENT_ROW_TITLE,
  savedLocallyCaption: SAVED_LOCALLY_CAPTION,
  resetLocalData: RESET_LOCAL_DATA_COPY,
  environmentTitle: EQUIPMENT_ENVIRONMENT_TITLE,
  barWeightTitle: BAR_WEIGHT_TITLE,
  customWeightLabel: CUSTOM_WEIGHT_LABEL,
  customWeightSuffix: CUSTOM_WEIGHT_SUFFIX,
  plateTileUnit: PLATE_TILE_UNIT,
  weightUnit: WEIGHT_UNIT_LABEL,
  customWeightValidationNote: CUSTOM_WEIGHT_VALIDATION_NOTE,
  customWeightInputAccessibilityLabel:
    CUSTOM_WEIGHT_INPUT_ACCESSIBILITY_LABEL,
  availablePlatesTitle: AVAILABLE_PLATES_TITLE,
  availablePlatesHelper: AVAILABLE_PLATES_HELPER,
  pairsTitle: PAIRS_TITLE,
  maxBarLoadTitle: MAX_BAR_LOAD_TITLE,
  themeLabels: THEME_LABELS,
  feedbackLabels: FEEDBACK_LABELS,
  environmentLabels: ENVIRONMENT_LABELS,
  barWeightOptionLabels: BAR_WEIGHT_OPTION_LABELS,
} as const;

export function formatEquipmentSummary(equipment: EquipmentSettings): string {
  const config = deriveEquipmentConfig(equipment);
  if (config.environment === 'commercial') {
    const smallest = getSmallestActivePlateKg(equipment.commercialPlates);
    if (smallest === null) {
      return `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(
        config.barWeightKg
      )} ${WEIGHT_UNIT_LABEL} bar · bar only`;
    }
    return `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(
      config.barWeightKg
    )} ${WEIGHT_UNIT_LABEL} bar · down to ${fmtKg(smallest)} ${
      WEIGHT_UNIT_LABEL
    }`;
  }
  const maxLoadKg =
    config.maxLoadKg ??
    computeHomeMaxLoadKg(config.barWeightKg, equipment.homePlatePairs);
  return `${ENVIRONMENT_LABELS.home} · ${fmtKg(
    config.barWeightKg
  )} ${WEIGHT_UNIT_LABEL} bar · ${fmtKg(maxLoadKg)} ${
    WEIGHT_UNIT_LABEL
  } max`;
}

export function formatMaxBarLoadKg(maxLoadKg: number): string {
  return `${fmtKg(maxLoadKg)} ${WEIGHT_UNIT_LABEL}`;
}

export function formatBarWeightKg(barWeightKg: number): string {
  return `${fmtKg(barWeightKg)} ${WEIGHT_UNIT_LABEL}`;
}

export function formatPlateTileLabel(sizeKg: number): string {
  return `${fmtKg(sizeKg)} ${PLATE_TILE_UNIT}`;
}

export function formatPlateTileAccessibilityLabel(sizeKg: number): string {
  return `${fmtKg(sizeKg)} ${PLATE_TILE_UNIT} plate`;
}

export function formatPlateTileAccessibilityHint(active: boolean): string {
  return active
    ? 'Double tap to remove from available plates.'
    : 'Double tap to add to available plates.';
}

export function formatPairStepperDecreaseAccessibilityLabel(
  sizeKg: number
): string {
  return `Remove one ${fmtKg(sizeKg)} ${WEIGHT_UNIT_LABEL} pair`;
}

export function formatPairStepperIncreaseAccessibilityLabel(
  sizeKg: number
): string {
  return `Add one ${fmtKg(sizeKg)} ${WEIGHT_UNIT_LABEL} pair`;
}

export function formatPairStepperCountAccessibilityLabel(
  sizeKg: number,
  count: number
): string {
  return `${fmtKg(sizeKg)} ${WEIGHT_UNIT_LABEL} plates, ${count} ${
    count === 1 ? 'pair' : 'pairs'
  }`;
}
