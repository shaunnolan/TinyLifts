import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  allNotificationCopy,
  BANNED_NOTIFICATION_TERMS,
  containsMissedWorkoutCount,
  findBannedNotificationTerms,
  INACTIVITY_REENGAGEMENT_DAYS,
  INACTIVITY_REENGAGEMENT_SECONDS,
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
    expect(TRANSITION_ANCHOR_LIST.map((anchor) => anchor.label)).toEqual([
      'Heading home?',
      'Sneakers on?',
    ]);
    expect(TRANSITION_ANCHORS['heading-home'].copyPool.length).toBeGreaterThan(0);
    expect(TRANSITION_ANCHORS['sneakers-on'].copyPool.length).toBeGreaterThan(0);
  });

  it('includes the zero-guilt inactivity nudge copy', () => {
    expect(REENGAGEMENT_NUDGE_COPY).toContain(
      'The bar is right where you left it. Just do 5 empty-bar reps today?'
    );
    expect(INACTIVITY_REENGAGEMENT_SECONDS).toBe(
      INACTIVITY_REENGAGEMENT_DAYS * 24 * 60 * 60
    );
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
      expect(text).not.toMatch(
        /\b\d+\s+(?:workouts?|sessions?|days?)\s+(?:missed|skipped|overdue)\b/i
      );
    }
    expect(containsMissedWorkoutCount('You missed 3 workouts')).toBe(true);
    expect(containsMissedWorkoutCount('2 overdue sessions')).toBe(true);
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
