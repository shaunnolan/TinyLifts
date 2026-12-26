import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { NOTIFICATION_CHANNEL_COPY } from '../copy/notificationsCopy';
import { CueMode, isHapticsEnabled, isSoundEnabled } from '../rest/restCueConfig';
import { lightPalette } from '../theme/tokens';
import {
  INACTIVITY_REENGAGEMENT_SECONDS,
  pickNotificationCopy,
  REENGAGEMENT_NUDGE_COPY,
  REENGAGEMENT_NOTIFICATION_TITLE,
  TRANSITION_ANCHOR_IDS,
  TRANSITION_ANCHORS,
  TransitionAnchorId,
} from './notificationCopy';
import { NotificationPreferences } from './notificationPreferences';

export const NOTIFICATION_CHANNEL_ID = 'tiny-lifts-gentle-nudges';

export const NOTIFICATION_IDENTIFIERS: Record<
  TransitionAnchorId | 'reengagement',
  string
> = {
  'heading-home': 'tinylifts-transition-heading-home',
  'sneakers-on': 'tinylifts-transition-sneakers-on',
  reengagement: 'tinylifts-reengagement',
};

export interface NotificationCueSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export function cueSettingsForMode(mode: CueMode): NotificationCueSettings {
  return {
    soundEnabled: isSoundEnabled(mode),
    hapticsEnabled: isHapticsEnabled(mode),
  };
}

export function buildNotificationChannelConfig(
  cues: NotificationCueSettings
): Notifications.NotificationChannelInput {
  const config: Notifications.NotificationChannelInput = {
    name: NOTIFICATION_CHANNEL_COPY.name,
    description: NOTIFICATION_CHANNEL_COPY.description,
    importance: Notifications.AndroidImportance.DEFAULT,
    enableVibrate: cues.hapticsEnabled,
    vibrationPattern: cues.hapticsEnabled ? [0, 70, 50, 70] : null,
    enableLights: false,
    // Never surface badge counts for missed days or workouts.
    showBadge: false,
  };
  // expo-notifications treats any channel `sound` string (including
  // 'default') as a custom sound resource filename. Omitting the key selects
  // Android's system default sound; an explicit null mutes the channel.
  if (!cues.soundEnabled) {
    config.sound = null;
  }
  return config;
}

export async function ensureNotificationChannelAsync(
  cues: NotificationCueSettings
): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_CHANNEL_ID,
      buildNotificationChannelConfig(cues)
    );
  } catch {
    // Channel setup is best-effort; scheduling can still work with defaults.
  }
}

export async function hasNotificationPermissionAsync(): Promise<boolean> {
  try {
    const permissions = await Notifications.getPermissionsAsync();
    return Boolean(
      permissions.granted || String(permissions.status) === 'granted'
    );
  } catch {
    return false;
  }
}

export async function ensureNotificationPermissionAsync(): Promise<boolean> {
  if (await hasNotificationPermissionAsync()) {
    return true;
  }
  try {
    const requested = await Notifications.requestPermissionsAsync();
    return Boolean(requested.granted || String(requested.status) === 'granted');
  } catch {
    return false;
  }
}

async function cancelNotificationAsync(identifier: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // A missing schedule is already the desired state.
  }
}

export interface ScheduleNotificationOptions {
  random?: () => number;
  delaySeconds?: number;
}

export async function scheduleTransitionAnchorNotification(
  anchorId: TransitionAnchorId,
  cues: NotificationCueSettings,
  options: ScheduleNotificationOptions = {}
): Promise<string | null> {
  const anchor = TRANSITION_ANCHORS[anchorId];
  const identifier = NOTIFICATION_IDENTIFIERS[anchorId];

  await cancelNotificationAsync(identifier);
  await ensureNotificationChannelAsync(cues);

  try {
    return await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: anchor.label,
        body: pickNotificationCopy(anchor.copyPool, options.random),
        sound: cues.soundEnabled,
        color: lightPalette.accentPrimary,
        data: {
          kind: 'transition-anchor',
          anchorId,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: anchor.hour,
        minute: anchor.minute,
        channelId: NOTIFICATION_CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}

export async function cancelTransitionAnchorNotification(
  anchorId: TransitionAnchorId
): Promise<void> {
  await cancelNotificationAsync(NOTIFICATION_IDENTIFIERS[anchorId]);
}

export async function scheduleReengagementNudge(
  cues: NotificationCueSettings,
  options: ScheduleNotificationOptions = {}
): Promise<string | null> {
  const identifier = NOTIFICATION_IDENTIFIERS.reengagement;

  await cancelNotificationAsync(identifier);
  await ensureNotificationChannelAsync(cues);

  try {
    return await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: REENGAGEMENT_NOTIFICATION_TITLE,
        body: pickNotificationCopy(REENGAGEMENT_NUDGE_COPY, options.random),
        sound: cues.soundEnabled,
        color: lightPalette.accentPrimary,
        data: {
          kind: 'reengagement',
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: options.delaySeconds ?? INACTIVITY_REENGAGEMENT_SECONDS,
        repeats: false,
        channelId: NOTIFICATION_CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}

export async function cancelReengagementNudge(): Promise<void> {
  await cancelNotificationAsync(NOTIFICATION_IDENTIFIERS.reengagement);
}

export async function cancelAllTinyLiftsNotifications(): Promise<void> {
  await Promise.all(
    Object.values(NOTIFICATION_IDENTIFIERS).map((identifier) =>
      cancelNotificationAsync(identifier)
    )
  );
}

/**
 * Reconciles every Tiny Lifts notification with saved preferences. Only known
 * Tiny Lifts identifiers are touched, so unrelated notifications are untouched.
 */
export async function syncNotificationSchedule(
  preferences: NotificationPreferences,
  cues: NotificationCueSettings,
  options: ScheduleNotificationOptions = {}
): Promise<void> {
  const permitted = await hasNotificationPermissionAsync();
  if (!permitted) {
    await cancelAllTinyLiftsNotifications();
    return;
  }

  await ensureNotificationChannelAsync(cues);

  for (const anchorId of TRANSITION_ANCHOR_IDS) {
    if (preferences.anchors[anchorId]) {
      await scheduleTransitionAnchorNotification(anchorId, cues, options);
    } else {
      await cancelTransitionAnchorNotification(anchorId);
    }
  }

  if (preferences.reengagement) {
    await scheduleReengagementNudge(cues, options);
  } else {
    await cancelReengagementNudge();
  }
}
