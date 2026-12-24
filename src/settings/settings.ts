import { formatWeightKg, roundPlateWeight } from '../copy/weight';

export type ThemeSetting = 'light' | 'dark' | 'system';
export type FeedbackSetting = 'sound_and_haptics' | 'tactile_only';
export type EquipmentEnvironment = 'commercial' | 'home';
export type BarWeightPreset = '20' | '15' | '10' | 'custom';
export type PlateSizeKg = 25 | 20 | 15 | 10 | 5 | 2.5 | 1.25 | 0.5;

export type FeedbackCueMode = 'sound-and-haptics' | 'haptics-only';

export interface EquipmentSettings {
  environment: EquipmentEnvironment;
  barWeightKg: number;
  barWeightPreset: BarWeightPreset;
  customBarWeightKg: number;
  commercialPlates: number[];
  homePlatePairs: Record<number, number>;
}

export interface AppSettings {
  theme: ThemeSetting;
  feedback: FeedbackSetting;
  equipment: EquipmentSettings;
}

export interface EquipmentConfig {
  environment: EquipmentEnvironment;
  barWeightKg: number;
  availablePlatesKg: number[];
  platePairLimits?: Readonly<Record<number, number>>;
  maxLoadKg: number | null;
}

/** Standard plate sizes in canonical descending order. */
export const PLATE_SIZES_KG: readonly PlateSizeKg[] = [
  25, 20, 15, 10, 5, 2.5, 1.25, 0.5,
];

export const BAR_WEIGHT_PRESETS_KG: readonly number[] = [20, 15, 10];

export const DEFAULT_COMMERCIAL_PLATES: number[] = [
  25, 20, 15, 10, 5, 2.5, 1.25,
];

export const DEFAULT_HOME_PLATE_PAIRS: Record<number, number> = {
  25: 0,
  20: 1,
  15: 0,
  10: 1,
  5: 1,
  2.5: 1,
  1.25: 1,
  0.5: 0,
};

export const CUSTOM_BAR_WEIGHT_MAX_KG = 50;
export const MAX_HOME_PLATE_PAIRS = 20;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'system',
  feedback: 'sound_and_haptics',
  equipment: {
    environment: 'commercial',
    barWeightKg: 20,
    barWeightPreset: '20',
    customBarWeightKg: 20,
    commercialPlates: [...DEFAULT_COMMERCIAL_PLATES],
    homePlatePairs: { ...DEFAULT_HOME_PLATE_PAIRS },
  },
};

const THEME_SETTINGS: readonly ThemeSetting[] = ['light', 'dark', 'system'];
const FEEDBACK_SETTINGS: readonly FeedbackSetting[] = [
  'sound_and_haptics',
  'tactile_only',
];
const EQUIPMENT_ENVIRONMENTS: readonly EquipmentEnvironment[] = [
  'commercial',
  'home',
];
const BAR_WEIGHT_PRESET_VALUES: readonly BarWeightPreset[] = [
  '20',
  '15',
  '10',
  'custom',
];

export function isThemeSetting(value: unknown): value is ThemeSetting {
  return (
    typeof value === 'string' &&
    (THEME_SETTINGS as readonly string[]).includes(value)
  );
}

export function isFeedbackSetting(value: unknown): value is FeedbackSetting {
  return (
    typeof value === 'string' &&
    (FEEDBACK_SETTINGS as readonly string[]).includes(value)
  );
}

export function isEquipmentEnvironment(
  value: unknown
): value is EquipmentEnvironment {
  return (
    typeof value === 'string' &&
    (EQUIPMENT_ENVIRONMENTS as readonly string[]).includes(value)
  );
}

export function isBarWeightPreset(value: unknown): value is BarWeightPreset {
  return (
    typeof value === 'string' &&
    (BAR_WEIGHT_PRESET_VALUES as readonly string[]).includes(value)
  );
}

export function isPlateSizeKg(value: unknown): value is PlateSizeKg {
  return (
    typeof value === 'number' &&
    (PLATE_SIZES_KG as readonly number[]).includes(value)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneEquipmentSettings(
  equipment: EquipmentSettings
): EquipmentSettings {
  return {
    environment: equipment.environment,
    barWeightKg: equipment.barWeightKg,
    barWeightPreset: equipment.barWeightPreset,
    customBarWeightKg: equipment.customBarWeightKg,
    commercialPlates: [...equipment.commercialPlates],
    homePlatePairs: { ...equipment.homePlatePairs },
  };
}

function cloneDefaultEquipmentSettings(): EquipmentSettings {
  return {
    environment: DEFAULT_APP_SETTINGS.equipment.environment,
    barWeightKg: DEFAULT_APP_SETTINGS.equipment.barWeightKg,
    barWeightPreset: DEFAULT_APP_SETTINGS.equipment.barWeightPreset,
    customBarWeightKg: DEFAULT_APP_SETTINGS.equipment.customBarWeightKg,
    commercialPlates: [...DEFAULT_COMMERCIAL_PLATES],
    homePlatePairs: { ...DEFAULT_HOME_PLATE_PAIRS },
  };
}

/** Returns a deep copy of the default settings so callers can safely mutate it. */
export function cloneDefaultSettings(): AppSettings {
  return {
    theme: DEFAULT_APP_SETTINGS.theme,
    feedback: DEFAULT_APP_SETTINGS.feedback,
    equipment: cloneDefaultEquipmentSettings(),
  };
}

export function isValidCustomBarWeightKg(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= CUSTOM_BAR_WEIGHT_MAX_KG
  );
}

export function roundCustomBarWeightKg(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clampCustomBarWeightKg(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_APP_SETTINGS.equipment.customBarWeightKg;
  }
  const rounded = roundCustomBarWeightKg(value);
  return Math.min(
    CUSTOM_BAR_WEIGHT_MAX_KG,
    Math.max(0.01, rounded)
  );
}

export function parseCustomBarWeightKg(text: string): number | null {
  if (typeof text !== 'string') {
    return null;
  }
  const normalized = text.trim().replace(',', '.');
  if (
    normalized === '' ||
    !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)
  ) {
    return null;
  }
  const parsed = Number(normalized);
  if (
    !Number.isFinite(parsed) ||
    parsed <= 0 ||
    parsed > CUSTOM_BAR_WEIGHT_MAX_KG
  ) {
    return null;
  }
  const rounded = roundCustomBarWeightKg(parsed);
  return rounded > 0 && rounded <= CUSTOM_BAR_WEIGHT_MAX_KG ? rounded : null;
}

export function formatCustomBarWeightDraft(value: number): string {
  return formatWeightKg(value);
}

function normalizeCustomBarWeightKg(value: unknown): number {
  if (!isValidCustomBarWeightKg(value)) {
    return DEFAULT_APP_SETTINGS.equipment.customBarWeightKg;
  }
  const rounded = roundCustomBarWeightKg(value);
  return rounded > 0 && rounded <= CUSTOM_BAR_WEIGHT_MAX_KG
    ? rounded
    : DEFAULT_APP_SETTINGS.equipment.customBarWeightKg;
}

function sanitizePairCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(
    MAX_HOME_PLATE_PAIRS,
    Math.max(0, Math.round(value))
  );
}

function sanitizeCommercialPlates(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [...DEFAULT_COMMERCIAL_PLATES];
  }
  const active = new Set<PlateSizeKg>();
  for (const item of value) {
    if (isPlateSizeKg(item)) {
      active.add(item);
    }
  }
  return PLATE_SIZES_KG.filter((size) => active.has(size));
}

function sanitizeHomePlatePairs(value: unknown): Record<number, number> {
  if (!isRecord(value)) {
    return { ...DEFAULT_HOME_PLATE_PAIRS };
  }
  const pairs: Record<number, number> = {};
  for (const size of PLATE_SIZES_KG) {
    pairs[size] = sanitizePairCount(value[String(size)]);
  }
  return pairs;
}

function normalizeEquipment(raw: unknown): EquipmentSettings {
  if (!isRecord(raw)) {
    return cloneDefaultEquipmentSettings();
  }
  const environment = isEquipmentEnvironment(raw.environment)
    ? raw.environment
    : DEFAULT_APP_SETTINGS.equipment.environment;
  const barWeightPreset = isBarWeightPreset(raw.barWeightPreset)
    ? raw.barWeightPreset
    : DEFAULT_APP_SETTINGS.equipment.barWeightPreset;
  const customBarWeightKg = normalizeCustomBarWeightKg(
    raw.customBarWeightKg
  );
  const barWeightKg =
    barWeightPreset === 'custom'
      ? customBarWeightKg
      : Number(barWeightPreset);

  return {
    environment,
    barWeightKg,
    barWeightPreset,
    customBarWeightKg,
    commercialPlates: sanitizeCommercialPlates(raw.commercialPlates),
    homePlatePairs: sanitizeHomePlatePairs(raw.homePlatePairs),
  };
}

/** Defensive parse so corrupt or older payloads never crash the app. */
export function normalizeAppSettings(raw: unknown): AppSettings {
  if (!isRecord(raw)) {
    return cloneDefaultSettings();
  }
  return {
    theme: isThemeSetting(raw.theme)
      ? raw.theme
      : DEFAULT_APP_SETTINGS.theme,
    feedback: isFeedbackSetting(raw.feedback)
      ? raw.feedback
      : DEFAULT_APP_SETTINGS.feedback,
    equipment: normalizeEquipment(raw.equipment),
  };
}

export function computeHomeMaxLoadKg(
  barWeightKg: number,
  homePlatePairs: Readonly<Record<number, number>>
): number {
  const bar =
    Number.isFinite(barWeightKg) && barWeightKg > 0
      ? barWeightKg
      : DEFAULT_APP_SETTINGS.equipment.barWeightKg;
  const pairs = sanitizeHomePlatePairs(homePlatePairs);
  const platesTotal = PLATE_SIZES_KG.reduce(
    (total, size) => total + size * 2 * (pairs[size] ?? 0),
    0
  );
  return roundPlateWeight(bar + platesTotal);
}

export function getSmallestActivePlateKg(
  commercialPlates: readonly number[]
): number | null {
  const active = new Set<PlateSizeKg>();
  if (Array.isArray(commercialPlates)) {
    for (const item of commercialPlates) {
      if (isPlateSizeKg(item)) {
        active.add(item);
      }
    }
  }
  const activeSizes = PLATE_SIZES_KG.filter((size) => active.has(size));
  return activeSizes.length > 0
    ? activeSizes[activeSizes.length - 1]
    : null;
}

export function deriveEquipmentConfig(
  equipment: EquipmentSettings
): EquipmentConfig {
  const barWeightKg =
    Number.isFinite(equipment.barWeightKg) && equipment.barWeightKg > 0
      ? equipment.barWeightKg
      : DEFAULT_APP_SETTINGS.equipment.barWeightKg;

  if (equipment.environment === 'home') {
    const pairs = sanitizeHomePlatePairs(equipment.homePlatePairs);
    const availablePlatesKg: number[] = [];
    const platePairLimits: Record<number, number> = {};
    for (const size of PLATE_SIZES_KG) {
      const count = pairs[size] ?? 0;
      if (count > 0) {
        availablePlatesKg.push(size);
        platePairLimits[size] = count;
      }
    }
    return {
      environment: 'home',
      barWeightKg,
      availablePlatesKg,
      platePairLimits,
      maxLoadKg: computeHomeMaxLoadKg(barWeightKg, pairs),
    };
  }

  const active = new Set(sanitizeCommercialPlates(equipment.commercialPlates));
  return {
    environment: 'commercial',
    barWeightKg,
    availablePlatesKg: PLATE_SIZES_KG.filter((size) => active.has(size)),
    maxLoadKg: null,
  };
}

/** Pure mapping from the two-state feedback setting to the existing cue mode vocabulary. */
export function mapFeedbackToCueMode(
  feedback: FeedbackSetting
): FeedbackCueMode {
  return feedback === 'tactile_only'
    ? 'haptics-only'
    : 'sound-and-haptics';
}
