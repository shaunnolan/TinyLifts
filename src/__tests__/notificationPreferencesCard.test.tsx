import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { RootSettingsScreen } from '../components/settings/RootSettingsScreen';
import {
  GENTLE_REMINDERS_CARD_RADIUS,
  GENTLE_REMINDERS_CARD_TEST_ID,
  GENTLE_REMINDERS_HEADING_TEST_ID,
  GENTLE_REMINDERS_SECTION_TEST_ID,
  GENTLE_REMINDERS_SUBTITLE_TEST_ID,
  gentleReminderDescriptionId,
  gentleReminderLabelId,
} from '../components/settings/GentleRemindersSection';
import {
  TOGGLE_SWITCH_THUMB_SIZE,
  TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT,
  TOGGLE_SWITCH_TOUCH_TARGET_WIDTH,
} from '../components/settings/ToggleSwitch';
import {
  GENTLE_REMINDERS_HEADING,
  GENTLE_REMINDERS_SUBTITLE,
  NOTIFICATION_PREFERENCES_COPY,
  formatGentleReminderToggleAccessibilityLabel,
} from '../copy/notificationsCopy';
import {
  allNotificationCopy,
  containsMissedWorkoutCount,
  findBannedNotificationTerms,
  GENTLE_REMINDER_ROWS,
  REENGAGEMENT_REMINDER_ID,
} from '../notifications/notificationCopy';
import { NOTIFICATION_IDENTIFIERS } from '../notifications/notificationScheduler';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  loadNotificationPreferences,
  NOTIFICATION_PREFERENCES_STORAGE_KEY,
} from '../storage/notificationPreferenceStorage';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  spacing,
} from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function labelledByIds(node: { props: Record<string, any> }): string[] {
  const value =
    node.props.accessibilityLabelledBy ?? node.props['aria-labelledby'];
  if (Array.isArray(value)) {
    return value.map(String);
  }
  return typeof value === 'string' ? value.split(/\s*,\s*/g) : [];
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
  useNotificationPreferencesStore.setState({
    anchors: { 'heading-home': false, 'sneakers-on': false },
    reengagement: false,
  });
  usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
}

const headingHomeRow = GENTLE_REMINDER_ROWS[0];
const sneakersOnRow = GENTLE_REMINDER_ROWS[1];
const gentleCheckInRow = GENTLE_REMINDER_ROWS[2];

describe('Root Settings gentle reminders', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetStores();
    jest.clearAllMocks();
  });

  it('renders an inline, non-collapsible Settings card with three switch rows', async () => {
    const screen = await renderWithProviders(<RootSettingsScreen />, 'light');
    const section = screen.getByTestId(GENTLE_REMINDERS_SECTION_TEST_ID);
    const card = screen.getByTestId(GENTLE_REMINDERS_CARD_TEST_ID);

    expect(
      within(section).getByTestId(GENTLE_REMINDERS_HEADING_TEST_ID)
    ).toHaveTextContent(GENTLE_REMINDERS_HEADING);
    expect(
      within(section).getByTestId(GENTLE_REMINDERS_SUBTITLE_TEST_ID)
    ).toHaveTextContent(GENTLE_REMINDERS_SUBTITLE);
    // The section heading and subtitle sit above the card, not inside it.
    expect(within(card).queryByText(GENTLE_REMINDERS_HEADING)).toBeNull();
    expect(within(card).queryByText(GENTLE_REMINDERS_SUBTITLE)).toBeNull();

    // No accordion, summary count, chevrons, or checkmark glyphs remain.
    expect(screen.queryByTestId('notification-preferences-toggle')).toBeNull();
    expect(screen.queryByTestId('notification-preferences-body')).toBeNull();
    expect(screen.queryByText('⌃')).toBeNull();
    expect(screen.queryByText('⌄')).toBeNull();
    expect(screen.queryByText('✓')).toBeNull();
    expect(screen.queryByText('✔')).toBeNull();
    expect(screen.queryByText(/\(optional\)/i)).toBeNull();

    expect(within(card).getAllByRole('switch')).toHaveLength(
      GENTLE_REMINDER_ROWS.length
    );
    expect(within(card).getAllByRole('switch')).toHaveLength(3);
    expect(GENTLE_REMINDER_ROWS.map((row) => row.id)).toEqual([
      'heading-home',
      'sneakers-on',
      'reengagement',
    ]);
    expect(gentleCheckInRow.testID).toBe(
      `gentle-reminder-${REENGAGEMENT_REMINDER_ID}`
    );

    for (const row of GENTLE_REMINDER_ROWS) {
      const title = screen.getByTestId(gentleReminderLabelId(row.testID));
      const description = screen.getByTestId(
        gentleReminderDescriptionId(row.testID)
      );
      const toggle = screen.getByTestId(row.testID);

      expect(title).toHaveTextContent(row.label);
      expect(description).toHaveTextContent(row.description);
      expect(title.props.nativeID).toBe(gentleReminderLabelId(row.testID));
      expect(description.props.nativeID).toBe(
        gentleReminderDescriptionId(row.testID)
      );
      expect(toggle.props.accessibilityRole).toBe('switch');
      expect(toggle.props.accessibilityState).toMatchObject({
        checked: false,
      });
      expect(labelledByIds(toggle)).toContain(
        gentleReminderLabelId(row.testID)
      );
      expect(toggle.props['aria-describedby']).toBe(
        gentleReminderDescriptionId(row.testID)
      );
    }

    // Exactly two hairline dividers separate the three rows.
    expect(
      screen.queryByTestId(`${headingHomeRow.testID}-divider`)
    ).toBeNull();
    expect(
      screen.getByTestId(`${sneakersOnRow.testID}-divider`)
    ).toBeTruthy();
    expect(
      screen.getByTestId(`${gentleCheckInRow.testID}-divider`)
    ).toBeTruthy();
    expect(screen.queryAllByTestId(/gentle-reminder-.*-divider$/)).toHaveLength(
      2
    );
    await screen.unmount();
  });

  it.each(['light', 'dark'] as const)(
    'uses the %s card, divider, typography, and switch tokens',
    async (theme) => {
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const screen = await renderWithProviders(<RootSettingsScreen />, theme);
      const card = screen.getByTestId(GENTLE_REMINDERS_CARD_TEST_ID);

      expect(GENTLE_REMINDERS_CARD_RADIUS).toBe(16);
      expect(flattenedStyle(card)).toMatchObject({
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: GENTLE_REMINDERS_CARD_RADIUS,
        padding: 0,
      });
      expect(flattenedStyle(screen.getByTestId(GENTLE_REMINDERS_HEADING_TEST_ID))).toMatchObject({
        color: palette.inkPrimary,
        fontFamily: fontFamilies.bold,
      });
      expect(flattenedStyle(screen.getByTestId(GENTLE_REMINDERS_SUBTITLE_TEST_ID))).toMatchObject({
        color: palette.inkSecondary,
        fontSize: 13,
      });

      for (const row of GENTLE_REMINDER_ROWS) {
        const title = screen.getByTestId(gentleReminderLabelId(row.testID));
        const description = screen.getByTestId(
          gentleReminderDescriptionId(row.testID)
        );
        const rowNode = screen.getByTestId(`${row.testID}-row`);
        const copyNode = screen.getByTestId(`${row.testID}-copy`);
        const toggle = screen.getByTestId(row.testID);
        const track = screen.getByTestId(`${row.testID}-track`);
        const thumb = screen.getByTestId(`${row.testID}-thumb`);

        // Row titles are bold primary ink; descriptions are smaller muted slate.
        expect(flattenedStyle(title)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.bold,
        });
        expect(flattenedStyle(description)).toMatchObject({
          color: palette.inkSecondary,
        });
        expect(flattenedStyle(description).fontSize).toBeLessThan(
          flattenedStyle(title).fontSize
        );

        // No nested borders or emerald row chrome.
        expect(flattenedStyle(rowNode).borderWidth ?? 0).toBe(0);
        expect(flattenedStyle(rowNode).borderColor).toBeUndefined();
        expect(flattenedStyle(rowNode)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sectionGap,
        });
        // The text column wraps without squeezing the switch off-screen.
        expect(flattenedStyle(copyNode)).toMatchObject({
          flex: 1,
          flexShrink: 1,
          minWidth: 0,
        });
        expect(flattenedStyle(toggle)).toMatchObject({
          width: TOGGLE_SWITCH_TOUCH_TARGET_WIDTH,
          height: TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT,
          flexShrink: 0,
        });
        expect(TOGGLE_SWITCH_TOUCH_TARGET_WIDTH).toBeGreaterThanOrEqual(44);
        expect(TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT).toBeGreaterThanOrEqual(44);

        // Off switch: neutral track with a white thumb.
        expect(flattenedStyle(track).backgroundColor).toBe(
          palette.switchTrackOff
        );
        expect(flattenedStyle(thumb)).toMatchObject({
          backgroundColor: palette.switchThumb,
          width: TOGGLE_SWITCH_THUMB_SIZE,
          height: TOGGLE_SWITCH_THUMB_SIZE,
        });
      }

      for (const row of GENTLE_REMINDER_ROWS.slice(1)) {
        const divider = screen.getByTestId(`${row.testID}-divider`);
        expect(flattenedStyle(divider)).toMatchObject({
          height: 1,
          backgroundColor: palette.divider,
        });
      }
      expect(palette.switchTrackOn).toBe('#10B981');
      expect(palette.switchThumb).toBe('#FFFFFF');
      await screen.unmount();
    }
  );

  it('toggles each reminder, schedules and cancels notifications, and persists across reload', async () => {
    const screen = await renderWithProviders(<RootSettingsScreen />, 'dark');

    await act(async () => {
      fireEvent.press(screen.getByTestId(headingHomeRow.testID));
      await waitFor(() =>
        expect(
          useNotificationPreferencesStore.getState().anchors['heading-home']
        ).toBe(true)
      );
      await waitFor(() =>
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(
          1
        )
      );
    });
    let headingToggle = screen.getByTestId(headingHomeRow.testID);
    expect(headingToggle.props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(
      flattenedStyle(screen.getByTestId(`${headingHomeRow.testID}-track`))
        .backgroundColor
    ).toBe(darkPalette.switchTrackOn);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.press(screen.getByTestId(sneakersOnRow.testID));
      await waitFor(() =>
        expect(
          useNotificationPreferencesStore.getState().anchors['sneakers-on']
        ).toBe(true)
      );
      await waitFor(() =>
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(
          2
        )
      );
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId(gentleCheckInRow.testID));
      await waitFor(() =>
        expect(useNotificationPreferencesStore.getState().reengagement).toBe(
          true
        )
      );
      await waitFor(() =>
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(
          3
        )
      );
    });
    expect(
      screen.getByTestId(sneakersOnRow.testID).props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(
      screen.getByTestId(gentleCheckInRow.testID).props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(3);

    const stored = {
      anchors: { 'heading-home': true, 'sneakers-on': true },
      reengagement: true,
    };
    expect(await loadNotificationPreferences()).toEqual(stored);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      NOTIFICATION_PREFERENCES_STORAGE_KEY,
      expect.any(String)
    );

    // Turning an anchor off cancels only its scheduled identifier.
    await act(async () => {
      fireEvent.press(screen.getByTestId(headingHomeRow.testID));
      await waitFor(() =>
        expect(
          useNotificationPreferencesStore.getState().anchors['heading-home']
        ).toBe(false)
      );
      await waitFor(() =>
        expect(
          Notifications.cancelScheduledNotificationAsync
        ).toHaveBeenCalledWith(NOTIFICATION_IDENTIFIERS['heading-home'])
      );
    });
    headingToggle = screen.getByTestId(headingHomeRow.testID);
    expect(headingToggle.props.accessibilityState).toMatchObject({
      checked: false,
    });
    expect(
      flattenedStyle(screen.getByTestId(`${headingHomeRow.testID}-track`))
        .backgroundColor
    ).toBe(darkPalette.switchTrackOff);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      NOTIFICATION_IDENTIFIERS['heading-home']
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(3);
    expect(await loadNotificationPreferences()).toEqual({
      anchors: { 'heading-home': false, 'sneakers-on': true },
      reengagement: true,
    });

    // Simulate a reload: reset in-memory state, hydrate from storage, and
    // remount the Settings screen.
    await screen.unmount();
    resetStores();
    await act(async () => {
      await useNotificationPreferencesStore
        .getState()
        .hydrateNotificationPreferences();
    });
    const reloaded = await renderWithProviders(
      <RootSettingsScreen />,
      'dark'
    );
    expect(
      reloaded.getByTestId(headingHomeRow.testID).props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(
      reloaded.getByTestId(sneakersOnRow.testID).props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(
      reloaded.getByTestId(gentleCheckInRow.testID).props.accessibilityState
    ).toMatchObject({ checked: true });
    await reloaded.unmount();
  });

  it('exposes switch labels, descriptions, and a keyboard focus outline', async () => {
    const screen = await renderWithProviders(<RootSettingsScreen />, 'light');

    for (const row of GENTLE_REMINDER_ROWS) {
      const toggle = screen.getByTestId(row.testID);
      expect(toggle.props.accessibilityLabel).toBe(
        formatGentleReminderToggleAccessibilityLabel(row.label)
      );
      expect(toggle.props.role).toBe('switch');
      expect(toggle.props.accessibilityRole).toBe('switch');
      expect(labelledByIds(toggle)).toContain(
        gentleReminderLabelId(row.testID)
      );
      expect(toggle.props['aria-describedby']).toBe(
        gentleReminderDescriptionId(row.testID)
      );
    }

    const headingToggle = screen.getByTestId(headingHomeRow.testID);
    expect(flattenedStyle(headingToggle).borderColor).toBe('transparent');
    await fireEvent(headingToggle, 'focus');
    expect(
      flattenedStyle(screen.getByTestId(headingHomeRow.testID)).borderColor
    ).toBe(lightPalette.selectionBorder);
    await fireEvent(screen.getByTestId(headingHomeRow.testID), 'blur');
    expect(
      flattenedStyle(screen.getByTestId(headingHomeRow.testID)).borderColor
    ).toBe('transparent');
    await screen.unmount();
  });

  it('keeps reminder UI and catalogue copy zero-guilt, count-free, and free of repeated quiet', async () => {
    const screen = await renderWithProviders(<RootSettingsScreen />, 'light');
    const renderedCopy = screen
      .queryAllByText(/./)
      .map((node) => String(node.props.children));
    const combined = [...renderedCopy, ...allNotificationCopy()];
    for (const text of combined) {
      expect(findBannedNotificationTerms(text)).toEqual([]);
      expect(containsMissedWorkoutCount(text)).toBe(false);
    }

    expect(GENTLE_REMINDERS_HEADING).not.toMatch(/optional/i);
    expect(GENTLE_REMINDERS_HEADING).not.toMatch(/\d/);
    expect(GENTLE_REMINDERS_SUBTITLE).toBe(
      NOTIFICATION_PREFERENCES_COPY.subtitle
    );
    expect(NOTIFICATION_PREFERENCES_COPY.reengagementLabel).toBe(
      GENTLE_REMINDER_ROWS[2].label
    );
    expect(NOTIFICATION_PREFERENCES_COPY.reengagementDescription).toBe(
      GENTLE_REMINDER_ROWS[2].description
    );
    expect(NOTIFICATION_PREFERENCES_COPY.reengagementDescription).not.toMatch(
      /\bquiet\b[^.]*\bquiet\b/i
    );
    await screen.unmount();
  });
});
