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
 * Randomized, shame-free Dopamine Snack affirmations shown on Session Complete.
 * Keep these additive and future-facing: no streaks, missed days, or guilt.
 */
export const DOPAMINE_SNACKS = [
  'Inertia: defeated. You got under the bar today. Future you says thanks.',
  'Even the smallest deposit earns interest. Banked. Go rest.',
  'You showed up for one rep at a time. That is the whole trick.',
  'The bar is heavier than the excuses. Today you moved it anyway.',
  'A tiny lift is still a lift. Your future self just got a little stronger.',
] as const;
