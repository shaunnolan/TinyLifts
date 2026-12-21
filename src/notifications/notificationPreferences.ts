import { TransitionAnchorId } from './notificationCopy';

export interface NotificationPreferences {
  anchors: Record<TransitionAnchorId, boolean>;
  reengagement: boolean;
}

export function createDefaultNotificationPreferences(): NotificationPreferences {
  return {
    anchors: {
      'heading-home': false,
      'sneakers-on': false,
    },
    reengagement: false,
  };
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences =
  createDefaultNotificationPreferences();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Defensive parse so corrupt or older payloads never crash launch. */
export function normalizeNotificationPreferences(
  value: unknown
): NotificationPreferences {
  const defaults = createDefaultNotificationPreferences();
  if (!isRecord(value)) {
    return defaults;
  }
  const anchors = isRecord(value.anchors) ? value.anchors : {};
  return {
    anchors: {
      'heading-home': anchors['heading-home'] === true,
      'sneakers-on': anchors['sneakers-on'] === true,
    },
    reengagement: value.reengagement === true,
  };
}
