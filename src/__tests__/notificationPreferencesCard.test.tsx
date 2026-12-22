import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { NotificationPreferencesCard } from '../components/NotificationPreferencesCard';
import { NOTIFICATION_PREFERENCES_COPY } from '../copy/notificationsCopy';
import {
  allNotificationCopy,
  findBannedNotificationTerms,
  TRANSITION_ANCHORS,
} from '../notifications/notificationCopy';
import { NOTIFICATION_IDENTIFIERS } from '../notifications/notificationScheduler';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  loadNotificationPreferences,
  NOTIFICATION_PREFERENCES_STORAGE_KEY,
} from '../storage/notificationPreferenceStorage';
import { ThemeProvider } from '../theme/ThemeProvider';

function resetStores() {
  useNotificationPreferencesStore.setState({
    anchors: { 'heading-home': false, 'sneakers-on': false },
    reengagement: false,
  });
  usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
}

describe('Launch screen gentle reminder preferences', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetStores();
    jest.clearAllMocks();
  });

  it('starts collapsed and exposes the reminder toggles on demand', async () => {
    const { getByTestId, queryByTestId, getByText } = await render(
      <ThemeProvider initialPreference="light">
        <NotificationPreferencesCard />
      </ThemeProvider>
    );

    expect(getByTestId('notification-preferences-card')).toBeTruthy();
    expect(getByText(NOTIFICATION_PREFERENCES_COPY.header)).toBeTruthy();
    expect(queryByTestId('notification-preferences-body')).toBeNull();

    await fireEvent.press(getByTestId('notification-preferences-toggle'));

    expect(getByTestId('notification-preferences-body')).toBeTruthy();
    expect(getByText(TRANSITION_ANCHORS['heading-home'].label)).toBeTruthy();
    expect(getByText(TRANSITION_ANCHORS['sneakers-on'].label)).toBeTruthy();
    expect(
      getByText(NOTIFICATION_PREFERENCES_COPY.reengagementLabel)
    ).toBeTruthy();
  });

  it('configures, schedules, and persists transition anchors and re-engagement', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <NotificationPreferencesCard />
      </ThemeProvider>
    );
    await fireEvent.press(getByTestId('notification-preferences-toggle'));

    await act(async () => {
      fireEvent.press(getByTestId('notification-anchor-heading-home'));
      await waitFor(() =>
        expect(
          useNotificationPreferencesStore.getState().anchors['heading-home']
        ).toBe(true)
      );
    });
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.press(getByTestId('notification-reengagement-toggle'));
      await waitFor(() =>
        expect(useNotificationPreferencesStore.getState().reengagement).toBe(
          true
        )
      );
    });
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);

    expect(await loadNotificationPreferences()).toEqual({
      anchors: { 'heading-home': true, 'sneakers-on': false },
      reengagement: true,
    });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      NOTIFICATION_PREFERENCES_STORAGE_KEY,
      expect.any(String)
    );

    // Turning an anchor off cancels only its scheduled identifier.
    await act(async () => {
      fireEvent.press(getByTestId('notification-anchor-heading-home'));
      await waitFor(() =>
        expect(
          useNotificationPreferencesStore.getState().anchors['heading-home']
        ).toBe(false)
      );
    });
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      NOTIFICATION_IDENTIFIERS['heading-home']
    );
  });

  it('uses only zero-guilt, count-free reminder copy in the UI', async () => {
    const { getByTestId, queryAllByText } = await render(
      <ThemeProvider initialPreference="light">
        <NotificationPreferencesCard />
      </ThemeProvider>
    );
    await fireEvent.press(getByTestId('notification-preferences-toggle'));
    const renderedCopy = queryAllByText(/./).map((node) =>
      String(node.props.children)
    );
    const combined = [
      ...renderedCopy,
      ...allNotificationCopy(),
    ].join(' ');
    expect(findBannedNotificationTerms(combined)).toEqual([]);
  });
});
