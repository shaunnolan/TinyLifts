import { create } from 'zustand';
import {
  AppSettings,
  BarWeightPreset,
  DEFAULT_APP_SETTINGS,
  EquipmentConfig,
  EquipmentEnvironment,
  EquipmentSettings,
  FeedbackSetting,
  MAX_HOME_PLATE_PAIRS,
  PLATE_SIZES_KG,
  ThemeSetting,
  clampCustomBarWeightKg,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  isBarWeightPreset,
  isEquipmentEnvironment,
  isFeedbackSetting,
  isPlateSizeKg,
  isThemeSetting,
  isValidCustomBarWeightKg,
  normalizeAppSettings,
} from '../settings/settings';
import {
  flushSettingsPersistence,
  loadSettings,
  saveSettings,
} from '../storage/settingsStorage';

export type {
  AppSettings,
  BarWeightPreset,
  EquipmentConfig,
  EquipmentEnvironment,
  EquipmentSettings,
  FeedbackSetting,
  ThemeSetting,
} from '../settings/settings';
export { flushSettingsPersistence };

export interface SettingsStoreState {
  theme: ThemeSetting;
  feedback: FeedbackSetting;
  equipment: EquipmentSettings;
  hydrated: boolean;
  setTheme: (theme: ThemeSetting) => void;
  setFeedback: (feedback: FeedbackSetting) => void;
  setEnvironment: (environment: EquipmentEnvironment) => void;
  setBarWeightPreset: (preset: BarWeightPreset) => void;
  setCustomBarWeightKg: (value: number) => void;
  setCommercialPlateEnabled: (size: number, enabled: boolean) => void;
  toggleCommercialPlate: (size: number) => void;
  setHomePlatePairs: (size: number, count: number) => void;
  hydrateSettings: () => Promise<AppSettings | null>;
}

function cloneEquipment(equipment: EquipmentSettings): EquipmentSettings {
  return {
    ...equipment,
    commercialPlates: [...equipment.commercialPlates],
    homePlatePairs: { ...equipment.homePlatePairs },
  };
}

export function selectAppSettings(
  state: Pick<SettingsStoreState, 'theme' | 'feedback' | 'equipment'>
): AppSettings {
  return {
    theme: state.theme,
    feedback: state.feedback,
    equipment: cloneEquipment(state.equipment),
  };
}

function commercialPlatesWith(
  current: readonly number[],
  size: number,
  enabled: boolean
): number[] {
  const active = new Set(
    current.filter((plate): plate is number => isPlateSizeKg(plate))
  );
  if (enabled) {
    active.add(size);
  } else {
    active.delete(size);
  }
  return PLATE_SIZES_KG.filter((plate) => active.has(plate));
}

function clampPairCount(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(
    MAX_HOME_PLATE_PAIRS,
    Math.max(0, Math.round(value))
  );
}

function homePairsWith(
  current: Readonly<Record<number, number>>,
  size: number,
  count: number
): Record<number, number> {
  const next: Record<number, number> = {};
  for (const plateSize of PLATE_SIZES_KG) {
    next[plateSize] =
      plateSize === size
        ? count
        : clampPairCount(current[plateSize] ?? 0);
  }
  return next;
}

function persist(get: () => SettingsStoreState): void {
  void saveSettings(selectAppSettings(get()));
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => {
  const defaults = cloneDefaultSettings();

  return {
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: false,

    setTheme: (theme) => {
      if (!isThemeSetting(theme)) {
        return;
      }
      set({ theme });
      persist(get);
    },

    setFeedback: (feedback) => {
      if (!isFeedbackSetting(feedback)) {
        return;
      }
      set({ feedback });
      persist(get);
    },

    setEnvironment: (environment) => {
      if (!isEquipmentEnvironment(environment)) {
        return;
      }
      set((state) => ({
        equipment: { ...state.equipment, environment },
      }));
      persist(get);
    },

    setBarWeightPreset: (preset) => {
      if (!isBarWeightPreset(preset)) {
        return;
      }
      set((state) => {
        const customBarWeightKg = isValidCustomBarWeightKg(
          state.equipment.customBarWeightKg
        )
          ? state.equipment.customBarWeightKg
          : DEFAULT_APP_SETTINGS.equipment.customBarWeightKg;
        const barWeightKg =
          preset === 'custom' ? customBarWeightKg : Number(preset);
        return {
          equipment: {
            ...state.equipment,
            barWeightKg,
            barWeightPreset: preset,
          },
        };
      });
      persist(get);
    },

    setCustomBarWeightKg: (value) => {
      const customBarWeightKg = clampCustomBarWeightKg(value);
      set((state) => ({
        equipment: {
          ...state.equipment,
          customBarWeightKg,
          barWeightKg: customBarWeightKg,
          barWeightPreset: 'custom',
        },
      }));
      persist(get);
    },

    setCommercialPlateEnabled: (size, enabled) => {
      if (!isPlateSizeKg(size)) {
        return;
      }
      set((state) => ({
        equipment: {
          ...state.equipment,
          commercialPlates: commercialPlatesWith(
            state.equipment.commercialPlates,
            size,
            enabled
          ),
        },
      }));
      persist(get);
    },

    toggleCommercialPlate: (size) => {
      if (!isPlateSizeKg(size)) {
        return;
      }
      set((state) => ({
        equipment: {
          ...state.equipment,
          commercialPlates: commercialPlatesWith(
            state.equipment.commercialPlates,
            size,
            !state.equipment.commercialPlates.includes(size)
          ),
        },
      }));
      persist(get);
    },

    setHomePlatePairs: (size, count) => {
      if (!isPlateSizeKg(size)) {
        return;
      }
      const nextCount = clampPairCount(count);
      set((state) => ({
        equipment: {
          ...state.equipment,
          homePlatePairs: homePairsWith(
            state.equipment.homePlatePairs,
            size,
            nextCount
          ),
        },
      }));
      persist(get);
    },

    hydrateSettings: () => hydrateSettingsFromStorage(),
  };
});

export async function hydrateSettingsFromStorage(): Promise<AppSettings | null> {
  let stored: AppSettings | null = null;
  try {
    stored = await loadSettings();
  } catch {
    stored = null;
  }

  if (!stored) {
    useSettingsStore.setState({ hydrated: true });
    return null;
  }

  const normalized = normalizeAppSettings(stored);
  const equipment = cloneEquipment(normalized.equipment);
  useSettingsStore.setState({
    theme: normalized.theme,
    feedback: normalized.feedback,
    equipment,
    hydrated: true,
  });
  return {
    theme: normalized.theme,
    feedback: normalized.feedback,
    equipment: cloneEquipment(equipment),
  };
}

export function getCurrentSettings(): AppSettings {
  return selectAppSettings(useSettingsStore.getState());
}

export function getEquipmentConfig(): EquipmentConfig {
  return deriveEquipmentConfig(useSettingsStore.getState().equipment);
}

// Kick off one-time hydration at module load; failures leave current defaults.
void hydrateSettingsFromStorage();
