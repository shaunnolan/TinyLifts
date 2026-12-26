import { CHECKMARK } from './launchCopy';

export const SESSION_COMPLETE_COPY = {
  checkmark: CHECKMARK,
  title: 'Workout banked.',
  subtitle: 'Every single rep counted today.',
  todayWorkoutTitle: "Today's workout",
  lifetimeVaultTitle: 'Lifetime vault',
  cta: 'Done',
  vaultLockedBadge: `${CHECKMARK} Vault locked`,
  volumeToday: 'Volume today',
  volumeTodayWithWarmups: 'Volume today · incl. warm-ups',
  totalVolumeLabel: 'Total volume',
  volumeIncludesWarmups: 'incl. warm-ups',
  sessionSingular: 'Session',
  sessionPlural: 'Sessions',
  newPrLabel: 'NEW PR',
  topLiftLabel: 'TOP LIFT',
  warmupLabel: 'WARM-UP',
  rowPrLabel: 'PR',
  nextSessionCaption: 'Next session',
  forwardMomentumSubtext: 'Your spot is saved.',
  effortQuestion: 'How did it feel today?',
  noteInputAccessibilityLabel: 'Quick note (optional)',
  noteInputPlaceholder: 'Quick note (optional)...',
  legacy: {
    dopamineSnack: '💡 Dopamine snack',
    depositedIntoLedger: 'Deposited into Lifetime Bank Ledger',
    vaultLockEngaged: 'VAULT LOCK ENGAGED',
    addedToLifetimeBank: 'added to your lifetime bank',
    spotSaved: '· Spot saved',
    bankWorkoutCta: 'Bank workout & close',
    uppercaseCta: 'BANK WORKOUT & CLOSE',
    carriedForward: 'Carried forward',
    // Retired v1 Governor / Safe Bonus card copy, kept only for copy guards.
    governorTitle: '1 safe bonus exercise (3 min max)',
    governorToggleLabel: 'Add 1 set of curls / hang',
    governorActiveNote: '1 bonus active • 3 min cap',
    governorExplanation:
      'You killed it today. Saving that extra 10% of energy is how you protect next session.',
  },
} as const;

export const SESSION_COMPLETE_POLICY = {
  bannedShameTerms: [
    'streak',
    'missed',
    'overdue',
    'calendar',
    'broken',
    'failed',
  ],
} as const;
