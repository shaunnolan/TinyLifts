const REST_MISSED_REP_DETAIL_TAIL =
  ' reps logged. Same weight next time.';
const VAULT_MISSED_REP_AFFIRMATION_PREFIX = 'Gravity won a rep today — ';
const VAULT_MISSED_REP_LOGGED_SUFFIX = ' logged.';
const VAULT_MISSED_REP_AFFIRMATION_RECOVERY =
  ' Same weight next time; bank it and recover.';

export const PROGRESSION_COPY = {
  shortSetMessage:
    "Gravity won that rep today — set logged. Rest up, we'll hit it again next time.",
  restMissedRepHeadline:
    'Gravity won that rep — set logged. Rest up for the next one.',
  deloadMessage:
    'Building speed: dropping weight 10% to move the bar fast today.',
  restMissedRepDetailTail: REST_MISSED_REP_DETAIL_TAIL,
  vaultMissedRepAffirmationPrefix: VAULT_MISSED_REP_AFFIRMATION_PREFIX,
  vaultMissedRepLoggedSuffix: VAULT_MISSED_REP_LOGGED_SUFFIX,
  vaultMissedRepAffirmationRecovery: VAULT_MISSED_REP_AFFIRMATION_RECOVERY,
  formatRestMissedRepDetail(reps: number, targetReps: number): string {
    return `${reps} of ${targetReps}${REST_MISSED_REP_DETAIL_TAIL}`;
  },
  formatVaultMissedRepAffirmation(
    reps: number,
    targetReps: number
  ): string {
    return `${VAULT_MISSED_REP_AFFIRMATION_PREFIX}${reps} of ${targetReps}${VAULT_MISSED_REP_LOGGED_SUFFIX}${VAULT_MISSED_REP_AFFIRMATION_RECOVERY}`;
  },
} as const;

export const SHORT_SET_MESSAGE = PROGRESSION_COPY.shortSetMessage;
export const REST_MISSED_REP_HEADLINE =
  PROGRESSION_COPY.restMissedRepHeadline;
export const DELOAD_MESSAGE = PROGRESSION_COPY.deloadMessage;

export const PROGRESSION_POLICY = {
  bannedShameTerms: ['failed', 'missed', 'stalled'],
  restMissedRepHeadlineBannedPhrases: ['next time'],
  vaultAffirmationBannedPhrases: ['rest up'],
} as const;
