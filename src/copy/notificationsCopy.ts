export const GENTLE_REMINDERS_HEADING = 'Gentle reminders';
export const GENTLE_REMINDERS_SUBTITLE =
  'Tied to your routine. Zero pressure, no counts.';

export const NOTIFICATION_PREFERENCES_COPY = {
  heading: GENTLE_REMINDERS_HEADING,
  /** Legacy alias kept for existing imports. */
  header: GENTLE_REMINDERS_HEADING,
  subtitle: GENTLE_REMINDERS_SUBTITLE,
  /** Legacy alias kept for existing imports. */
  intro: GENTLE_REMINDERS_SUBTITLE,
  reengagementLabel: 'Gentle check-in',
  reengagementDescription:
    'A friendly hello after a few days off. No catch-up needed.',
} as const;

export const NOTIFICATION_CHANNEL_COPY = {
  name: GENTLE_REMINDERS_HEADING,
  description: 'Optional routine questions and quiet check-ins.',
} as const;

export function formatGentleReminderToggleAccessibilityLabel(
  reminderLabel: string
): string {
  return `${GENTLE_REMINDERS_HEADING}, ${reminderLabel}`;
}

/** Backwards-compatible alias for the former preferences accessibility label. */
export function formatNotificationPreferencesAccessibilityLabel(
  reminderLabel: string
): string {
  return formatGentleReminderToggleAccessibilityLabel(reminderLabel);
}

/** Static and representative formatted copy for policy/catalogue tests. */
export function allNotificationUiCopy(): string[] {
  return [
    GENTLE_REMINDERS_HEADING,
    GENTLE_REMINDERS_SUBTITLE,
    NOTIFICATION_PREFERENCES_COPY.reengagementLabel,
    NOTIFICATION_PREFERENCES_COPY.reengagementDescription,
    formatGentleReminderToggleAccessibilityLabel(
      NOTIFICATION_PREFERENCES_COPY.reengagementLabel
    ),
    NOTIFICATION_CHANNEL_COPY.name,
    NOTIFICATION_CHANNEL_COPY.description,
  ];
}
