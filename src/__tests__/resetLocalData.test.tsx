import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  act,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import EmptyBarSmokeScreen from '../../app/index';
import SettingsRoute from '../../app/settings/index';
import { RootSettingsScreen } from '../components/settings/RootSettingsScreen';
import {
  GENTLE_REMINDERS_CARD_TEST_ID,
} from '../components/settings/GentleRemindersSection';
import {
  RESET_LOCAL_DATA_CARD_TEST_ID,
  RESET_LOCAL_DATA_ROW_TEST_ID,
  RESET_LOCAL_DATA_SECTION_TEST_ID,
} from '../components/settings/ResetLocalDataSection';
import {
  RESET_LOCAL_DATA_SHEET_COLORS,
  RESET_LOCAL_DATA_SHEET_RADIUS,
  RESET_LOCAL_DATA_TEST_IDS,
} from '../components/settings/ResetLocalDataSheet';
import { RESET_LOCAL_DATA_COPY } from '../copy/settingsCopy';
import {
  DEFAULT_EFFORT_LEVEL,
  type BankedSessionLog,
} from '../ledger/ledgerMath';
import {
  NOTIFICATION_IDENTIFIERS,
} from '../notifications/notificationScheduler';
import { REST_CUE_NOTIFICATION_IDENTIFIER } from '../notifications/restCueNotification';
import { createDefaultNotificationPreferences } from '../notifications/notificationPreferences';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import { flushLedgerPersistence } from '../storage/ledgerStorage';
import { flushProgressionPersistence, saveProgressionState } from '../storage/progressionStorage';
import { flushReentryDismissalPersistence } from '../storage/reentryDismissalStorage';
import {
  flushSettingsPersistence,
  SETTINGS_STORAGE_KEY,
} from '../storage/settingsStorage';
import {
  APP_OWNED_STORAGE_KEYS,
} from '../storage/storageKeys';
import { buildActiveSessionSnapshot } from '../session/activeSession';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import { usePreferencesStore } from '../store/preferencesStore';
import { resetLocalData } from '../store/resetLocalData';
import { useSessionStore } from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  lightPalette,
} from '../theme/tokens';
import { buildDefaultWidgetSnapshot } from '../widget/widgetNextAction';
import { syncWidgetNextAction } from '../widget/widgetNative';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
}));

jest.mock('../widget/widgetNative', () => ({
  syncWidgetNextAction: jest.fn(() => Promise.resolve(true)),
}));

const ENV_KEY = 'EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA';
const originalEnvValue = process.env[ENV_KEY];
const UNRELATED_KEY = 'unrelated/keep-me';
const mockedSyncWidget = jest.mocked(syncWidgetNextAction);

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function setFlagEnv(value: string | undefined): void {
  if (value === undefined) {
    delete process.env[ENV_KEY];
  } else {
    process.env[ENV_KEY] = value;
  }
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

type RenderedScreen = Awaited<ReturnType<typeof renderWithProviders>>;

async function flushAllPersistence(): Promise<void> {
  await Promise.all([
    flushSettingsPersistence(),
    flushProgressionPersistence(),
    flushLedgerPersistence(),
    flushReentryDismissalPersistence(),
  ]);
}

function resetStoresToCleanDefaults(): void {
  const defaults = cloneDefaultSettings();
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: true,
  });
  const notificationDefaults = createDefaultNotificationPreferences();
  useNotificationPreferencesStore.setState({
    anchors: { ...notificationDefaults.anchors },
    reengagement: notificationDefaults.reengagement,
  });
  usePreferencesStore.setState({
    cueMode: 'sound-and-haptics',
    preworkBreatherEnabled: true,
  });
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    equipmentConfig: deriveEquipmentConfig(defaults.equipment),
    liftWeights: {},
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
  });
}

function makeDirtyEquipment(): EquipmentSettings {
  const defaults = cloneDefaultSettings();
  return {
    ...defaults.equipment,
    environment: 'home',
    barWeightKg: 7,
    barWeightPreset: 'custom',
    customBarWeightKg: 7,
    commercialPlates: [25, 20],
    homePlatePairs: { ...defaults.equipment.homePlatePairs, 25: 2 },
  };
}

async function seedDirtyStateAndStorage(): Promise<void> {
  await AsyncStorage.setItem(UNRELATED_KEY, 'keep-me');
  for (const key of APP_OWNED_STORAGE_KEYS) {
    await AsyncStorage.setItem(key, `stale-${key}`);
  }

  const equipment = makeDirtyEquipment();
  useSettingsStore.setState({
    theme: 'dark',
    feedback: 'tactile_only',
    equipment,
    hydrated: true,
  });
  useNotificationPreferencesStore.setState({
    anchors: { 'heading-home': true, 'sneakers-on': true },
    reengagement: true,
  });
  usePreferencesStore.setState({
    cueMode: 'haptics-only',
    preworkBreatherEnabled: false,
  });
  const dirtyLog: BankedSessionLog = {
    id: 'session-4',
    programId: 'stronglifts-5x5',
    workoutId: 'B',
    battery: 'full',
    completedSets: [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 100,
      },
    ],
    addedKg: 500,
    effort: 'grind',
    note: 'stale note',
    nextUpWorkoutId: 'A',
    nextUpLabel: 'Next up',
    bankedAt: '2026-01-01T00:00:00.000Z',
  };
  useSessionStore.setState({
    phase: 'active',
    programId: 'starting-strength',
    workoutId: 'B',
    battery: 'low',
    targetWeightKg: 40,
    equipmentConfig: deriveEquipmentConfig(equipment),
    liftWeights: { squat: 100 },
    sessionsBanked: 4,
    lifetimeBankKg: 2000,
    completedSets: [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 100,
      },
    ],
    lastSetFeedback: {
      liftId: 'squat',
      liftName: 'Squat',
      role: 'work',
      actualReps: 4,
      targetReps: 5,
      message: 'stale feedback',
    },
    pendingDeloads: [
      {
        liftId: 'squat',
        liftName: 'Squat',
        previousWeightKg: 100,
        newWeightKg: 90,
        message: 'stale deload',
      },
    ],
    completedRunwaySteps: ['water', 'shoes'],
    runwayExpanded: true,
    breatherEndsAt: Date.now() + 60_000,
    restEndsAt: Date.now() + 180_000,
    restDurationMs: 240_000,
    restCuePlayed: true,
    restCueScheduledFor: Date.now() + 90_000,
    stationEnvironment: 'separate-station',
    pendingStationShift: {
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 100,
      toWeightKg: 40,
      nextReps: 5,
    },
    loadedPlatesPerSideKg: [25],
    stallCounts: { squat: 2 },
    sessionExtended: true,
    lastSetUndo: null,
    savedActiveSession: buildActiveSessionSnapshot(
      {
        phase: 'active',
        programId: 'starting-strength',
        workoutId: 'B',
        battery: 'low',
        targetWeightKg: 40,
        liftWeights: { squat: 100 },
        completedSets: [
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 1,
            reps: 5,
            targetReps: 5,
            targetWeightKg: 100,
          },
        ],
        loadedPlatesPerSideKg: [25],
        restEndsAt: null,
        breatherEndsAt: null,
        restDurationMs: 180_000,
        restCuePlayed: false,
        restCueScheduledFor: null,
        pendingStationShift: null,
        lastSetFeedback: null,
        lastSetUndo: null,
        sessionEffort: 'grind',
        sessionNote: 'stale note',
      },
      Date.now() - 90_000_000
    ),
    sessionEffort: 'grind',
    sessionNote: 'stale note',
    feedbackMuted: true,
    lastSession: dirtyLog,
    sessionHistory: [dirtyLog],
    dismissedReentryForSessionId: 'session-4',
  });
}

async function openResetSheet(screen: RenderedScreen): Promise<void> {
  await fireEvent.press(screen.getByTestId(RESET_LOCAL_DATA_ROW_TEST_ID));
  expect(screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.sheet)).toBeTruthy();
}

describe('Reset local data feature flag in Root Settings', () => {
  beforeEach(async () => {
    await flushAllPersistence();
    await AsyncStorage.clear();
    resetStoresToCleanDefaults();
    setFlagEnv(undefined);
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await flushAllPersistence();
    setFlagEnv(originalEnvValue);
    jest.restoreAllMocks();
  });

  it.each([
    ['false', false],
    ['0', false],
    ['true', true],
    ['1', true],
    ['', true],
    ['invalid', true],
    [undefined, true],
  ] as const)(
    'renders the reset row only when the env flag resolves enabled (%s)',
    async (envValue, visible) => {
      setFlagEnv(envValue);
      const screen = await renderWithProviders(<RootSettingsScreen />);

      if (visible) {
        expect(
          screen.getByTestId(RESET_LOCAL_DATA_SECTION_TEST_ID)
        ).toBeTruthy();
        expect(
          screen.getByTestId(RESET_LOCAL_DATA_ROW_TEST_ID)
        ).toBeTruthy();
        expect(screen.getByText(RESET_LOCAL_DATA_COPY.rowLabel)).toBeTruthy();
      } else {
        expect(screen.queryByTestId(RESET_LOCAL_DATA_ROW_TEST_ID)).toBeNull();
        expect(screen.queryByTestId(RESET_LOCAL_DATA_CARD_TEST_ID)).toBeNull();
        expect(
          screen.queryByTestId(RESET_LOCAL_DATA_SECTION_TEST_ID)
        ).toBeNull();
        expect(
          screen.queryByText(RESET_LOCAL_DATA_COPY.rowLabel)
        ).toBeNull();
        const ids = collectTestIds(screen.toJSON());
        expect(
          ids.filter((id) => id.startsWith('reset-local-data'))
        ).toEqual([]);
        expect(ids.indexOf(GENTLE_REMINDERS_CARD_TEST_ID)).toBeLessThan(
          ids.indexOf('settings-saved-caption')
        );
      }
      await screen.unmount();
    }
  );

  it('reads the flag live on rerender without stale module caching', async () => {
    setFlagEnv('false');
    const tree = () => (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider initialPreference="light">
          <RootSettingsScreen />
        </ThemeProvider>
      </SafeAreaProvider>
    );
    const screen = await render(tree());
    expect(screen.queryByTestId(RESET_LOCAL_DATA_ROW_TEST_ID)).toBeNull();

    setFlagEnv('true');
    await screen.rerender(tree());
    expect(screen.getByTestId(RESET_LOCAL_DATA_ROW_TEST_ID)).toBeTruthy();
    await screen.unmount();
  });

  it('places the quiet reset row below Gentle reminders and above the local-save caption', async () => {
    const screen = await renderWithProviders(<RootSettingsScreen />);
    const ids = collectTestIds(screen.toJSON());
    expect(ids.indexOf(GENTLE_REMINDERS_CARD_TEST_ID)).toBeLessThan(
      ids.indexOf(RESET_LOCAL_DATA_ROW_TEST_ID)
    );
    expect(ids.indexOf(RESET_LOCAL_DATA_ROW_TEST_ID)).toBeLessThan(
      ids.indexOf('settings-saved-caption')
    );

    const row = screen.getByTestId(RESET_LOCAL_DATA_ROW_TEST_ID);
    expect(row.props.accessibilityRole).toBe('button');
    expect(row.props.accessibilityLabel).toBe(
      RESET_LOCAL_DATA_COPY.rowAccessibilityLabel
    );
    expect(flattenedStyle(row).minHeight).toBeGreaterThanOrEqual(48);
    await screen.unmount();
  });
});

describe('Reset local data confirmation sheet', () => {
  beforeEach(async () => {
    await flushAllPersistence();
    await AsyncStorage.clear();
    resetStoresToCleanDefaults();
    setFlagEnv('true');
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await flushAllPersistence();
    setFlagEnv(originalEnvValue);
    jest.restoreAllMocks();
  });

  it.each(['light', 'dark'] as const)(
    'matches WeightAdjustSheet chrome and tokens in %s theme',
    async (theme) => {
      const screen = await renderWithProviders(
        <RootSettingsScreen />,
        theme
      );
      await openResetSheet(screen);
      const palette = RESET_LOCAL_DATA_SHEET_COLORS[theme];
      const themeColors = theme === 'light' ? lightPalette : darkPalette;

      expect(RESET_LOCAL_DATA_SHEET_RADIUS).toBe(24);
      const sheet = screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.sheet);
      expect(sheet.props.accessibilityViewIsModal).toBe(true);
      expect(flattenedStyle(sheet)).toMatchObject({
        backgroundColor: palette.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
      });
      expect(palette.surface).toBe(theme === 'light' ? '#FFFFFF' : '#1B232C');
      expect(
        flattenedStyle(screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.handle))
      ).toMatchObject({ backgroundColor: palette.handle });
      expect(
        flattenedStyle(
          screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.backdrop, {
            includeHiddenElements: true,
          })
        )
      ).toMatchObject({ backgroundColor: palette.scrim });

      const title = screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.title);
      expect(title).toHaveTextContent(RESET_LOCAL_DATA_COPY.title);
      expect(title.props.accessibilityRole).toBe('header');
      expect(
        screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.body)
      ).toHaveTextContent(RESET_LOCAL_DATA_COPY.body);

      const closeButton = screen.getByTestId(
        RESET_LOCAL_DATA_TEST_IDS.closeButton
      );
      expect(closeButton.props.accessibilityLabel).toBe(
        RESET_LOCAL_DATA_COPY.closeAccessibilityLabel
      );
      expect(flattenedStyle(closeButton)).toMatchObject({
        width: 44,
        height: 44,
      });

      const cancel = screen.getByTestId(
        RESET_LOCAL_DATA_TEST_IDS.cancelButton
      );
      const confirm = screen.getByTestId(
        RESET_LOCAL_DATA_TEST_IDS.confirmButton
      );
      expect(cancel).toHaveTextContent(RESET_LOCAL_DATA_COPY.cancel);
      expect(confirm).toHaveTextContent(RESET_LOCAL_DATA_COPY.confirm);
      expect(cancel.props.accessibilityRole).toBe('button');
      expect(confirm.props.accessibilityRole).toBe('button');
      expect(flattenedStyle(cancel)).toMatchObject({
        backgroundColor: themeColors.accentPrimary,
      });
      expect(flattenedStyle(confirm)).toMatchObject({
        borderColor: '#EF4444',
      });
      expect(flattenedStyle(cancel).minHeight).toBeGreaterThanOrEqual(48);
      expect(flattenedStyle(confirm).minHeight).toBeGreaterThanOrEqual(48);
      expect(
        flattenedStyle(within(confirm).getByText(RESET_LOCAL_DATA_COPY.confirm))
          .color
      ).toBe('#EF4444');

      const ids = collectTestIds(screen.toJSON());
      expect(
        ids.indexOf(RESET_LOCAL_DATA_TEST_IDS.cancelButton)
      ).toBeLessThan(ids.indexOf(RESET_LOCAL_DATA_TEST_IDS.confirmButton));
      await screen.unmount();
    }
  );

  it.each(['cancel', 'close', 'backdrop', 'requestClose'] as const)(
    'dismisses via %s without clearing storage or resetting stores',
    async (path) => {
      await AsyncStorage.setItem(
        SETTINGS_STORAGE_KEY,
        '{"theme":"dark"}'
      );
      useSettingsStore.setState({ theme: 'dark' });
      const onResetComplete = jest.fn();
      const screen = await renderWithProviders(
        <RootSettingsScreen onResetComplete={onResetComplete} />
      );
      await openResetSheet(screen);

      if (path === 'cancel') {
        await fireEvent.press(
          screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.cancelButton)
        );
      } else if (path === 'close') {
        await fireEvent.press(
          screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.closeButton)
        );
      } else if (path === 'backdrop') {
        await fireEvent.press(
          screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.backdrop, {
            includeHiddenElements: true,
          })
        );
      } else {
        await fireEvent(
          screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.modal),
          'requestClose'
        );
      }

      expect(
        screen.queryByTestId(RESET_LOCAL_DATA_TEST_IDS.sheet)
      ).toBeNull();
      expect(await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)).toBe(
        '{"theme":"dark"}'
      );
      expect(useSettingsStore.getState().theme).toBe('dark');
      expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
      expect(mockedSyncWidget).not.toHaveBeenCalled();
      expect(onResetComplete).not.toHaveBeenCalled();
      await screen.unmount();
    }
  );

  it('runs the full reset: removes all app-owned keys, cancels notifications, resets every store to fresh defaults, refreshes the widget, and closes', async () => {
    await seedDirtyStateAndStorage();
    const onResetComplete = jest.fn();
    const screen = await renderWithProviders(
      <RootSettingsScreen onResetComplete={onResetComplete} />
    );
    await openResetSheet(screen);

    // Queue a persistence write just before confirming; reset must flush it
    // and still remove the key so queued writes cannot recreate storage.
    void saveProgressionState({
      version: 1,
      liftWeights: { squat: 111 },
      pendingDeloads: [],
    });
    await fireEvent.press(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.confirmButton)
    );
    await waitFor(() =>
      expect(onResetComplete).toHaveBeenCalledTimes(1)
    );

    expect(
      screen.queryByTestId(RESET_LOCAL_DATA_TEST_IDS.sheet)
    ).toBeNull();
    expect(await AsyncStorage.getAllKeys()).toEqual([UNRELATED_KEY]);
    expect(await AsyncStorage.getItem(UNRELATED_KEY)).toBe('keep-me');
    for (const key of APP_OWNED_STORAGE_KEYS) {
      expect(await AsyncStorage.getItem(key)).toBeNull();
    }
    expect(AsyncStorage.clear).not.toHaveBeenCalled();

    const cancelMock = jest.mocked(
      Notifications.cancelScheduledNotificationAsync
    );
    for (const identifier of Object.values(NOTIFICATION_IDENTIFIERS)) {
      expect(cancelMock).toHaveBeenCalledWith(identifier);
    }
    expect(cancelMock).toHaveBeenCalledWith(REST_CUE_NOTIFICATION_IDENTIFIER);

    const session = useSessionStore.getState();
    expect(session.phase).toBe('launch');
    expect(session.programId).toBe('stronglifts-5x5');
    expect(session.workoutId).toBe('A');
    expect(session.battery).toBe('full');
    expect(session.targetWeightKg).toBe(20);
    expect(session.liftWeights).toEqual({});
    expect(session.stallCounts).toEqual({});
    expect(session.sessionExtended).toBe(false);
    expect(session.sessionsBanked).toBe(0);
    expect(session.lifetimeBankKg).toBe(0);
    expect(session.completedSets).toEqual([]);
    expect(session.lastSetFeedback).toBeNull();
    expect(session.pendingDeloads).toEqual([]);
    expect(session.completedRunwaySteps).toEqual([]);
    expect(session.runwayExpanded).toBe(false);
    expect(session.breatherEndsAt).toBeNull();
    expect(session.restEndsAt).toBeNull();
    expect(session.restCuePlayed).toBe(false);
    expect(session.restCueScheduledFor).toBeNull();
    expect(session.restDurationMs).toBe(REST_DURATION_MS);
    expect(session.stationEnvironment).toBe('same-rack');
    expect(session.pendingStationShift).toBeNull();
    expect(session.loadedPlatesPerSideKg).toEqual([]);
    expect(session.lastSetUndo).toBeNull();
    expect(session.savedActiveSession).toBeNull();
    expect(session.sessionEffort).toBe(DEFAULT_EFFORT_LEVEL);
    expect(session.sessionNote).toBe('');
    expect(session.feedbackMuted).toBe(false);
    expect(session.lastSession).toBeNull();
    expect(session.sessionHistory).toEqual([]);
    expect(session.dismissedReentryForSessionId).toBeNull();
    expect(session.equipmentConfig).toEqual(
      deriveEquipmentConfig(cloneDefaultSettings().equipment)
    );

    const settings = useSettingsStore.getState();
    expect(settings.theme).toBe('system');
    expect(settings.feedback).toBe('sound_and_haptics');
    expect(settings.equipment).toEqual(
      cloneDefaultSettings().equipment
    );
    expect(settings.equipment).not.toBe(DEFAULT_APP_SETTINGS.equipment);
    expect(settings.equipment.commercialPlates).not.toBe(
      DEFAULT_APP_SETTINGS.equipment.commercialPlates
    );
    expect(settings.equipment.homePlatePairs).not.toBe(
      DEFAULT_APP_SETTINGS.equipment.homePlatePairs
    );
    expect(settings.hydrated).toBe(true);

    expect(
      useNotificationPreferencesStore.getState()
    ).toMatchObject({
      ...createDefaultNotificationPreferences(),
    });
    expect(useNotificationPreferencesStore.getState().anchors).not.toBe(
      createDefaultNotificationPreferences().anchors
    );
    expect(usePreferencesStore.getState().cueMode).toBe(
      'sound-and-haptics'
    );
    expect(usePreferencesStore.getState().preworkBreatherEnabled).toBe(true);

    expect(mockedSyncWidget).toHaveBeenCalledTimes(1);
    expect(mockedSyncWidget).toHaveBeenCalledWith(
      buildDefaultWidgetSnapshot()
    );
    await screen.unmount();
  });

  it('guards double taps, disables all close paths while resetting, and clears active timers', async () => {
    await seedDirtyStateAndStorage();
    const onResetComplete = jest.fn();
    const screen = await renderWithProviders(
      <RootSettingsScreen onResetComplete={onResetComplete} />
    );
    await openResetSheet(screen);

    let releaseRemove!: () => void;
    const pendingRemove = new Promise<void>((resolve) => {
      releaseRemove = resolve;
    });
    const multiRemoveMock = AsyncStorage.multiRemove as jest.Mock;
    multiRemoveMock.mockImplementationOnce(() => pendingRemove);

    await fireEvent.press(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.confirmButton)
    );
    await fireEvent.press(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.confirmButton)
    );
    await waitFor(() =>
      expect(multiRemoveMock).toHaveBeenCalledTimes(1)
    );
    expect(multiRemoveMock).toHaveBeenCalledTimes(1);
    expect(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.confirmButton).props
        .accessibilityState
    ).toMatchObject({ disabled: true, busy: true });
    expect(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.cancelButton).props
        .accessibilityState
    ).toMatchObject({ disabled: true });
    expect(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.closeButton).props
        .accessibilityState
    ).toMatchObject({ disabled: true });

    await fireEvent.press(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.cancelButton)
    );
    await fireEvent.press(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.closeButton)
    );
    await fireEvent.press(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.backdrop, {
        includeHiddenElements: true,
      })
    );
    await fireEvent(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.modal),
      'requestClose'
    );
    expect(
      screen.getByTestId(RESET_LOCAL_DATA_TEST_IDS.sheet)
    ).toBeTruthy();
    expect(onResetComplete).not.toHaveBeenCalled();
    expect(mockedSyncWidget).not.toHaveBeenCalled();

    await act(async () => {
      releaseRemove();
    });
    await waitFor(() =>
      expect(onResetComplete).toHaveBeenCalledTimes(1)
    );
    expect(
      screen.queryByTestId(RESET_LOCAL_DATA_TEST_IDS.sheet)
    ).toBeNull();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.restEndsAt).toBeNull();
    expect(state.breatherEndsAt).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(state.pendingStationShift).toBeNull();
    expect(state.completedSets).toEqual([]);
    expect(state.dismissedReentryForSessionId).toBeNull();
    expect(mockedSyncWidget).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });

  it('returns to Launch through the settings route and renders a clean Launch screen afterward', async () => {
    jest.mocked(router.canGoBack).mockReturnValue(true);
    const route = await renderWithProviders(<SettingsRoute />);
    await openResetSheet(route);
    await fireEvent.press(
      route.getByTestId(RESET_LOCAL_DATA_TEST_IDS.confirmButton)
    );
    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(useSessionStore.getState().phase).toBe('launch');
    await route.unmount();

    jest.mocked(router.canGoBack).mockReturnValue(false);
    jest.mocked(router.replace).mockClear();
    const routeWithoutHistory = await renderWithProviders(<SettingsRoute />);
    await openResetSheet(routeWithoutHistory);
    await fireEvent.press(
      routeWithoutHistory.getByTestId(
        RESET_LOCAL_DATA_TEST_IDS.confirmButton
      )
    );
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/')
    );
    await routeWithoutHistory.unmount();

    const launch = await renderWithProviders(<EmptyBarSmokeScreen />);
    expect(launch.getByTestId('launch-screen')).toBeTruthy();
    expect(launch.getByTestId('start-empty-bar-button')).toBeTruthy();
    expect(launch.queryByTestId('reentry-card')).toBeNull();
    expect(launch.queryByText(/Last session banked/i)).toBeNull();
    expect(launch.queryByTestId('bank-today-button')).toBeNull();
    await launch.unmount();
  });

  it('exports a centralized reset helper that is safe to call directly', async () => {
    await seedDirtyStateAndStorage();
    await resetLocalData();
    expect(await AsyncStorage.getItem(UNRELATED_KEY)).toBe('keep-me');
    for (const key of APP_OWNED_STORAGE_KEYS) {
      expect(await AsyncStorage.getItem(key)).toBeNull();
    }
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(useSessionStore.getState().restEndsAt).toBeNull();
    expect(mockedSyncWidget).toHaveBeenCalledWith(
      buildDefaultWidgetSnapshot()
    );
  });
});
