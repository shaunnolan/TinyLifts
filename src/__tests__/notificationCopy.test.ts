import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  GENTLE_REMINDERS_HEADING,
  GENTLE_REMINDERS_SUBTITLE,
  NOTIFICATION_CHANNEL_COPY,
  NOTIFICATION_PREFERENCES_COPY,
  formatGentleReminderToggleAccessibilityLabel,
} from '../copy/notificationsCopy';
import {
  allNotificationCopy,
  BANNED_NOTIFICATION_TERMS,
  containsMissedWorkoutCount,
  findBannedNotificationTerms,
  GENTLE_REMINDER_ROWS,
  INACTIVITY_REENGAGEMENT_DAYS,
  INACTIVITY_REENGAGEMENT_SECONDS,
  MISSED_WORKOUT_COUNT_PATTERN,
  pickNotificationCopy,
  REENGAGEMENT_NUDGE_COPY,
  TRANSITION_ANCHOR_LIST,
  TRANSITION_ANCHORS,
} from '../notifications/notificationCopy';
import {
  createDefaultNotificationPreferences,
  normalizeNotificationPreferences,
} from '../notifications/notificationPreferences';
import {
  clearNotificationPreferences,
  loadNotificationPreferences,
  NOTIFICATION_PREFERENCES_STORAGE_KEY,
  saveNotificationPreferences,
} from '../storage/notificationPreferenceStorage';

describe('Notification copy catalogue', () => {
  it('defines the two routine transition anchors', () => {
    expect(TRANSITION_ANCHOR_LIST.map((anchor) => anchor.id)).toEqual([
      'heading-home',
      'sneakers-on',
    ]);
    for (const anchor of TRANSITION_ANCHOR_LIST) {
      expect(anchor.label.trim().length).toBeGreaterThan(0);
      expect(anchor.description.trim().length).toBeGreaterThan(0);
      expect(anchor.copyPool.length).toBeGreaterThan(0);
    }
    expect(TRANSITION_ANCHORS['heading-home'].copyPool.length).toBeGreaterThan(0);
    expect(TRANSITION_ANCHORS['sneakers-on'].copyPool.length).toBeGreaterThan(0);
  });

  it('includes the zero-guilt inactivity nudge copy', () => {
    expect(REENGAGEMENT_NUDGE_COPY.length).toBeGreaterThan(0);
    for (const text of REENGAGEMENT_NUDGE_COPY) {
      expect(text.trim().length).toBeGreaterThan(0);
      expect(findBannedNotificationTerms(text)).toEqual([]);
    }
    expect(INACTIVITY_REENGAGEMENT_SECONDS).toBe(
      INACTIVITY_REENGAGEMENT_DAYS * 24 * 60 * 60
    );
  });

  it('defines the Gentle reminders settings section rows and copy', () => {
    expect(GENTLE_REMINDER_ROWS.map((row) => row.id)).toEqual([
      'heading-home',
      'sneakers-on',
      'reengagement',
    ]);
    expect(GENTLE_REMINDER_ROWS.map((row) => row.testID)).toEqual([
      'gentle-reminder-heading-home',
      'gentle-reminder-sneakers-on',
      'gentle-reminder-gentle-check-in',
    ]);
    expect(GENTLE_REMINDER_ROWS[0]).toMatchObject({
      label: TRANSITION_ANCHORS['heading-home'].label,
      description: TRANSITION_ANCHORS['heading-home'].description,
    });
    expect(GENTLE_REMINDER_ROWS[1]).toMatchObject({
      label: TRANSITION_ANCHORS['sneakers-on'].label,
      description: TRANSITION_ANCHORS['sneakers-on'].description,
    });
    expect(GENTLE_REMINDER_ROWS[2]).toMatchObject({
      label: NOTIFICATION_PREFERENCES_COPY.reengagementLabel,
      description: NOTIFICATION_PREFERENCES_COPY.reengagementDescription,
    });
    expect(GENTLE_REMINDERS_HEADING).not.toMatch(/optional/i);
    expect(GENTLE_REMINDERS_HEADING).not.toMatch(/\d/);
    expect(NOTIFICATION_PREFERENCES_COPY.reengagementDescription).not.toMatch(
      /\bquiet\b[^.]*\bquiet\b/i
    );
    expect(
      formatGentleReminderToggleAccessibilityLabel(
        GENTLE_REMINDER_ROWS[0].label
      )
    ).toContain(GENTLE_REMINDERS_HEADING);
  });

  it('includes settings section and channel copy in the policy catalogue', () => {
    const catalogue = allNotificationCopy();
    expect(catalogue).toEqual(
      expect.arrayContaining([
        GENTLE_REMINDERS_HEADING,
        GENTLE_REMINDERS_SUBTITLE,
        NOTIFICATION_PREFERENCES_COPY.header,
        NOTIFICATION_PREFERENCES_COPY.heading,
        NOTIFICATION_PREFERENCES_COPY.intro,
        NOTIFICATION_PREFERENCES_COPY.subtitle,
        NOTIFICATION_PREFERENCES_COPY.reengagementLabel,
        NOTIFICATION_PREFERENCES_COPY.reengagementDescription,
        ...GENTLE_REMINDER_ROWS.flatMap((row) => [
          row.label,
          row.description,
        ]),
        formatGentleReminderToggleAccessibilityLabel(
          NOTIFICATION_PREFERENCES_COPY.reengagementLabel
        ),
        NOTIFICATION_CHANNEL_COPY.name,
        NOTIFICATION_CHANNEL_COPY.description,
      ])
    );
    expect(NOTIFICATION_CHANNEL_COPY.name).toBe(GENTLE_REMINDERS_HEADING);
  });

  it('never uses shame, overdue, or streak language anywhere in copy', () => {
    const banned = [...BANNED_NOTIFICATION_TERMS];
    expect(banned).toEqual(
      expect.arrayContaining(['missed', 'overdue', 'failed', 'streak'])
    );

    for (const text of allNotificationCopy()) {
      expect({ text, banned: findBannedNotificationTerms(text) }).toEqual({
        text,
        banned: [],
      });
      expect(containsMissedWorkoutCount(text)).toBe(false);
    }
  });

  it('never includes missed-workout counts or overdue wording', () => {
    for (const text of allNotificationCopy()) {
      expect(MISSED_WORKOUT_COUNT_PATTERN.test(text)).toBe(false);
      expect(containsMissedWorkoutCount(text)).toBe(false);
    }
    expect(containsMissedWorkoutCount('You missed 3 workouts')).toBe(true);
    expect(containsMissedWorkoutCount('2 overdue sessions')).toBe(true);
    expect(containsMissedWorkoutCount('3 workouts missed')).toBe(true);
    expect(containsMissedWorkoutCount('Just do 5 empty-bar reps today?')).toBe(
      false
    );
  });

  it('picks copy deterministically from a pool and clamps bad RNG values', () => {
    const pool = ['one', 'two', 'three'];
    expect(pickNotificationCopy(pool, () => 0)).toBe('one');
    expect(pickNotificationCopy(pool, () => 0.5)).toBe('two');
    expect(pickNotificationCopy(pool, () => 0.9999)).toBe('three');
    expect(pickNotificationCopy(pool, () => -1)).toBe('one');
    expect(pickNotificationCopy(pool, () => 42)).toBe('three');
    expect(pickNotificationCopy([], () => 0.5)).toBe('');
  });
});

describe('Notification preference storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('defaults every reminder to opt-out', () => {
    expect(createDefaultNotificationPreferences()).toEqual({
      anchors: {
        'heading-home': false,
        'sneakers-on': false,
      },
      reengagement: false,
    });
  });

  it('normalizes partial and invalid payloads defensively', () => {
    expect(normalizeNotificationPreferences(null)).toEqual(
      createDefaultNotificationPreferences()
    );
    expect(
      normalizeNotificationPreferences({
        anchors: { 'heading-home': true, 'sneakers-on': 'yes' },
        reengagement: 1,
      })
    ).toEqual({
      anchors: { 'heading-home': true, 'sneakers-on': false },
      reengagement: false,
    });
  });

  it('round-trips preferences through AsyncStorage', async () => {
    const prefs = {
      anchors: { 'heading-home': true, 'sneakers-on': false },
      reengagement: true,
    };
    await saveNotificationPreferences(prefs);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      NOTIFICATION_PREFERENCES_STORAGE_KEY,
      JSON.stringify(prefs)
    );
    expect(await loadNotificationPreferences()).toEqual(prefs);

    await clearNotificationPreferences();
    expect(await loadNotificationPreferences()).toBeNull();
  });

  it('returns null for corrupt stored payloads', async () => {
    await AsyncStorage.setItem(NOTIFICATION_PREFERENCES_STORAGE_KEY, '{oops');
    expect(await loadNotificationPreferences()).toBeNull();
  });
});
