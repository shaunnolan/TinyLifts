import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  allNotificationCopy,
  findBannedNotificationTerms,
  INACTIVITY_REENGAGEMENT_SECONDS,
  REENGAGEMENT_NOTIFICATION_TITLE,
  REENGAGEMENT_NUDGE_COPY,
  TRANSITION_ANCHORS,
} from '../notifications/notificationCopy';
import {
  buildNotificationChannelConfig,
  cueSettingsForMode,
  NOTIFICATION_CHANNEL_ID,
  NOTIFICATION_IDENTIFIERS,
  scheduleReengagementNudge,
  scheduleTransitionAnchorNotification,
  syncNotificationSchedule,
} from '../notifications/notificationScheduler';
import { usePreferencesStore } from '../store/preferencesStore';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import {
  loadNotificationPreferences,
  NOTIFICATION_PREFERENCES_STORAGE_KEY,
} from '../storage/notificationPreferenceStorage';

const mockedSchedule = jest.mocked(Notifications.scheduleNotificationAsync);
const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);
const mockedGetPermissions = jest.mocked(Notifications.getPermissionsAsync);
const mockedRequestPermissions = jest.mocked(
  Notifications.requestPermissionsAsync
);

function resetNotificationStore() {
  useNotificationPreferencesStore.setState({
    anchors: { 'heading-home': false, 'sneakers-on': false },
    reengagement: false,
  });
}

function grantPermission() {
  mockedGetPermissions.mockResolvedValue({
    status: 'granted',
    granted: true,
    canAskAgain: true,
    expires: 'never',
  } as never);
  mockedRequestPermissions.mockResolvedValue({
    status: 'granted',
    granted: true,
    canAskAgain: true,
    expires: 'never',
  } as never);
}

function denyPermission() {
  mockedGetPermissions.mockResolvedValue({
    status: 'denied',
    granted: false,
    canAskAgain: false,
    expires: 'never',
  } as never);
  mockedRequestPermissions.mockResolvedValue({
    status: 'denied',
    granted: false,
    canAskAgain: false,
    expires: 'never',
  } as never);
}

describe('Notification scheduler', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetNotificationStore();
    usePreferencesStore.setState({ cueMode: 'sound-and-haptics' });
    jest.clearAllMocks();
    grantPermission();
  });

  it('schedules routine-anchored transition notifications with safe copy', async () => {
    const cues = cueSettingsForMode('sound-and-haptics');
    await scheduleTransitionAnchorNotification('heading-home', cues, {
      random: () => 0,
    });

    expect(mockedCancel).toHaveBeenCalledWith(
      NOTIFICATION_IDENTIFIERS['heading-home']
    );
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
    const request = mockedSchedule.mock.calls[0][0];
    expect(request.identifier).toBe(NOTIFICATION_IDENTIFIERS['heading-home']);
    expect(request.content.title).toBe(
      TRANSITION_ANCHORS['heading-home'].label
    );
    expect(request.content.body).toBe(
      TRANSITION_ANCHORS['heading-home'].copyPool[0]
    );
    expect(request.content.sound).toBe(true);
    expect(request.trigger).toEqual({
      type: 'daily',
      hour: 17,
      minute: 30,
      channelId: NOTIFICATION_CHANNEL_ID,
    });
    expect(findBannedNotificationTerms(request.content.body ?? '')).toEqual([]);
  });

  it('schedules inactivity re-engagement as a one-shot zero-guilt nudge', async () => {
    const cues = cueSettingsForMode('haptics-only');
    await scheduleReengagementNudge(cues, { random: () => 0.5 });

    const request = mockedSchedule.mock.calls[0][0];
    expect(request.identifier).toBe(NOTIFICATION_IDENTIFIERS.reengagement);
    expect(request.content.title).toBe(REENGAGEMENT_NOTIFICATION_TITLE);
    expect(REENGAGEMENT_NUDGE_COPY).toContain(request.content.body);
    expect(request.content.sound).toBe(false);
    expect(request.trigger).toEqual({
      type: 'timeInterval',
      seconds: INACTIVITY_REENGAGEMENT_SECONDS,
      repeats: false,
      channelId: NOTIFICATION_CHANNEL_ID,
    });
  });

  it('respects mute and tactile cue preferences on the Android channel', () => {
    const off = buildNotificationChannelConfig(cueSettingsForMode('off'));
    expect(off.sound).toBeNull();
    expect(off.enableVibrate).toBe(false);
    expect(off.showBadge).toBe(false);

    const tactile = buildNotificationChannelConfig(
      cueSettingsForMode('haptics-only')
    );
    expect(tactile.sound).toBeNull();
    expect(tactile.enableVibrate).toBe(true);

    const full = buildNotificationChannelConfig(
      cueSettingsForMode('sound-and-haptics')
    );
    expect(full).not.toHaveProperty('sound');
    expect(full.enableVibrate).toBe(true);
    expect(full.showBadge).toBe(false);
    expect(JSON.stringify(full)).not.toContain('"default"');
  });

  it('stores preferences and schedules/cancels when toggled', async () => {
    const store = useNotificationPreferencesStore;
    await store.getState().setTransitionAnchorEnabled('sneakers-on', true);

    expect(store.getState().anchors['sneakers-on']).toBe(true);
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
    expect(mockedSchedule.mock.calls[0][0].identifier).toBe(
      NOTIFICATION_IDENTIFIERS['sneakers-on']
    );
    expect(await loadNotificationPreferences()).toEqual({
      anchors: { 'heading-home': false, 'sneakers-on': true },
      reengagement: false,
    });

    mockedCancel.mockClear();
    await store.getState().setTransitionAnchorEnabled('sneakers-on', false);
    expect(store.getState().anchors['sneakers-on']).toBe(false);
    expect(mockedCancel).toHaveBeenCalledWith(
      NOTIFICATION_IDENTIFIERS['sneakers-on']
    );
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith(
      NOTIFICATION_PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        anchors: { 'heading-home': false, 'sneakers-on': false },
        reengagement: false,
      })
    );
  });

  it('schedules and cancels the re-engagement nudge from the store', async () => {
    const store = useNotificationPreferencesStore;
    await store.getState().setReengagementEnabled(true);

    expect(store.getState().reengagement).toBe(true);
    expect(mockedSchedule).toHaveBeenCalledTimes(1);
    expect(mockedSchedule.mock.calls[0][0].identifier).toBe(
      NOTIFICATION_IDENTIFIERS.reengagement
    );

    mockedCancel.mockClear();
    await store.getState().setReengagementEnabled(false);
    expect(store.getState().reengagement).toBe(false);
    expect(mockedCancel).toHaveBeenCalledWith(
      NOTIFICATION_IDENTIFIERS.reengagement
    );
  });

  it('persists preferences across simulated app restarts', async () => {
    const store = useNotificationPreferencesStore;
    await store.getState().setTransitionAnchorEnabled('heading-home', true);
    await store.getState().setReengagementEnabled(true);
    await AsyncStorage.setItem(
      NOTIFICATION_PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        anchors: { 'heading-home': true, 'sneakers-on': false },
        reengagement: true,
      })
    );

    resetNotificationStore();
    mockedSchedule.mockClear();
    await store.getState().hydrateNotificationPreferences();

    expect(store.getState().anchors).toEqual({
      'heading-home': true,
      'sneakers-on': false,
    });
    expect(store.getState().reengagement).toBe(true);
    const scheduledIds = mockedSchedule.mock.calls.map(
      (call) => call[0].identifier
    );
    expect(scheduledIds).toEqual(
      expect.arrayContaining([
        NOTIFICATION_IDENTIFIERS['heading-home'],
        NOTIFICATION_IDENTIFIERS.reengagement,
      ])
    );
  });

  it('does not enable a reminder when notification permission is denied', async () => {
    denyPermission();
    const store = useNotificationPreferencesStore;
    await store.getState().setTransitionAnchorEnabled('heading-home', true);
    await store.getState().setReengagementEnabled(true);

    expect(store.getState().anchors['heading-home']).toBe(false);
    expect(store.getState().reengagement).toBe(false);
    expect(mockedSchedule).not.toHaveBeenCalled();
  });

  it('cancels known schedules when syncing without permission', async () => {
    denyPermission();
    await syncNotificationSchedule(
      {
        anchors: { 'heading-home': true, 'sneakers-on': true },
        reengagement: true,
      },
      cueSettingsForMode('sound-and-haptics')
    );

    expect(mockedCancel).toHaveBeenCalledTimes(3);
    expect(mockedSchedule).not.toHaveBeenCalled();
  });

  it('keeps every scheduled body free of shame language', async () => {
    const cues = cueSettingsForMode('sound-and-haptics');
    for (const anchorId of ['heading-home', 'sneakers-on'] as const) {
      for (const [index] of TRANSITION_ANCHORS[anchorId].copyPool.entries()) {
        mockedSchedule.mockClear();
        await scheduleTransitionAnchorNotification(anchorId, cues, {
          random: () => index / TRANSITION_ANCHORS[anchorId].copyPool.length,
        });
        const body = mockedSchedule.mock.calls[0][0].content.body ?? '';
        expect(findBannedNotificationTerms(body)).toEqual([]);
      }
    }
    expect(allNotificationCopy().some((text) => findBannedNotificationTerms(text).length > 0)).toBe(
      false
    );
  });
});
