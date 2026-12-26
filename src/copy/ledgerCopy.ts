export const EFFORT_COPY = {
  easy: 'Easy',
  solid: 'Solid',
  grind: 'Grind',
} as const;

export const CARRYOVER_COPY = {
  prefix: 'Last time:',
  effortSeparator: ' — ',
  quote: '"',
} as const;

export const VAULT_COPY = {
  sessionSeparator: ' — ',
  sessionSuffix: 'Session',
  detailSeparator: ' • ',
  topSetSingular: 'top set',
  topSetPlural: 'top sets',
  topSetOf: 'of',
  warmupLabel: 'warm-up',
  loggedSetSingular: 'logged set',
  loggedSetPlural: 'logged sets',
  weightUnit: 'kg',
} as const;

export const HERO_SUMMARY_COPY = {
  empty: 'Session',
  liftSeparator: ' • ',
  multiLiftSeparator: ' • ',
  timesSeparator: ' × ',
  atSeparator: ' @ ',
  setsWord: 'sets',
  setsSeparator: ' · ',
  repSingular: 'rep',
  repPlural: 'reps',
  weightJoin: '/',
  weightUnit: 'kg',
  topPrefix: 'top',
  repsSeparator: ', ',
  warmupSetSingular: 'warm-up set',
  warmupSetPlural: 'warm-up sets',
} as const;

/**
 * Anti-shame Screen 5 affirmation pool (historically called "Dopamine Snacks").
 * Exactly 12 quotes in order. One is selected when a session commits, avoiding
 * the immediately preceding banked session's quote, and persisted on the
 * session log as `affirmationIndex`. Keep these additive and future-facing:
 * no streaks, missed days, or guilt.
 */
export const DOPAMINE_SNACKS = [
  'Inertia: defeated. You got under the bar today. Future you says thanks.',
  'Even the smallest deposit earns interest. Banked. Go rest.',
  'Showing up was the hard part. The rest is already saved.',
  'Bar moved, session banked. Nothing else required today.',
  "Consistency isn't all-or-nothing. Today counts.",
  'Zero guilt, zero catch-up. Just one solid deposit in the vault.',
  'You met your energy where it was and still lifted. Well banked.',
  'Some days build strength; other days keep the habit warm. Both matter.',
  'No chasing perfection — just another brick laid calmly.',
  'Quiet progress is still progress. Take the rest.',
  'You started, and that broke the hardest barrier. Logged and done.',
  'Enough for today. Let recovery do the rest.',
] as const;

/** Descriptive alias for the Screen 5 affirmation pool. */
export const SESSION_AFFIRMATIONS = DOPAMINE_SNACKS;
