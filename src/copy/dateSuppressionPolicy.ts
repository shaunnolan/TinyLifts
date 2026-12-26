/**
 * D1A date-suppression copy policy shared by UI, notification, widget, and
 * regression tests.
 *
 * Forbidden in rendered text, accessibility labels, notification text, and
 * widget payloads: calendar dates, wall-clock times, weekday/month names,
 * exact elapsed day/week/month/hour counts, and streak/overdue/missed counts.
 *
 * Explicitly allowed and intentionally not flagged: internal timestamps and
 * identifiers, vague re-entry phrasing ("Been a couple of weeks"), non-calendar
 * relative words ("today", "next session", "next time", "after a few days
 * off"), durations and MM:SS countdown timers, numeric volume/session counts,
 * and internal notification schedule hour/minute parameters that never reach
 * title/body text.
 */

const MONTH_NAME_PATTERN =
  'January|February|March|April|May|June|July|August|September|October|November|December|Sept|Sep|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Oct|Nov|Dec';

export const DATE_SUPPRESSION_POLICY = {
  /** ISO-style, dotted/slashed year dates, and short M/D dates like 12/26. */
  calendarDatePatterns: [
    /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/,
    /\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/,
    /\b(?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12]\d|3[01])\b/,
  ],
  /**
   * Standard capitalized English weekday/month names as rendered in UI copy;
   * case-sensitive so prose words like "may", "sat", or "sun" are not flagged.
   */
  weekdayPattern:
    /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Tues|Tue|Thurs|Thur|Thu|Mon|Wed|Fri|Sat|Sun)\b/,
  monthPattern: new RegExp(`\\b(?:${MONTH_NAME_PATTERN})\\b`),
  clockTimeWithMeridiemPattern:
    /\b(?:0?[1-9]|1[0-2]):[0-5]\d\s*[ap]\.?m\.?(?!\w)/i,
  /** Bare 24h-style clocks also match MM:SS timers; see allowCountdownTimers. */
  clockTime24hPattern: /\b(?:[01]?\d|2[0-3]):[0-5]\d\b/,
  exactElapsedCountPattern:
    /\b(?:\d+\+?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\s*[- ]?\s*(?:days?|weeks?|months?|hours?|hrs?)\b/i,
  streakOrOverduePattern: /\b(?:streak|overdue|behind schedule)\b/i,
  missedCountPattern:
    /\b\d+\+?\s+(?:(?:workouts?|sessions?|days?|weeks?)\s+)?(?:missed|skipped|overdue|failed)\b|\b(?:missed|skipped|overdue|failed)\s+\d+\b/i,
} as const;

/**
 * Stale (>= 24h) unfinished sessions show the quiet Launch Unfinished workout
 * card. It may say the session is unfinished, but must never expose how many
 * days/hours ago it was saved or any calendar date/time.
 */
export const STALE_WORKOUT_CARD_POLICY = {
  title: 'Unfinished workout',
  bannedElapsedTerms: [
    'day ago',
    'days ago',
    'week ago',
    'weeks ago',
    'month ago',
    'months ago',
    'hour ago',
    'hours ago',
    'last trained',
    'last lifted',
  ],
} as const;

export interface DateSuppressionViolation {
  rule: string;
  match: string;
}

export interface DateSuppressionCheckOptions {
  /**
   * Timer surfaces render MM:SS countdowns, which are allowed. Only set this on
   * those surfaces; meridiem wall-clock times are still flagged.
   */
  allowCountdownTimers?: boolean;
}

export function findDateSuppressionViolations(
  text: string,
  options: DateSuppressionCheckOptions = {}
): DateSuppressionViolation[] {
  if (!text) {
    return [];
  }
  const violations: DateSuppressionViolation[] = [];
  const record = (rule: string, pattern: RegExp) => {
    const match = text.match(pattern);
    if (match) {
      violations.push({ rule, match: match[0] });
    }
  };

  DATE_SUPPRESSION_POLICY.calendarDatePatterns.forEach((pattern) => {
    record('calendarDate', pattern);
  });
  record('weekday', DATE_SUPPRESSION_POLICY.weekdayPattern);
  record('month', DATE_SUPPRESSION_POLICY.monthPattern);
  record(
    'clockTime',
    DATE_SUPPRESSION_POLICY.clockTimeWithMeridiemPattern
  );
  if (!options.allowCountdownTimers) {
    record('clockTime', DATE_SUPPRESSION_POLICY.clockTime24hPattern);
  }
  record(
    'exactElapsedCount',
    DATE_SUPPRESSION_POLICY.exactElapsedCountPattern
  );
  record('streakOrOverdue', DATE_SUPPRESSION_POLICY.streakOrOverduePattern);
  record('missedCount', DATE_SUPPRESSION_POLICY.missedCountPattern);
  return violations;
}
