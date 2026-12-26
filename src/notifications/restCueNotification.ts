import * as Notifications from 'expo-notifications';
import { SINGLE_CUE_BODY, SINGLE_CUE_HEADLINE } from '../copy/restCopy';
import type { CueMode } from '../rest/restCueConfig';
import { getRestCueDelaySeconds } from '../rest/restCueSchedule';
import { lightPalette } from '../theme/tokens';
import {
  cueSettingsForMode,
  ensureNotificationChannelAsync,
  hasNotificationPermissionAsync,
  NOTIFICATION_CHANNEL_ID,
} from './notificationScheduler';

export const REST_CUE_NOTIFICATION_IDENTIFIER = 'tinylifts-rest-single-cue';
export const REST_CUE_NOTIFICATION_KIND = 'rest-single-cue';

export const REST_CUE_NOTIFICATION_COPY = {
  title: SINGLE_CUE_HEADLINE,
  body: SINGLE_CUE_BODY,
} as const;

export interface RestCueNotificationInput {
  /** Epoch ms when the T-minus 30s cue should fire (`restEndsAt - 30_000`). */
  targetAt: number;
  /** Current epoch ms when scheduling. */
  now: number;
  cueMode: CueMode;
}

/** Serializes schedule/cancel operations so rapid +30s/skip taps land in order. */
let restCueQueue: Promise<unknown> = Promise.resolve();

function enqueueRestCueOperation<T>(operation: () => Promise<T>): Promise<T> {
  const next = restCueQueue.then(operation, operation);
  restCueQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

/**
 * Pure notification request builder. Returns null for silent mode, invalid
 * timestamps, or a cue time already in the past (never schedule at 0:00).
 */
export function buildRestCueNotificationRequest(
  input: RestCueNotificationInput
): Parameters<typeof Notifications.scheduleNotificationAsync>[0] | null {
  if (input.cueMode === 'off') {
    return null;
  }
  if (
    !Number.isFinite(input.targetAt) ||
    !Number.isFinite(input.now) ||
    input.targetAt <= input.now
  ) {
    return null;
  }
  const cues = cueSettingsForMode(input.cueMode);
  if (!cues.soundEnabled && !cues.hapticsEnabled) {
    return null;
  }
  return {
    identifier: REST_CUE_NOTIFICATION_IDENTIFIER,
    content: {
      title: REST_CUE_NOTIFICATION_COPY.title,
      body: REST_CUE_NOTIFICATION_COPY.body,
      sound: cues.soundEnabled,
      color: lightPalette.accentPrimary,
      data: {
        kind: REST_CUE_NOTIFICATION_KIND,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: getRestCueDelaySeconds(input.targetAt, input.now),
      repeats: false,
      channelId: NOTIFICATION_CHANNEL_ID,
    },
  };
}

/**
 * Schedules the single T-minus 30s local cue for a work-set rest interval,
 * honoring the active cue mode and notification permission. Only one rest cue
 * identifier is ever pending; scheduling replaces any earlier pending cue.
 * Never requests notification permission mid-workout.
 */
export function scheduleRestCueNotification(
  input: RestCueNotificationInput
): Promise<string | null> {
  return enqueueRestCueOperation(async () => {
    await cancelPendingRestCueInQueue();
    if (input.cueMode === 'off') {
      return null;
    }
    const request = buildRestCueNotificationRequest(input);
    if (!request) {
      return null;
    }
    try {
      if (!(await hasNotificationPermissionAsync())) {
        return null;
      }
      await ensureNotificationChannelAsync(cueSettingsForMode(input.cueMode));
      return await Notifications.scheduleNotificationAsync(request);
    } catch {
      return null;
    }
  });
}

async function cancelPendingRestCueInQueue(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
  } catch {
    // A missing schedule is already the desired state.
  }
}

/** Cancels any pending T-minus 30s rest cue without playing any feedback. */
export function cancelRestCueNotification(): Promise<void> {
  return enqueueRestCueOperation(cancelPendingRestCueInQueue);
}

/** Resolves once every queued rest-cue schedule/cancel operation has settled. */
export function flushRestCueNotificationQueue(): Promise<void> {
  return restCueQueue.then(
    () => undefined,
    () => undefined
  );
}
