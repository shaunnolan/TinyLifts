import {
  formatSetSlotLabel,
  formatSetTargetLine,
} from './format';
import { REST_REASSURANCE_COPY } from './restCopy';
import { formatWeightKg } from './weight';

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

export const ACTIVE_REST_TIMER_CHANNEL_COPY = {
  name: 'Active rest timer',
  description:
    'Quiet rest countdown on the lock screen and notification shade.',
} as const;

export const ACTIVE_REST_COUNTDOWN_COPY = {
  channelName: ACTIVE_REST_TIMER_CHANNEL_COPY.name,
  channelDescription: ACTIVE_REST_TIMER_CHANNEL_COPY.description,
  restTitlePrefix: 'Rest · Next:',
  restReassurance: REST_REASSURANCE_COPY,
  breatherTitlePrefix: 'Breather · Next:',
  breatherBodySuffix: 'Take a breath before starting.',
  emptyBarPrefix: 'Empty bar',
} as const;

export function formatRestCountdownSetLabel(set: {
  role: 'warmup' | 'work';
  ordinal: number;
  totalInRole: number;
}): string {
  return set.role === 'warmup'
    ? `Warm-up ${set.ordinal}`
    : `Set ${set.ordinal} of ${set.totalInRole}`;
}

export interface RestCountdownCopyInput {
  liftName: string;
  role: 'warmup' | 'work';
  ordinal: number;
  totalInRole: number;
  reps: number;
  achievedWeightKg: number;
}

export function formatRestCountdownCopy(input: RestCountdownCopyInput): {
  title: string;
  body: string;
} {
  const setLabel = formatRestCountdownSetLabel(input);
  return {
    title: `${ACTIVE_REST_COUNTDOWN_COPY.restTitlePrefix} ${input.liftName} (${setLabel})`,
    body: `${formatSetTargetLine(input.reps)} · ${formatWeightKg(
      input.achievedWeightKg
    )} kg`,
  };
}

export interface ExerciseTransitionCountdownCopyInput {
  liftName: string;
  role: 'warmup' | 'work';
  ordinal: number;
  achievedWeightKg: number;
  barWeightKg: number;
  isEmptyBar: boolean;
}

export function formatExerciseTransitionCountdownCopy(
  input: ExerciseTransitionCountdownCopyInput
): { title: string; body: string } {
  const firstSetLabel = formatSetSlotLabel(input.role, input.ordinal);
  const weightSummary = input.isEmptyBar
    ? `${ACTIVE_REST_COUNTDOWN_COPY.emptyBarPrefix} (${formatWeightKg(
        input.barWeightKg
      )} kg)`
    : `${formatWeightKg(input.achievedWeightKg)} kg`;
  return {
    title: `${ACTIVE_REST_COUNTDOWN_COPY.restTitlePrefix} ${input.liftName} (${firstSetLabel})`,
    body: `${weightSummary} · ${ACTIVE_REST_COUNTDOWN_COPY.restReassurance}`,
  };
}

export interface PreworkBreatherCountdownCopyInput {
  liftName: string;
  achievedWeightKg: number;
}

export function formatPreworkBreatherCountdownCopy(
  input: PreworkBreatherCountdownCopyInput
): { title: string; body: string } {
  return {
    title: `${ACTIVE_REST_COUNTDOWN_COPY.breatherTitlePrefix} ${input.liftName} (Work set 1)`,
    body: `${formatWeightKg(input.achievedWeightKg)} kg · ${ACTIVE_REST_COUNTDOWN_COPY.breatherBodySuffix}`,
  };
}

export function allActiveRestCountdownCopy(): string[] {
  return [
    ACTIVE_REST_TIMER_CHANNEL_COPY.name,
    ACTIVE_REST_TIMER_CHANNEL_COPY.description,
    ACTIVE_REST_COUNTDOWN_COPY.breatherBodySuffix,
    ...Object.values(
      formatRestCountdownCopy({
        liftName: 'Squat',
        role: 'work',
        ordinal: 2,
        totalInRole: 5,
        reps: 5,
        achievedWeightKg: 70,
      })
    ),
    ...Object.values(
      formatRestCountdownCopy({
        liftName: 'Squat',
        role: 'warmup',
        ordinal: 2,
        totalInRole: 4,
        reps: 5,
        achievedWeightKg: 40,
      })
    ),
    ...Object.values(
      formatExerciseTransitionCountdownCopy({
        liftName: 'Bench press',
        role: 'warmup',
        ordinal: 1,
        achievedWeightKg: 30,
        barWeightKg: 20,
        isEmptyBar: false,
      })
    ),
    ...Object.values(
      formatExerciseTransitionCountdownCopy({
        liftName: 'Bench press',
        role: 'work',
        ordinal: 1,
        achievedWeightKg: 20,
        barWeightKg: 20,
        isEmptyBar: true,
      })
    ),
    ...Object.values(
      formatPreworkBreatherCountdownCopy({
        liftName: 'Squat',
        achievedWeightKg: 70,
      })
    ),
  ];
}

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
    ...allActiveRestCountdownCopy(),
  ];
}
