import {
  ACTIVE_REST_TIMER_CHANNEL_COPY,
  allActiveRestCountdownCopy,
  NOTIFICATION_PREFERENCES_COPY,
  allNotificationUiCopy,
} from '../copy/notificationsCopy';

export type TransitionAnchorId = 'heading-home' | 'sneakers-on';

export const TRANSITION_ANCHOR_IDS: readonly TransitionAnchorId[] = [
  'heading-home',
  'sneakers-on',
];

export interface TransitionAnchorDefinition {
  id: TransitionAnchorId;
  /** Short routine question shown as the notification title and setting label. */
  label: string;
  /** Quiet, sentence-case explanation for the Settings reminders card. */
  description: string;
  /** Routine-anchored clock time; a prompt tied to a daily habit, not an alarm. */
  hour: number;
  minute: number;
  copyPool: readonly string[];
}

export const TRANSITION_ANCHORS: Record<
  TransitionAnchorId,
  TransitionAnchorDefinition
> = {
  'heading-home': {
    id: 'heading-home',
    label: 'Heading home?',
    description: 'A quiet question on the way home.',
    hour: 17,
    minute: 30,
    copyPool: [
      'Heading home? The bar is ready whenever you are.',
      'Heading home? Just 5 empty-bar reps if it fits your evening.',
      'Heading home? Your spot is saved — no rush.',
    ],
  },
  'sneakers-on': {
    id: 'sneakers-on',
    label: 'Sneakers on?',
    description: 'A gentle nudge before the day starts.',
    hour: 8,
    minute: 0,
    copyPool: [
      'Sneakers on? Just 5 empty-bar reps and you can head out.',
      'Sneakers on? A tiny start counts — just the empty bar today.',
      'Sneakers on? Your spot is saved whenever you lace up.',
    ],
  },
};

export const TRANSITION_ANCHOR_LIST: readonly TransitionAnchorDefinition[] =
  TRANSITION_ANCHOR_IDS.map((id) => TRANSITION_ANCHORS[id]);

export const REENGAGEMENT_REMINDER_ID = 'gentle-check-in';

export type GentleReminderRowId = TransitionAnchorId | 'reengagement';

export interface GentleReminderRowDefinition {
  id: GentleReminderRowId;
  /** Stable testID for the row's toggle switch. */
  testID: string;
  /** Bold row title and matching notification title. */
  label: string;
  /** Muted explanation beneath the row title. */
  description: string;
}

const TRANSITION_ANCHOR_ROWS: readonly GentleReminderRowDefinition[] =
  TRANSITION_ANCHOR_LIST.map((anchor) => ({
    id: anchor.id,
    testID: `gentle-reminder-${anchor.id}`,
    label: anchor.label,
    description: anchor.description,
  }));

/** Ordered rows shown in the Root Settings Gentle reminders card. */
export const GENTLE_REMINDER_ROWS: readonly GentleReminderRowDefinition[] = [
  ...TRANSITION_ANCHOR_ROWS,
  {
    id: 'reengagement',
    testID: `gentle-reminder-${REENGAGEMENT_REMINDER_ID}`,
    label: NOTIFICATION_PREFERENCES_COPY.reengagementLabel,
    description: NOTIFICATION_PREFERENCES_COPY.reengagementDescription,
  },
];

export const REENGAGEMENT_NOTIFICATION_TITLE = 'Tiny Lifts';

export const REENGAGEMENT_NUDGE_COPY = [
  'The bar is right where you left it. Just do 5 empty-bar reps today?',
  'Your spot is saved. Just 5 empty-bar reps is plenty if you want a tiny start today.',
  'No pressure at all. The empty bar is ready whenever you are — even 5 reps counts.',
  'Good to see you whenever you are back. A few empty-bar reps today is enough.',
  'The bar is waiting, no rush. Just 5 empty-bar reps when it fits your day?',
] as const;

/** Extra days before a quiet re-engagement check-in is offered. */
export const INACTIVITY_REENGAGEMENT_DAYS = 3;
export const INACTIVITY_REENGAGEMENT_SECONDS =
  INACTIVITY_REENGAGEMENT_DAYS * 24 * 60 * 60;

/**
 * Shame and urgency vocabulary that must never appear in notification copy.
 * Kept alongside the catalogue so tests can guard every string.
 */
export const BANNED_NOTIFICATION_TERMS = [
  'missed',
  'miss',
  'overdue',
  'failed',
  'failure',
  'fail',
  'stalled',
  'streak',
  'broken',
  'skipped',
  'lazy',
  'behind',
  'punish',
  'punishment',
  'shame',
  'guilt',
  'guilty',
] as const;

const BANNED_TERM_PATTERN = new RegExp(
  `\\b(?:${BANNED_NOTIFICATION_TERMS.join('|')})\\b`,
  'i'
);

export const MISSED_WORKOUT_COUNT_PATTERN =
  /\b\d+\s+(?:(?:workouts?|sessions?|days?)\s+)?(?:missed|skipped|overdue|failed)\b|\b(?:missed|skipped|overdue|failed)\s+\d+\b/i;

export function findBannedNotificationTerms(text: string): string[] {
  const match = text.match(BANNED_TERM_PATTERN);
  return match ? [match[0].toLowerCase()] : [];
}

export function containsMissedWorkoutCount(text: string): boolean {
  return MISSED_WORKOUT_COUNT_PATTERN.test(text);
}

export function allNotificationCopy(): string[] {
  const anchors = TRANSITION_ANCHOR_LIST.flatMap((anchor) => [
    anchor.label,
    anchor.description,
    ...anchor.copyPool,
  ]);
  const settingsRows = GENTLE_REMINDER_ROWS.flatMap((row) => [
    row.label,
    row.description,
  ]);
  return [
    ...anchors,
    ...settingsRows,
    REENGAGEMENT_NOTIFICATION_TITLE,
    ...REENGAGEMENT_NUDGE_COPY,
    ACTIVE_REST_TIMER_CHANNEL_COPY.name,
    ACTIVE_REST_TIMER_CHANNEL_COPY.description,
    ...allActiveRestCountdownCopy(),
    ...allNotificationUiCopy(),
  ];
}

export function pickNotificationCopy(
  pool: readonly string[],
  random: () => number = Math.random
): string {
  if (pool.length === 0) {
    return '';
  }
  const rawIndex = Math.floor(random() * pool.length);
  const index = Math.min(pool.length - 1, Math.max(0, rawIndex));
  return pool[index];
}
