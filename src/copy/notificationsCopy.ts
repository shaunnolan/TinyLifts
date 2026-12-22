export const NOTIFICATION_PREFERENCES_COPY = {
  header: 'Gentle reminders (optional)',
  headerPrefix: 'Gentle reminders',
  intro: 'Tied to your routine. Zero pressure, no counts.',
  reengagementLabel: 'Gentle check-in',
  reengagementDescription:
    'A quiet hello after a few quiet days. No catch-up needed.',
  summaryOff: 'Off',
  expandedGlyph: '⌃',
  collapsedGlyph: '⌄',
  checkedGlyph: '✓',
} as const;

export const NOTIFICATION_CHANNEL_COPY = {
  name: 'Gentle reminders',
  description: 'Optional routine questions and quiet check-ins.',
} as const;

export function formatNotificationPreferencesSummary(
  enabledCount: number
): string {
  return enabledCount > 0
    ? `${enabledCount} on`
    : NOTIFICATION_PREFERENCES_COPY.summaryOff;
}

export function formatNotificationPreferencesAccessibilityLabel(
  summary: string
): string {
  return `${NOTIFICATION_PREFERENCES_COPY.headerPrefix}, ${summary}`;
}

/** Static and representative formatted copy for policy/catalogue tests. */
export function allNotificationUiCopy(): string[] {
  return [
    NOTIFICATION_PREFERENCES_COPY.header,
    NOTIFICATION_PREFERENCES_COPY.headerPrefix,
    NOTIFICATION_PREFERENCES_COPY.intro,
    NOTIFICATION_PREFERENCES_COPY.reengagementLabel,
    NOTIFICATION_PREFERENCES_COPY.reengagementDescription,
    NOTIFICATION_PREFERENCES_COPY.summaryOff,
    formatNotificationPreferencesSummary(1),
    formatNotificationPreferencesSummary(2),
    formatNotificationPreferencesAccessibilityLabel(
      formatNotificationPreferencesSummary(0)
    ),
    NOTIFICATION_CHANNEL_COPY.name,
    NOTIFICATION_CHANNEL_COPY.description,
  ];
}
