import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import EquipmentSettingsRoute from '../../app/settings/equipment';
import SettingsRoute from '../../app/settings/index';
import { EquipmentSettingsScreen } from '../components/settings/EquipmentSettingsScreen';
import { RootSettingsScreen } from '../components/settings/RootSettingsScreen';
import {
  GENTLE_REMINDERS_CARD_RADIUS,
  GENTLE_REMINDERS_CARD_TEST_ID,
} from '../components/settings/GentleRemindersSection';
import { SettingsEntryButton } from '../components/settings/SettingsEntryButton';
import {
  APPEARANCE_TITLE,
  AVAILABLE_PLATES_HELPER,
  AVAILABLE_PLATES_TITLE,
  BAR_WEIGHT_OPTION_LABELS,
  CUSTOM_WEIGHT_INPUT_ACCESSIBILITY_LABEL,
  CUSTOM_WEIGHT_VALIDATION_NOTE,
  ENVIRONMENT_LABELS,
  EQUIPMENT_ROW_TITLE,
  EQUIPMENT_TITLE,
  FEEDBACK_LABELS,
  FEEDBACK_TITLE,
  MAX_BAR_LOAD_TITLE,
  PAIRS_TITLE,
  PLATE_TILE_UNIT,
  SAVED_LOCALLY_CAPTION,
  SETTINGS_BACK_ACCESSIBILITY_LABEL,
  SETTINGS_OPEN_ACCESSIBILITY_LABEL,
  SETTINGS_TITLE,
  THEME_LABELS,
  formatEquipmentSummary,
  formatMaxBarLoadKg,
  formatPlateTileAccessibilityLabel,
  formatPlateTileLabel,
} from '../copy/settingsCopy';
import { fmtKg } from '../copy/weight';
import {
  GENTLE_REMINDERS_HEADING,
  GENTLE_REMINDERS_SUBTITLE,
} from '../copy/notificationsCopy';
import { GENTLE_REMINDER_ROWS } from '../notifications/notificationCopy';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_HOME_PLATE_PAIRS,
  MAX_HOME_PLATE_PAIRS,
  PLATE_SIZES_KG,
  cloneDefaultSettings,
  computeHomeMaxLoadKg,
  formatCustomBarWeightDraft,
} from '../settings/settings';
import { flushLedgerPersistence } from '../storage/ledgerStorage';
import { loadSettings } from '../storage/settingsStorage';
import { usePreferencesStore } from '../store/preferencesStore';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import { useSessionStore } from '../store/sessionStore';
import {
  flushSettingsPersistence,
  useSettingsStore,
} from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  radii,
  spacing,
} from '../theme/tokens';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => false),
  },
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function mockWindowWidth(width: number) {
  jest.spyOn(Dimensions, 'get').mockReturnValue({
    width,
    height: 844,
    scale: 1,
    fontScale: 1,
  });
}

async function renderWithProviders(
  node: React.ReactNode,
  theme: 'light' | 'dark' = 'light'
) {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference={theme}>{node}</ThemeProvider>
    </SafeAreaProvider>
  );
}

function resetStores() {
  const defaults = cloneDefaultSettings();
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: true,
  });
  usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
  useNotificationPreferencesStore.setState({
    anchors: { 'heading-home': false, 'sneakers-on': false },
    reengagement: false,
  });
  useSessionStore.setState({ feedbackMuted: false });
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function collectTestIds(node: unknown, ids: string[] = []): string[] {
  if (!node || typeof node !== 'object') {
    return ids;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectTestIds(child, ids));
    return ids;
  }
  const element = node as {
    props?: { testID?: string };
    children?: unknown[];
  };
  if (element.props?.testID) {
    ids.push(String(element.props.testID));
  }
  if (Array.isArray(element.children)) {
    element.children.forEach((child) => collectTestIds(child, ids));
  }
  return ids;
}

function expectCardTokens(
  node: { props: { style?: unknown } },
  palette: typeof lightPalette | typeof darkPalette
) {
  expect(flattenedStyle(node)).toMatchObject({
    backgroundColor: palette.card,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
  });
}

describe('Settings screens', () => {
  beforeEach(async () => {
    await flushSettingsPersistence();
    await flushLedgerPersistence();
    await AsyncStorage.clear();
    resetStores();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await flushSettingsPersistence();
    await flushLedgerPersistence();
    jest.restoreAllMocks();
  });

  describe('Root Settings screen', () => {
    it.each([
      { theme: 'light' as const, width: 390 },
      { theme: 'light' as const, width: 360 },
      { theme: 'dark' as const, width: 390 },
      { theme: 'dark' as const, width: 360 },
    ])(
      'renders four sections with exact tokens in $theme at $width px',
      async ({ theme, width }) => {
        mockWindowWidth(width);
        const onBack = jest.fn();
        const onOpenEquipment = jest.fn();
        const palette = theme === 'light' ? lightPalette : darkPalette;
        const screen = await renderWithProviders(
          <RootSettingsScreen
            onBack={onBack}
            onOpenEquipment={onOpenEquipment}
          />,
          theme
        );

        expect(
          flattenedStyle(screen.getByTestId('settings-screen'))
            .backgroundColor
        ).toBe(palette.canvas);
        expect(screen.getByText(SETTINGS_TITLE)).toBeTruthy();
        expect(screen.getByText(SAVED_LOCALLY_CAPTION)).toBeTruthy();
        expect(screen.getByText(APPEARANCE_TITLE)).toBeTruthy();
        expect(screen.getByText(FEEDBACK_TITLE)).toBeTruthy();
        expect(screen.getByText(EQUIPMENT_ROW_TITLE)).toBeTruthy();
        expect(screen.getByText(GENTLE_REMINDERS_HEADING)).toBeTruthy();
        expect(screen.getByText(GENTLE_REMINDERS_SUBTITLE)).toBeTruthy();

        for (const cardID of [
          'settings-appearance-card',
          'settings-feedback-card',
          'settings-equipment-card',
        ]) {
          expectCardTokens(screen.getByTestId(cardID), palette);
        }
        expect(
          flattenedStyle(screen.getByTestId(GENTLE_REMINDERS_CARD_TEST_ID))
        ).toMatchObject({
          backgroundColor: palette.card,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: GENTLE_REMINDERS_CARD_RADIUS,
          padding: 0,
        });

        const sectionOrder = collectTestIds(screen.toJSON());
        expect(
          sectionOrder.indexOf('settings-appearance-card')
        ).toBeLessThan(sectionOrder.indexOf('settings-feedback-card'));
        expect(
          sectionOrder.indexOf('settings-feedback-card')
        ).toBeLessThan(sectionOrder.indexOf('settings-equipment-card'));
        expect(
          sectionOrder.indexOf('settings-equipment-card')
        ).toBeLessThan(sectionOrder.indexOf(GENTLE_REMINDERS_CARD_TEST_ID));
        expect(
          sectionOrder.indexOf(GENTLE_REMINDERS_CARD_TEST_ID)
        ).toBeLessThan(sectionOrder.indexOf('settings-saved-caption'));

        expect(screen.getAllByRole('switch')).toHaveLength(
          GENTLE_REMINDER_ROWS.length
        );
        for (const row of GENTLE_REMINDER_ROWS) {
          expect(screen.getByText(row.label)).toBeTruthy();
          expect(screen.getByText(row.description)).toBeTruthy();
          const toggle = screen.getByTestId(row.testID);
          expect(toggle.props.accessibilityRole).toBe('switch');
          expect(toggle.props.accessibilityState).toMatchObject({
            checked: false,
          });
        }

        const backButton = screen.getByTestId('settings-back-button');
        expect(backButton.props.accessibilityLabel).toBe(
          SETTINGS_BACK_ACCESSIBILITY_LABEL
        );
        await fireEvent.press(backButton);
        expect(onBack).toHaveBeenCalledTimes(1);

        for (const label of Object.values(THEME_LABELS)) {
          expect(screen.getByText(label)).toBeTruthy();
        }
        for (const label of Object.values(FEEDBACK_LABELS)) {
          expect(screen.getByText(label)).toBeTruthy();
        }
        expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
        expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
        expect(screen.queryByText('✓')).toBeNull();
        expect(screen.queryByText('✔')).toBeNull();

        const selectedTheme = screen.getByTestId(`theme-option-${theme}`);
        expect(selectedTheme.props.accessibilityState).toMatchObject({
          selected: true,
        });
        expect(flattenedStyle(selectedTheme)).toMatchObject({
          backgroundColor: palette.selectionFill,
          borderColor: palette.selectionBorder,
          borderWidth: 1,
        });
        const selectedThemeLabel = within(selectedTheme).getByText(
          THEME_LABELS[theme]
        );
        expect(flattenedStyle(selectedThemeLabel)).toMatchObject({
          color: palette.selectionInk,
          fontFamily: fontFamilies.bold,
        });
        const unselectedThemeId =
          theme === 'light' ? 'theme-option-dark' : 'theme-option-light';
        expect(
          screen.getByTestId(unselectedThemeId).props.accessibilityState
        ).toMatchObject({ selected: false });

        const selectedFeedback = screen.getByTestId(
          'feedback-option-sound_and_haptics'
        );
        expect(selectedFeedback.props.accessibilityState).toMatchObject({
          selected: true,
        });
        expect(
          flattenedStyle(selectedFeedback).backgroundColor
        ).toBe(palette.selectionFill);

        const summary = formatEquipmentSummary(
          DEFAULT_APP_SETTINGS.equipment
        );
        const summaryNode = screen.getByText(summary);
        expect(summaryNode.props.numberOfLines).toBe(1);
        expect(summary).toBe(
          `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(
            20
          )} kg bar · down to ${fmtKg(1.25)} kg`
        );

        const equipmentRow = screen.getByTestId('settings-equipment-row');
        expect(equipmentRow.props.accessibilityRole).toBe('button');
        await fireEvent.press(equipmentRow);
        expect(onOpenEquipment).toHaveBeenCalledTimes(1);
        await screen.unmount();
      }
    );

    it('applies theme selection immediately and persists it', async () => {
      const screen = await renderWithProviders(
        <RootSettingsScreen />,
        'light'
      );
      expect(
        flattenedStyle(screen.getByTestId('settings-screen'))
          .backgroundColor
      ).toBe(lightPalette.canvas);

      await fireEvent.press(screen.getByTestId('theme-option-dark'));

      expect(useSettingsStore.getState().theme).toBe('dark');
      expect(
        flattenedStyle(screen.getByTestId('settings-screen'))
          .backgroundColor
      ).toBe(darkPalette.canvas);
      expect(
        screen.getByTestId('theme-option-dark').props.accessibilityState
      ).toMatchObject({ selected: true });
      expect(
        flattenedStyle(screen.getByTestId('theme-option-dark'))
          .backgroundColor
      ).toBe(darkPalette.selectionFill);
      const darkLabel = within(
        screen.getByTestId('theme-option-dark')
      ).getByText(THEME_LABELS.dark);
      expect(flattenedStyle(darkLabel).color).toBe(
        darkPalette.selectionInk
      );
      expect(
        screen.getByTestId('theme-option-light').props.accessibilityState
      ).toMatchObject({ selected: false });

      await flushSettingsPersistence();
      expect((await loadSettings())?.theme).toBe('dark');
      await screen.unmount();
    });

    it('updates the equipment summary live for commercial, bar-only, home, and custom states', async () => {
      const screen = await renderWithProviders(
        <RootSettingsScreen />,
        'light'
      );

      expect(
        screen.getByText(
          `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(
            20
          )} kg bar · down to ${fmtKg(1.25)} kg`
        )
      ).toBeTruthy();

      await act(async () => {
        for (const size of DEFAULT_APP_SETTINGS.equipment.commercialPlates) {
          useSettingsStore.getState().toggleCommercialPlate(size);
        }
      });
      expect(useSettingsStore.getState().equipment.commercialPlates).toEqual(
        []
      );
      expect(
        screen.getByText(
          `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(
            20
          )} kg bar · bar only`
        )
      ).toBeTruthy();

      await act(async () => {
        useSettingsStore.getState().setEnvironment('home');
      });
      expect(
        screen.getByText(
          `${ENVIRONMENT_LABELS.home} · ${fmtKg(
            20
          )} kg bar · ${fmtKg(97.5)} kg max`
        )
      ).toBeTruthy();

      await act(async () => {
        useSettingsStore.getState().setCustomBarWeightKg(7);
        useSettingsStore.getState().setHomePlatePairs(20, 2);
      });
      expect(
        computeHomeMaxLoadKg(
          7,
          useSettingsStore.getState().equipment.homePlatePairs
        )
      ).toBe(124.5);
      expect(
        screen.getByText(
          `${ENVIRONMENT_LABELS.home} · ${fmtKg(
            7
          )} kg bar · ${fmtKg(124.5)} kg max`
        )
      ).toBeTruthy();
      await screen.unmount();
    });

    it('shows down to 0.5 kg when the 0.5 kg plate is enabled', async () => {
      const screen = await renderWithProviders(
        <RootSettingsScreen />,
        'light'
      );
      expect(
        screen.getByText(
          `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(
            20
          )} kg bar · down to ${fmtKg(1.25)} kg`
        )
      ).toBeTruthy();

      await act(async () => {
        useSettingsStore.getState().setCommercialPlateEnabled(0.5, true);
      });

      expect(useSettingsStore.getState().equipment.commercialPlates).toContain(
        0.5
      );
      expect(
        screen.getByText(
          `${ENVIRONMENT_LABELS.commercial} · ${fmtKg(
            20
          )} kg bar · down to ${fmtKg(0.5)} kg`
        )
      ).toBeTruthy();
      await screen.unmount();
    });
  });

  describe('Equipment & plates screen', () => {
    it('renders the equipment header, back action, and compact 13px bar-weight labels at 360px', async () => {
      mockWindowWidth(360);
      const onBack = jest.fn();
      const screen = await renderWithProviders(
        <EquipmentSettingsScreen onBack={onBack} />,
        'light'
      );

      expect(screen.getByText(EQUIPMENT_TITLE)).toBeTruthy();
      expect(screen.getByText(AVAILABLE_PLATES_TITLE)).toBeTruthy();
      expect(screen.getByText(AVAILABLE_PLATES_HELPER)).toBeTruthy();
      expectCardTokens(
        screen.getByTestId('equipment-environment-card'),
        lightPalette
      );
      expectCardTokens(
        screen.getByTestId('equipment-bar-weight-card'),
        lightPalette
      );
      expectCardTokens(
        screen.getByTestId('equipment-plates-card'),
        lightPalette
      );

      const backButton = screen.getByTestId('settings-back-button');
      expect(backButton.props.accessibilityLabel).toBe(
        SETTINGS_BACK_ACCESSIBILITY_LABEL
      );
      await fireEvent.press(backButton);
      expect(onBack).toHaveBeenCalledTimes(1);

      for (const label of Object.values(BAR_WEIGHT_OPTION_LABELS)) {
        expect(screen.getByText(label)).toBeTruthy();
      }
      for (const label of Object.values(ENVIRONMENT_LABELS)) {
        expect(screen.getByText(label)).toBeTruthy();
      }
      expect(screen.queryByText('✓')).toBeNull();

      const defaultOption = screen.getByTestId('bar-weight-option-20');
      expect(defaultOption.props.accessibilityState).toMatchObject({
        selected: true,
      });
      expect(flattenedStyle(defaultOption)).toMatchObject({
        backgroundColor: lightPalette.selectionFill,
        borderColor: lightPalette.selectionBorder,
        borderWidth: 1,
      });
      const label = within(defaultOption).getByText(
        BAR_WEIGHT_OPTION_LABELS['20']
      );
      expect(flattenedStyle(label)).toMatchObject({
        fontSize: 13,
        color: lightPalette.selectionInk,
        fontFamily: fontFamilies.bold,
      });
      expect(screen.queryByTestId('custom-bar-weight-input')).toBeNull();
      await screen.unmount();
    });

    it('uses regular 14px bar-weight labels above 360px', async () => {
      mockWindowWidth(390);
      const screen = await renderWithProviders(
        <EquipmentSettingsScreen />,
        'light'
      );
      const label = within(
        screen.getByTestId('bar-weight-option-20')
      ).getByText(BAR_WEIGHT_OPTION_LABELS['20']);
      expect(flattenedStyle(label).fontSize).toBe(14);
      await screen.unmount();
    });

    it('styles active and inactive plate tiles, exposes selected/pressed state, and allows bar-only', async () => {
      const screen = await renderWithProviders(
        <EquipmentSettingsScreen />,
        'light'
      );

      const activeTile = screen.getByTestId('plate-tile-25');
      expect(activeTile.props.accessibilityLabel).toBe(
        formatPlateTileAccessibilityLabel(25)
      );
      expect(activeTile.props.accessibilityState).toMatchObject({
        selected: true,
      });
      expect(activeTile.props['aria-pressed']).toBe(true);
      expect(flattenedStyle(activeTile)).toMatchObject({
        backgroundColor: lightPalette.selectionFill,
        borderColor: lightPalette.selectionBorder,
        borderWidth: 2.5,
        borderStyle: 'solid',
        width: '22.5%',
        aspectRatio: 1,
        alignSelf: 'flex-start',
        borderRadius: 999,
      });
      expect(
        flattenedStyle(screen.getByTestId('plate-tile-inner-25'))
      ).toMatchObject({
        borderColor: '#A7F3D0',
        borderWidth: 1.5,
      });
      expect(
        flattenedStyle(within(activeTile).getByText('25'))
      ).toMatchObject({
        color: lightPalette.selectionInk,
        fontFamily: fontFamilies.bold,
      });
      expect(within(activeTile).getByText(PLATE_TILE_UNIT)).toBeTruthy();

      const inactiveTile = screen.getByTestId('plate-tile-0.5');
      expect(inactiveTile.props.accessibilityState).toMatchObject({
        selected: false,
      });
      expect(inactiveTile.props['aria-pressed']).toBe(false);
      expect(flattenedStyle(inactiveTile)).toMatchObject({
        backgroundColor: '#F4F7F9',
        borderColor: '#94A3B8',
        borderWidth: 1.5,
        borderStyle: 'dashed',
      });
      expect(screen.queryByTestId('plate-tile-inner-0.5')).toBeNull();
      expect(
        flattenedStyle(within(inactiveTile).getByText('0.5'))
      ).toMatchObject({ color: '#64748B' });
      expect(within(inactiveTile).getByText(PLATE_TILE_UNIT)).toBeTruthy();

      const smallActive = screen.getByTestId('plate-tile-1.25');
      expect(within(smallActive).getByText('1.25')).toBeTruthy();
      expect(within(smallActive).getByText(PLATE_TILE_UNIT)).toBeTruthy();

      await fireEvent.press(inactiveTile);
      expect(
        screen.getByTestId('plate-tile-0.5').props.accessibilityState
      ).toMatchObject({ selected: true });
      expect(screen.getByTestId('plate-tile-inner-0.5')).toBeTruthy();
      expect(useSettingsStore.getState().equipment.commercialPlates).toContain(
        0.5
      );

      for (const size of PLATE_SIZES_KG) {
        await fireEvent.press(screen.getByTestId(`plate-tile-${size}`));
      }
      for (const size of PLATE_SIZES_KG) {
        expect(
          screen.getByTestId(`plate-tile-${size}`).props.accessibilityState
        ).toMatchObject({ selected: false });
      }
      expect(useSettingsStore.getState().equipment.commercialPlates).toEqual(
        []
      );
      await screen.unmount();
    });

    it('uses the dark plate-tile and home max-load palette', async () => {
      const screen = await renderWithProviders(
        <EquipmentSettingsScreen />,
        'dark'
      );

      const activeTile = screen.getByTestId('plate-tile-25');
      expect(flattenedStyle(activeTile)).toMatchObject({
        backgroundColor: darkPalette.selectionFill,
        borderColor: darkPalette.selectionBorder,
        borderWidth: 2.5,
      });
      expect(
        flattenedStyle(screen.getByTestId('plate-tile-inner-25'))
      ).toMatchObject({ borderColor: '#065F46', borderWidth: 1.5 });
      expect(
        flattenedStyle(within(activeTile).getByText('25'))
      ).toMatchObject({ color: darkPalette.selectionInk });

      const inactiveTile = screen.getByTestId('plate-tile-0.5');
      expect(flattenedStyle(inactiveTile)).toMatchObject({
        backgroundColor: '#11161C',
        borderColor: '#475569',
        borderWidth: 1.5,
      });
      expect(
        flattenedStyle(within(inactiveTile).getByText('0.5'))
      ).toMatchObject({ color: '#64748B' });

      await fireEvent.press(screen.getByTestId('environment-option-home'));
      expect(
        flattenedStyle(screen.getByTestId('home-max-load')).backgroundColor
      ).toBe(darkPalette.selectionFill);
      expect(
        flattenedStyle(screen.getByTestId('home-max-load-value')).color
      ).toBe(darkPalette.selectionInk);
      await screen.unmount();
    });

    it('updates custom bar weight live, validates on blur, preserves last valid weight, and resets draft when reselected', async () => {
      const screen = await renderWithProviders(
        <EquipmentSettingsScreen />,
        'light'
      );
      expect(screen.queryByTestId('custom-bar-weight-input')).toBeNull();

      await fireEvent.press(screen.getByTestId('bar-weight-option-custom'));
      const initialInput = screen.getByTestId('custom-bar-weight-input');
      expect(initialInput.props.value).toBe(formatCustomBarWeightDraft(20));
      expect(initialInput.props.inputMode).toBe('decimal');
      expect(initialInput.props.keyboardType).toBe('decimal-pad');
      expect(initialInput.props.accessibilityLabel).toBe(
        CUSTOM_WEIGHT_INPUT_ACCESSIBILITY_LABEL
      );
      expect(flattenedStyle(initialInput).fontVariant).toEqual([
        'tabular-nums',
      ]);
      expect(useSettingsStore.getState().equipment).toMatchObject({
        barWeightPreset: 'custom',
        customBarWeightKg: 20,
        barWeightKg: 20,
      });

      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        '7'
      );
      expect(useSettingsStore.getState().equipment).toMatchObject({
        customBarWeightKg: 7,
        barWeightKg: 7,
        barWeightPreset: 'custom',
      });
      expect(
        screen.getByTestId('custom-bar-weight-input').props.value
      ).toBe('7');

      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        '7.5'
      );
      expect(useSettingsStore.getState().equipment).toMatchObject({
        customBarWeightKg: 7.5,
        barWeightKg: 7.5,
      });
      expect(
        screen.getByTestId('custom-bar-weight-input').props.value
      ).toBe('7.5');

      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        '60'
      );
      expect(
        screen.getByTestId('custom-bar-weight-input').props.value
      ).toBe('60');
      expect(useSettingsStore.getState().equipment.barWeightKg).toBe(7.5);
      expect(screen.queryByTestId('custom-bar-weight-error')).toBeNull();
      await fireEvent(screen.getByTestId('custom-bar-weight-input'), 'blur');
      expect(screen.getByTestId('custom-bar-weight-error')).toHaveTextContent(
        CUSTOM_WEIGHT_VALIDATION_NOTE
      );
      expect(useSettingsStore.getState().equipment.barWeightKg).toBe(7.5);

      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        '0'
      );
      await fireEvent(screen.getByTestId('custom-bar-weight-input'), 'blur');
      expect(screen.getByTestId('custom-bar-weight-error')).toBeTruthy();
      expect(useSettingsStore.getState().equipment.barWeightKg).toBe(7.5);

      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        ''
      );
      await fireEvent(screen.getByTestId('custom-bar-weight-input'), 'blur');
      expect(screen.getByTestId('custom-bar-weight-error')).toBeTruthy();
      expect(useSettingsStore.getState().equipment).toMatchObject({
        customBarWeightKg: 7.5,
        barWeightKg: 7.5,
      });

      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        '7.5'
      );
      expect(screen.queryByTestId('custom-bar-weight-error')).toBeNull();
      await fireEvent(screen.getByTestId('custom-bar-weight-input'), 'blur');
      expect(screen.queryByTestId('custom-bar-weight-error')).toBeNull();

      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        '60'
      );
      await fireEvent(screen.getByTestId('custom-bar-weight-input'), 'blur');
      expect(screen.getByTestId('custom-bar-weight-error')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('bar-weight-option-15'));
      expect(screen.queryByTestId('custom-bar-weight-input')).toBeNull();
      expect(useSettingsStore.getState().equipment).toMatchObject({
        barWeightPreset: '15',
        barWeightKg: 15,
        customBarWeightKg: 7.5,
      });

      await fireEvent.press(screen.getByTestId('bar-weight-option-custom'));
      expect(
        screen.getByTestId('custom-bar-weight-input').props.value
      ).toBe('7.5');
      expect(screen.queryByTestId('custom-bar-weight-error')).toBeNull();
      expect(useSettingsStore.getState().equipment).toMatchObject({
        barWeightPreset: 'custom',
        barWeightKg: 7.5,
        customBarWeightKg: 7.5,
      });
      await screen.unmount();
    });

    it('switches to home rack with steppers, bounds, max load strip, and preserves both environment configs', async () => {
      const screen = await renderWithProviders(
        <EquipmentSettingsScreen />,
        'light'
      );

      await fireEvent.press(screen.getByTestId('plate-tile-0.5'));
      expect(useSettingsStore.getState().equipment.commercialPlates).toContain(
        0.5
      );

      await fireEvent.press(screen.getByTestId('environment-option-home'));
      expect(screen.queryByTestId('plate-tile-25')).toBeNull();
      expect(screen.getByText(MAX_BAR_LOAD_TITLE)).toBeTruthy();
      expect(screen.getByText(PAIRS_TITLE)).toBeTruthy();
      expect(
        flattenedStyle(screen.getByTestId('home-max-load')).backgroundColor
      ).toBe(lightPalette.selectionFill);
      expect(
        screen.getByTestId('home-max-load-value').props.children
      ).toBe(formatMaxBarLoadKg(97.5));
      expect(
        flattenedStyle(screen.getByTestId('home-max-load-value'))
      ).toMatchObject({
        color: lightPalette.selectionInk,
        fontFamily: fontFamilies.bold,
        fontVariant: ['tabular-nums'],
      });

      for (const size of PLATE_SIZES_KG) {
        expect(
          screen.getByTestId(`home-pair-count-${size}`).props.children
        ).toBe(String(DEFAULT_HOME_PLATE_PAIRS[size]));
      }
      expect(screen.getAllByText(formatPlateTileLabel(0.5)).length).toBeGreaterThanOrEqual(1);

      const minus25 = screen.getByTestId('home-pair-minus-25');
      expect(minus25.props.accessibilityState).toMatchObject({
        disabled: true,
      });
      await fireEvent.press(minus25);
      expect(useSettingsStore.getState().equipment.homePlatePairs[25]).toBe(0);

      await fireEvent.press(screen.getByTestId('home-pair-plus-25'));
      expect(useSettingsStore.getState().equipment.homePlatePairs[25]).toBe(1);
      expect(
        screen.getByTestId('home-pair-minus-25').props.accessibilityState
      ).toMatchObject({ disabled: false });

      await act(async () => {
        useSettingsStore
          .getState()
          .setHomePlatePairs(25, MAX_HOME_PLATE_PAIRS - 1);
      });
      await fireEvent.press(screen.getByTestId('home-pair-plus-25'));
      expect(useSettingsStore.getState().equipment.homePlatePairs[25]).toBe(
        MAX_HOME_PLATE_PAIRS
      );
      expect(
        screen.getByTestId('home-pair-plus-25').props.accessibilityState
      ).toMatchObject({ disabled: true });
      await fireEvent.press(screen.getByTestId('home-pair-plus-25'));
      expect(useSettingsStore.getState().equipment.homePlatePairs[25]).toBe(
        MAX_HOME_PLATE_PAIRS
      );
      await fireEvent.press(screen.getByTestId('home-pair-minus-25'));
      expect(useSettingsStore.getState().equipment.homePlatePairs[25]).toBe(
        MAX_HOME_PLATE_PAIRS - 1
      );
      await act(async () => {
        useSettingsStore.getState().setHomePlatePairs(25, 0);
      });
      expect(
        screen.getByTestId('home-pair-count-25').props.children
      ).toBe('0');

      const orderBefore = collectTestIds(screen.toJSON());
      expect(orderBefore.indexOf('equipment-environment-card')).toBeLessThan(
        orderBefore.indexOf('equipment-bar-weight-card')
      );
      expect(orderBefore.indexOf('equipment-bar-weight-card')).toBeLessThan(
        orderBefore.indexOf('equipment-plates-card')
      );

      await fireEvent.press(screen.getByTestId('bar-weight-option-custom'));
      await fireEvent.changeText(
        screen.getByTestId('custom-bar-weight-input'),
        '7'
      );
      await fireEvent.press(screen.getByTestId('home-pair-plus-20'));
      expect(useSettingsStore.getState().equipment.homePlatePairs[20]).toBe(2);
      expect(
        screen.getByTestId('home-max-load-value').props.children
      ).toBe(formatMaxBarLoadKg(124.5));

      await fireEvent.press(screen.getByTestId('environment-option-commercial'));
      expect(screen.getByTestId('plate-tile-0.5').props.accessibilityState).toMatchObject({ selected: true });
      expect(useSettingsStore.getState().equipment.commercialPlates).toContain(
        0.5
      );
      expect(useSettingsStore.getState().equipment.homePlatePairs[20]).toBe(2);
      expect(useSettingsStore.getState().equipment.homePlatePairs[25]).toBe(0);

      await fireEvent.press(screen.getByTestId('environment-option-home'));
      expect(
        screen.getByTestId('home-pair-count-20').props.children
      ).toBe('2');
      expect(
        screen.getByTestId('home-pair-count-25').props.children
      ).toBe('0');
      expect(
        screen.getByTestId('home-max-load-value').props.children
      ).toBe(formatMaxBarLoadKg(124.5));

      const orderAfter = collectTestIds(screen.toJSON());
      expect(orderAfter.indexOf('equipment-environment-card')).toBeLessThan(
        orderAfter.indexOf('equipment-bar-weight-card')
      );
      expect(orderAfter.indexOf('equipment-bar-weight-card')).toBeLessThan(
        orderAfter.indexOf('equipment-plates-card')
      );
      await screen.unmount();
    });
  });

  describe('Settings entry button', () => {
    it('opens the settings route', async () => {
      const screen = await renderWithProviders(
        <SettingsEntryButton />,
        'light'
      );
      const button = screen.getByTestId('settings-entry-button');
      expect(button.props.accessibilityRole).toBe('button');
      expect(button.props.accessibilityLabel).toBe(
        SETTINGS_OPEN_ACCESSIBILITY_LABEL
      );
      expect(flattenedStyle(button)).toMatchObject({
        width: 48,
        height: 48,
        borderWidth: 1,
        borderRadius: radii.pill,
      });

      await fireEvent.press(button);
      expect(router.push).toHaveBeenCalledWith('/settings');
      await screen.unmount();
    });
  });

  describe('Settings routes', () => {
    it('wires the root and equipment route wrappers to navigation and back', async () => {
      jest.mocked(router.canGoBack).mockReturnValue(true);

      const root = await renderWithProviders(<SettingsRoute />, 'light');
      await fireEvent.press(root.getByTestId('settings-equipment-row'));
      expect(router.push).toHaveBeenCalledWith('/settings/equipment');
      await fireEvent.press(root.getByTestId('settings-back-button'));
      expect(router.back).toHaveBeenCalledTimes(1);
      await root.unmount();

      const equipment = await renderWithProviders(
        <EquipmentSettingsRoute />,
        'light'
      );
      await fireEvent.press(equipment.getByTestId('settings-back-button'));
      expect(router.back).toHaveBeenCalledTimes(2);
      await equipment.unmount();
    });
  });
});
