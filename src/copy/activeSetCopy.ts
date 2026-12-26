export const FIRST_SET_LABELS = {
  emptyBar: 'Empty bar',
  firstWarmup: 'First warm-up',
  firstWorkSet: 'First work set',
} as const;

export const PLATE_CHANGE_COPY = {
  eachSide: 'Each side',
  remove: '− Remove',
  add: '+ Add',
  clearBar: 'Clear bar',
  noChange: 'No plate change',
} as const;

const FIRST_SET_CONTRACT_COPY =
  'Hit just this first set. If you choose to stop right after, you bank the workout. No guilt.';
const START_FIRST_SET_COPY = 'Start first set';

export const APP_BRAND_COPY = {
  name: 'tiny lifts',
  firstWord: 'tiny',
  secondWord: 'lifts',
} as const;

export const ACTIVE_SET_COPY = {
  appName: APP_BRAND_COPY.name,
  launchSubtitle: 'Welcome back. Zero pressure today.',
  firstSetContract: FIRST_SET_CONTRACT_COPY,
  startFirstSet: START_FIRST_SET_COPY,
  warmupCue: 'Smooth, controlled reps',
  // Legacy aliases kept for callers that still import the old copy keys.
  emptyBarContract: FIRST_SET_CONTRACT_COPY,
  startEmptyBar: START_FIRST_SET_COPY,
  bankWorkout: 'Bank workout',
  readyTitle: 'Session ready to bank.',
  readyBody:
    "Your completed sets are logged. Bank it whenever you're ready.",
  doneWarmup: 'Done',
  bankToday: 'Bank today & head home',
} as const;
