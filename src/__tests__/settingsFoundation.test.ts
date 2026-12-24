import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AVAILABLE_PLATES_HELPER,
  BAR_WEIGHT_OPTION_LABELS,
  CUSTOM_WEIGHT_VALIDATION_NOTE,
  ENVIRONMENT_LABELS,
  EQUIPMENT_TITLE,
  FEEDBACK_LABELS,
  SETTINGS_TITLE,
  THEME_LABELS,
  formatEquipmentSummary,
  formatMaxBarLoadKg,
  formatPlateTileAccessibilityLabel,
  formatPlateTileLabel,
} from '../copy/settingsCopy';
import { fmtKg, formatWeightKg } from '../copy/weight';
import {
  BAR_WEIGHT_PRESETS_KG,
  CUSTOM_BAR_WEIGHT_MAX_KG,
  DEFAULT_APP_SETTINGS,
  DEFAULT_COMMERCIAL_PLATES,
  DEFAULT_HOME_PLATE_PAIRS,
  PLATE_SIZES_KG,
  cloneDefaultSettings,
  computeHomeMaxLoadKg,
  deriveEquipmentConfig,
  formatCustomBarWeightDraft,
  getSmallestActivePlateKg,
  isValidCustomBarWeightKg,
  mapFeedbackToCueMode,
  normalizeAppSettings,
  parseCustomBarWeightKg,
  type EquipmentSettings,
} from '../settings/settings';
import {
  SETTINGS_STORAGE_KEY,
  clearSettingsStorage,
  flushSettingsPersistence,
  loadSettings,
  saveSettings,
} from '../storage/settingsStorage';
import {
  getCurrentSettings,
  getEquipmentConfig,
  hydrateSettingsFromStorage,
  selectAppSettings,
  useSettingsStore,
} from '../store/settingsStore';
import { darkPalette, lightPalette } from '../theme/tokens';

function resetSettingsStore(): void {
  const defaults = cloneDefaultSettings();
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: false,
  });
}

describe('Settings foundation', () => {
  beforeEach(async () => {
    await flushSettingsPersistence();
    await AsyncStorage.clear();
    resetSettingsStore();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await flushSettingsPersistence();
  });

  describe('defaults and copy', () => {
    it('exposes default settings and deep-clones them', () => {
      expect(DEFAULT_APP_SETTINGS.theme).toBe('system');
      expect(DEFAULT_APP_SETTINGS.feedback).toBe('sound_and_haptics');
      expect(DEFAULT_APP_SETTINGS.equipment).toMatchObject({
        environment: 'commercial',
        barWeightKg: 20,
        barWeightPreset: '20',
        customBarWeightKg: 20,
      });
      expect(DEFAULT_APP_SETTINGS.equipment.commercialPlates).toEqual(
        DEFAULT_COMMERCIAL_PLATES
      );
      expect(DEFAULT_APP_SETTINGS.equipment.homePlatePairs).toEqual(
        DEFAULT_HOME_PLATE_PAIRS
      );
      expect(PLATE_SIZES_KG).toEqual([25, 20, 15, 10, 5, 2.5, 1.25, 0.5]);
      expect(BAR_WEIGHT_PRESETS_KG).toEqual([20, 15, 10]);
      expect(CUSTOM_BAR_WEIGHT_MAX_KG).toBe(50);

      const clone = cloneDefaultSettings();
      expect(clone).toEqual(DEFAULT_APP_SETTINGS);
      expect(clone).not.toBe(DEFAULT_APP_SETTINGS);
      expect(clone.equipment).not.toBe(DEFAULT_APP_SETTINGS.equipment);
      expect(clone.equipment.commercialPlates).not.toBe(
        DEFAULT_APP_SETTINGS.equipment.commercialPlates
      );
      expect(clone.equipment.homePlatePairs).not.toBe(
        DEFAULT_APP_SETTINGS.equipment.homePlatePairs
      );

      clone.equipment.commercialPlates.push(0.5);
      clone.equipment.homePlatePairs[25] = 4;
      expect(DEFAULT_APP_SETTINGS.equipment.commercialPlates).not.toContain(
        0.5
      );
      expect(DEFAULT_APP_SETTINGS.equipment.homePlatePairs[25]).toBe(0);
    });

    it('defines sentence-case settings copy and exact validation note', () => {
      expect(SETTINGS_TITLE).toBe('Settings');
      expect(EQUIPMENT_TITLE).toBe('Equipment & plates');
      expect(THEME_LABELS).toEqual({
        light: 'Light',
        dark: 'Dark',
        system: 'System',
      });
      expect(FEEDBACK_LABELS).toEqual({
        sound_and_haptics: 'Sound & haptics',
        tactile_only: 'Tactile only',
      });
      expect(ENVIRONMENT_LABELS).toEqual({
        commercial: 'Commercial gym',
        home: 'Home rack',
      });
      expect(BAR_WEIGHT_OPTION_LABELS).toEqual({
        '20': '20 kg',
        '15': '15 kg',
        '10': '10 kg',
        custom: 'Custom',
      });
      expect(CUSTOM_WEIGHT_VALIDATION_NOTE).toBe('Enter 0.5–50 kg');
      expect(AVAILABLE_PLATES_HELPER).toBe('Tap the sizes stocked here.');
      expect(formatPlateTileLabel(2.5)).toBe('2.5 kg');
      expect(formatPlateTileAccessibilityLabel(2.5)).toBe('2.5 kg plate');
      expect(formatMaxBarLoadKg(97.5)).toBe('97.5 kg');
    });
  });

  describe('custom bar weight parsing', () => {
    it('validates and parses custom bar weight boundaries', () => {
      expect(isValidCustomBarWeightKg(0)).toBe(false);
      expect(isValidCustomBarWeightKg(60)).toBe(false);
      expect(isValidCustomBarWeightKg(-1)).toBe(false);
      expect(isValidCustomBarWeightKg(Number.NaN)).toBe(false);
      expect(isValidCustomBarWeightKg(Number.POSITIVE_INFINITY)).toBe(false);
      expect(isValidCustomBarWeightKg('7')).toBe(false);
      expect(isValidCustomBarWeightKg(0.5)).toBe(true);
      expect(isValidCustomBarWeightKg(50)).toBe(true);

      expect(parseCustomBarWeightKg('')).toBeNull();
      expect(parseCustomBarWeightKg('   ')).toBeNull();
      expect(parseCustomBarWeightKg('0')).toBeNull();
      expect(parseCustomBarWeightKg('60')).toBeNull();
      expect(parseCustomBarWeightKg('-7')).toBeNull();
      expect(parseCustomBarWeightKg('abc')).toBeNull();
      expect(parseCustomBarWeightKg('Infinity')).toBeNull();
      expect(parseCustomBarWeightKg('50.01')).toBeNull();
      expect(parseCustomBarWeightKg('7')).toBe(7);
      expect(parseCustomBarWeightKg(' 7.5 ')).toBe(7.5);
      expect(parseCustomBarWeightKg('7,5')).toBe(7.5);
      expect(parseCustomBarWeightKg('12.345')).toBe(12.35);
      expect(parseCustomBarWeightKg('50')).toBe(50);

      expect(formatCustomBarWeightDraft(7)).toBe('7');
      expect(formatCustomBarWeightDraft(7.5)).toBe('7.5');
      expect(fmtKg(20)).toBe(formatWeightKg(20));
      expect(fmtKg(20)).toBe('20');
    });
  });

  describe('normalization', () => {
    it('normalizes corrupt payloads to defaults', () => {
      const defaults = cloneDefaultSettings();
      expect(normalizeAppSettings(null)).toEqual(defaults);
      expect(normalizeAppSettings('not settings')).toEqual(defaults);
      expect(normalizeAppSettings([])).toEqual(defaults);
      expect(
        normalizeAppSettings({
          theme: 'neon',
          feedback: 'loud',
          equipment: {
            environment: 'moon',
            barWeightPreset: '99',
            customBarWeightKg: 99,
            commercialPlates: 'all',
            homePlatePairs: [],
          },
        })
      ).toEqual(defaults);
      expect(
        normalizeAppSettings({
          equipment: null,
        })
      ).toEqual(defaults);
    });

    it('sanitizes partial and out-of-range settings', () => {
      const normalized = normalizeAppSettings({
        theme: 'dark',
        feedback: 'tactile_only',
        equipment: {
          environment: 'home',
          barWeightPreset: 'custom',
          barWeightKg: 999,
          customBarWeightKg: 7.555,
          commercialPlates: [5, 25, 5, 99, '10', 2.5],
          homePlatePairs: { 25: 2, 20: 99, 15: -3, 10: 2.7, 5: '4' },
        },
      });

      expect(normalized).toEqual({
        theme: 'dark',
        feedback: 'tactile_only',
        equipment: {
          environment: 'home',
          barWeightKg: 7.56,
          barWeightPreset: 'custom',
          customBarWeightKg: 7.56,
          commercialPlates: [25, 5, 2.5],
          homePlatePairs: {
            25: 2,
            20: 20,
            15: 0,
            10: 3,
            5: 0,
            2.5: 0,
            1.25: 0,
            0.5: 0,
          },
        },
      });
    });

    it('keeps custom weight while applying standard presets and defaults missing home sizes', () => {
      const preset15 = normalizeAppSettings({
        equipment: {
          barWeightPreset: '15',
          barWeightKg: 20,
          customBarWeightKg: 7.5,
        },
      });
      expect(preset15.equipment).toMatchObject({
        barWeightPreset: '15',
        barWeightKg: 15,
        customBarWeightKg: 7.5,
      });

      const preset20 = normalizeAppSettings({
        equipment: {
          barWeightPreset: '20',
          barWeightKg: 15,
          customBarWeightKg: 7.5,
        },
      });
      expect(preset20.equipment).toMatchObject({
        barWeightPreset: '20',
        barWeightKg: 20,
        customBarWeightKg: 7.5,
      });

      const customFallback = normalizeAppSettings({
        equipment: {
          barWeightPreset: 'custom',
          customBarWeightKg: 60,
          barWeightKg: 60,
        },
      });
      expect(customFallback.equipment).toMatchObject({
        barWeightPreset: 'custom',
        customBarWeightKg: 20,
        barWeightKg: 20,
      });

      const partialPairs = normalizeAppSettings({
        equipment: { homePlatePairs: { 20: 2 } },
      });
      expect(partialPairs.equipment.homePlatePairs).toEqual({
        25: 0,
        20: 2,
        15: 0,
        10: 0,
        5: 0,
        2.5: 0,
        1.25: 0,
        0.5: 0,
      });
    });
  });

  describe('equipment summaries and derivation', () => {
    it('formats commercial summaries with smallest plate and bar-only fallback', () => {
      expect(formatEquipmentSummary(DEFAULT_APP_SETTINGS.equipment)).toBe(
        `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(20)} kg bar · down to ${fmtKg(
          1.25
        )} kg`
      );

      const barOnly: EquipmentSettings = {
        ...DEFAULT_APP_SETTINGS.equipment,
        commercialPlates: [],
      };
      expect(formatEquipmentSummary(barOnly)).toBe(
        `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(20)} kg bar · bar only`
      );
      expect(getSmallestActivePlateKg([25, 5, 2.5])).toBe(2.5);
      expect(getSmallestActivePlateKg([])).toBeNull();
    });

    it('formats home summaries and computes max load with custom weights', () => {
      expect(computeHomeMaxLoadKg(20, DEFAULT_HOME_PLATE_PAIRS)).toBe(97.5);

      const homeDefault: EquipmentSettings = {
        ...DEFAULT_APP_SETTINGS.equipment,
        environment: 'home',
      };
      expect(formatEquipmentSummary(homeDefault)).toBe(
        `${ENVIRONMENT_LABELS.home} · ${fmtKg(20)} kg bar · ${fmtKg(
          97.5
        )} kg max`
      );

      const homeCustom: EquipmentSettings = {
        ...DEFAULT_APP_SETTINGS.equipment,
        environment: 'home',
        barWeightPreset: 'custom',
        customBarWeightKg: 7,
        barWeightKg: 7,
        homePlatePairs: { ...DEFAULT_HOME_PLATE_PAIRS, 20: 2 },
      };
      expect(computeHomeMaxLoadKg(7, homeCustom.homePlatePairs)).toBe(124.5);
      expect(formatEquipmentSummary(homeCustom)).toBe(
        `${ENVIRONMENT_LABELS.home} · ${fmtKg(7)} kg bar · ${fmtKg(
          124.5
        )} kg max`
      );

      expect(
        computeHomeMaxLoadKg(20, {
          25: 2,
          20: 0,
          15: 0,
          10: 0,
          5: 0,
          2.5: 0,
          1.25: 0,
          0.5: 0,
        })
      ).toBe(120);
    });

    it('derives unlimited commercial plates versus home pair limits', () => {
      const commercial = deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment);
      expect(commercial).toEqual({
        environment: 'commercial',
        barWeightKg: 20,
        availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
        maxLoadKg: null,
      });
      expect('platePairLimits' in commercial).toBe(false);

      const home = deriveEquipmentConfig({
        ...DEFAULT_APP_SETTINGS.equipment,
        environment: 'home',
      });
      expect(home).toEqual({
        environment: 'home',
        barWeightKg: 20,
        availablePlatesKg: [20, 10, 5, 2.5, 1.25],
        platePairLimits: { 20: 1, 10: 1, 5: 1, 2.5: 1, 1.25: 1 },
        maxLoadKg: 97.5,
      });

      const barOnlyCommercial = deriveEquipmentConfig({
        ...DEFAULT_APP_SETTINGS.equipment,
        commercialPlates: [],
      });
      expect(barOnlyCommercial.availablePlatesKg).toEqual([]);
      expect(barOnlyCommercial.maxLoadKg).toBeNull();
    });

    it('maps the feedback setting to existing cue mode vocabulary', () => {
      expect(mapFeedbackToCueMode('sound_and_haptics')).toBe(
        'sound-and-haptics'
      );
      expect(mapFeedbackToCueMode('tactile_only')).toBe('haptics-only');
    });
  });

  describe('settings persistence', () => {
    it('round-trips normalized settings through AsyncStorage', async () => {
      const settings = cloneDefaultSettings();
      settings.theme = 'dark';
      settings.feedback = 'tactile_only';
      settings.equipment.environment = 'home';
      settings.equipment.homePlatePairs[20] = 2;
      settings.equipment.barWeightPreset = 'custom';
      settings.equipment.customBarWeightKg = 7;
      settings.equipment.barWeightKg = 7;

      await saveSettings(settings);
      await flushSettingsPersistence();

      const normalized = normalizeAppSettings(settings);
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(normalized)
      );
      expect(await loadSettings()).toEqual(normalized);

      await clearSettingsStorage();
      expect(await loadSettings()).toBeNull();
    });

    it('returns null for corrupt stored JSON', async () => {
      await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, '{oops');
      expect(await loadSettings()).toBeNull();
    });

    it('hydrates the store from storage, clones values, and retains state when empty', async () => {
      const settings = cloneDefaultSettings();
      settings.theme = 'light';
      settings.feedback = 'tactile_only';
      settings.equipment.environment = 'home';

      await saveSettings(settings);
      await flushSettingsPersistence();
      resetSettingsStore();
      expect(useSettingsStore.getState().hydrated).toBe(false);

      const hydrated = await hydrateSettingsFromStorage();
      expect(hydrated).toEqual(normalizeAppSettings(settings));
      expect(selectAppSettings(useSettingsStore.getState())).toEqual(
        normalizeAppSettings(settings)
      );
      expect(useSettingsStore.getState().hydrated).toBe(true);
      expect(useSettingsStore.getState().equipment).not.toBe(
        hydrated?.equipment
      );

      await clearSettingsStorage();
      useSettingsStore.setState({
        theme: 'dark',
        feedback: 'sound_and_haptics',
        hydrated: false,
      });
      const missing = await useSettingsStore.getState().hydrateSettings();
      expect(missing).toBeNull();
      expect(useSettingsStore.getState().theme).toBe('dark');
      expect(useSettingsStore.getState().feedback).toBe('sound_and_haptics');
      expect(useSettingsStore.getState().hydrated).toBe(true);
    });
  });

  describe('settings store actions', () => {
    it('updates and persists theme and feedback immediately', async () => {
      useSettingsStore.getState().setTheme('dark');
      useSettingsStore.getState().setFeedback('tactile_only');

      expect(useSettingsStore.getState()).toMatchObject({
        theme: 'dark',
        feedback: 'tactile_only',
      });

      await flushSettingsPersistence();
      expect(await loadSettings()).toMatchObject({
        theme: 'dark',
        feedback: 'tactile_only',
      });
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        SETTINGS_STORAGE_KEY,
        expect.any(String)
      );
    });

    it('preserves custom bar weight across preset toggles and retains environment settings', () => {
      useSettingsStore.getState().setEnvironment('home');
      useSettingsStore.getState().setCustomBarWeightKg(7.555);
      expect(getCurrentSettings().equipment).toMatchObject({
        environment: 'home',
        barWeightPreset: 'custom',
        customBarWeightKg: 7.56,
        barWeightKg: 7.56,
      });

      useSettingsStore.getState().setBarWeightPreset('15');
      expect(getCurrentSettings().equipment).toMatchObject({
        environment: 'home',
        barWeightPreset: '15',
        barWeightKg: 15,
        customBarWeightKg: 7.56,
      });
      expect(getCurrentSettings().equipment.homePlatePairs).toEqual(
        DEFAULT_HOME_PLATE_PAIRS
      );

      useSettingsStore.getState().setBarWeightPreset('20');
      expect(getCurrentSettings().equipment).toMatchObject({
        barWeightPreset: '20',
        barWeightKg: 20,
        customBarWeightKg: 7.56,
      });

      useSettingsStore.getState().setBarWeightPreset('10');
      expect(getCurrentSettings().equipment).toMatchObject({
        barWeightPreset: '10',
        barWeightKg: 10,
        customBarWeightKg: 7.56,
      });

      useSettingsStore.getState().setBarWeightPreset('custom');
      expect(getCurrentSettings().equipment).toMatchObject({
        environment: 'home',
        barWeightPreset: 'custom',
        barWeightKg: 7.56,
        customBarWeightKg: 7.56,
      });

      useSettingsStore.getState().setEnvironment('commercial');
      expect(getCurrentSettings().equipment.environment).toBe('commercial');
      expect(getCurrentSettings().equipment.commercialPlates).toEqual(
        DEFAULT_COMMERCIAL_PLATES
      );
      expect(getCurrentSettings().equipment.homePlatePairs).toEqual(
        DEFAULT_HOME_PLATE_PAIRS
      );
    });

    it('clamps and rounds custom bar weight values', () => {
      useSettingsStore.getState().setCustomBarWeightKg(60);
      expect(getCurrentSettings().equipment).toMatchObject({
        customBarWeightKg: 50,
        barWeightKg: 50,
        barWeightPreset: 'custom',
      });

      useSettingsStore.getState().setCustomBarWeightKg(7);
      expect(getCurrentSettings().equipment).toMatchObject({
        customBarWeightKg: 7,
        barWeightKg: 7,
        barWeightPreset: 'custom',
      });
    });

    it('updates commercial plates and home pairs with clamping and derives config', () => {
      const store = useSettingsStore.getState();
      store.setCommercialPlateEnabled(0.5, true);
      expect(getCurrentSettings().equipment.commercialPlates).toEqual([
        25, 20, 15, 10, 5, 2.5, 1.25, 0.5,
      ]);

      store.setCommercialPlateEnabled(0.5, false);
      expect(getCurrentSettings().equipment.commercialPlates).toEqual([
        25, 20, 15, 10, 5, 2.5, 1.25,
      ]);

      store.toggleCommercialPlate(25);
      expect(getCurrentSettings().equipment.commercialPlates).toEqual([
        20, 15, 10, 5, 2.5, 1.25,
      ]);

      store.toggleCommercialPlate(25);
      expect(getCurrentSettings().equipment.commercialPlates).toEqual([
        25, 20, 15, 10, 5, 2.5, 1.25,
      ]);

      store.setEnvironment('home');
      store.setCustomBarWeightKg(7);
      store.setHomePlatePairs(20, 2);

      expect(getCurrentSettings().equipment.homePlatePairs).toEqual({
        ...DEFAULT_HOME_PLATE_PAIRS,
        20: 2,
      });
      expect(formatEquipmentSummary(getCurrentSettings().equipment)).toBe(
        `${ENVIRONMENT_LABELS.home} · ${fmtKg(7)} kg bar · ${fmtKg(
          124.5
        )} kg max`
      );
      expect(getEquipmentConfig()).toMatchObject({
        environment: 'home',
        barWeightKg: 7,
        maxLoadKg: 124.5,
        platePairLimits: { 20: 2, 10: 1, 5: 1, 2.5: 1, 1.25: 1 },
      });

      store.setHomePlatePairs(20, 99);
      expect(getCurrentSettings().equipment.homePlatePairs[20]).toBe(20);
      store.setHomePlatePairs(20, -3);
      expect(getCurrentSettings().equipment.homePlatePairs[20]).toBe(0);
      store.setHomePlatePairs(20, 2.7);
      expect(getCurrentSettings().equipment.homePlatePairs[20]).toBe(3);
    });

    it('returns cloned snapshots from selectors', () => {
      const snapshot = getCurrentSettings();
      snapshot.equipment.commercialPlates.push(0.5);
      snapshot.equipment.homePlatePairs[25] = 9;

      expect(getCurrentSettings().equipment.commercialPlates).not.toContain(
        0.5
      );
      expect(getCurrentSettings().equipment.homePlatePairs[25]).toBe(0);
      expect(selectAppSettings(useSettingsStore.getState())).toEqual(
        getCurrentSettings()
      );
    });
  });

  describe('theme selection tokens', () => {
    it('adds Option A selection tokens without altering existing selection tokens', () => {
      expect(lightPalette.selectionFill).toBe('#ECFDF5');
      expect(lightPalette.selectionBorder).toBe('#10B981');
      expect(lightPalette.selectionInk).toBe('#047857');

      expect(darkPalette.selectionFill).toBe('#0D2820');
      expect(darkPalette.selectionBorder).toBe('#10B981');
      expect(darkPalette.selectionInk).toBe('#34D399');

      expect(lightPalette.selectedTint).toBe('#ECFDF5');
      expect(lightPalette.selectedBorder).toBe('#059669');
      expect(darkPalette.selectedTint).toBe('#064E3B');
      expect(darkPalette.selectedBorder).toBe('#34D399');
    });
  });
});
