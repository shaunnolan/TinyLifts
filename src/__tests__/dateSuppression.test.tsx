import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ReentryCard } from '../components/ReentryCard';
import {
  DATE_SUPPRESSION_POLICY,
  STALE_WORKOUT_CARD_POLICY,
  findDateSuppressionViolations,
} from '../copy/dateSuppressionPolicy';
import {
  DEFAULT_WIDGET_NEXT_LABEL,
  LAUNCH_POLICY,
  WIDGET_APP_LABEL,
  WIDGET_BRAND,
  WIDGET_DESCRIPTION,
  WIDGET_START_LABEL,
  WIDGET_START_URL,
  formatWidgetNextActionEmptyBar,
  formatWidgetNextActionWeighted,
} from '../copy/launchCopy';
import {
  DOPAMINE_SNACKS,
  EFFORT_COPY,
  HERO_SUMMARY_COPY,
  VAULT_COPY,
} from '../copy/ledgerCopy';
import {
  GENTLE_REMINDERS_HEADING,
  GENTLE_REMINDERS_SUBTITLE,
  NOTIFICATION_CHANNEL_COPY,
  NOTIFICATION_PREFERENCES_COPY,
} from '../copy/notificationsCopy';
import {
  DELOAD_NOTICE_COPY,
  MAINTENANCE_CUE_COPY,
  PROGRESSION_COPY,
  REDUCED_SESSION_CHOICE_COPY,
  formatDeloadNotice,
  getMaintenanceCue,
  getReducedSessionChoiceCopy,
} from '../copy/progressionCopy';
import { allRecoveryCopy } from '../copy/recoveryCopy';
import {
  REENTRY_ACK_COPY,
  REENTRY_CARD_COPY,
  REENTRY_TIER_COPY,
  formatReentryDropLabel,
  formatReentryEaseCtaLabel,
  formatReentryHeadline,
  formatReentryPreviewLine,
} from '../copy/reentryCopy';
import {
  SESSION_COMPLETE_COPY,
  SESSION_COMPLETE_POLICY,
} from '../copy/sessionCompleteCopy';
import {
  RESET_LOCAL_DATA_COPY,
  SETTINGS_COPY,
} from '../copy/settingsCopy';
import { STATION_SHIFT_COPY } from '../copy/stationShiftCopy';
import {
  allNotificationCopy,
  pickNotificationCopy,
  REENGAGEMENT_NUDGE_COPY,
  REENGAGEMENT_NOTIFICATION_TITLE,
  TRANSITION_ANCHOR_LIST,
} from '../notifications/notificationCopy';
import {
  cueSettingsForMode,
  scheduleReengagementNudge,
  scheduleTransitionAnchorNotification,
} from '../notifications/notificationScheduler';
import { REST_CUE_NOTIFICATION_COPY } from '../notifications/restCueNotification';
import type { BankedSessionLog } from '../ledger/ledgerMath';
import { computeBankedKg } from '../ledger/ledgerMath';
import { LIFT_NAMES } from '../program/programEngine';
import type {
  BatteryLevel,
  CompletedSetRecord,
} from '../program/programEngine';
import type { DeloadEvent } from '../program/progression';
import { REENTRY_DAY_MS } from '../program/reentry';
import { buildActiveSessionSnapshot } from '../session/activeSession';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  buildDefaultWidgetSnapshot,
  buildWidgetSnapshot,
} from '../widget/widgetNextAction';
import type {
  WidgetSnapshot,
  WidgetSnapshotSource,
} from '../widget/widgetNextAction';

declare const require: (moduleName: string) => any;
declare const process: { cwd: () => string };

const NOW = Date.parse('2026-06-15T12:00:00.000Z');
const HOUR_MS = 3_600_000;
const WIDGET_TEMPLATE_FILES = [
  'TinyLiftsWidgetProvider.kt',
  'res/layout/tinylifts_widget.xml',
  'res/layout/tinylifts_widget_compact.xml',
  'res/drawable/tinylifts_widget_background.xml',
  'res/drawable/tinylifts_widget_button_background.xml',
  'res/values/tinylifts_widget_colors.xml',
  'res/values-night/tinylifts_widget_colors.xml',
  'res/values/tinylifts_widget_strings.xml',
  'res/xml/tinylifts_widget_info.xml',
] as const;

function flattenStrings(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.flatMap(flattenStrings);
  }
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(flattenStrings);
  }
  return [];
}

function renderedOutput(screen: { toJSON: () => unknown }): string {
  return JSON.stringify(screen.toJSON() ?? '');
}

async function renderWithProviders(ui: React.ReactElement) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider initialPreference="light">{ui}</ThemeProvider>
    </SafeAreaProvider>
  );
}

function formattedDateVariants(isoTimestamp: string): string[] {
  const date = new Date(isoTimestamp);
  const variants = new Set<string>([
    isoTimestamp,
    isoTimestamp.slice(0, 10),
    date.toISOString(),
    date.toISOString().slice(0, 10),
    date.toDateString(),
    date.toTimeString(),
    date.toLocaleDateString('en-US'),
    date.toLocaleDateString('en-GB'),
    date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    date.toLocaleDateString('en-US', { weekday: 'long' }),
    date.toLocaleDateString('en-US', { weekday: 'short' }),
    date.toLocaleDateString('en-US', { month: 'long' }),
    date.toLocaleDateString('en-US', { month: 'short' }),
    date.toLocaleTimeString('en-US'),
  ]);
  return [...variants].filter((variant) => variant.trim().length > 0);
}

function makeBankedLog(
  id: string,
  completedSets: CompletedSetRecord[] = [],
  overrides: Partial<BankedSessionLog> = {}
): BankedSessionLog {
  return {
    id,
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    completedSets,
    addedKg: 0,
    effort: 'solid',
    note: '',
    nextUpWorkoutId: 'B',
    nextUpLabel: 'Next up: Workout B',
    bankedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
}

function seedStore(overrides: Record<string, unknown> = {}) {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: 0,
    restCuePlayed: false,
    restCueScheduledFor: null,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    stallCounts: {},
    sessionExtended: false,
    lastSetUndo: null,
    savedActiveSession: null,
    sessionEffort: null,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

interface SeedBankedOptions {
  completedSets: CompletedSetRecord[];
  sessionHistory?: BankedSessionLog[];
  pendingDeloads?: DeloadEvent[];
  battery?: BatteryLevel;
  targetWeightKg?: number;
  sessionsBanked?: number;
}

function seedBankedStore(options: SeedBankedOptions) {
  const targetWeightKg = options.targetWeightKg ?? 20;
  seedStore({
    phase: 'banked',
    battery: options.battery ?? 'full',
    targetWeightKg,
    completedSets: options.completedSets,
    sessionsBanked: options.sessionsBanked ?? 1,
    lifetimeBankKg: computeBankedKg(options.completedSets, targetWeightKg),
    sessionHistory: options.sessionHistory ?? [],
    pendingDeloads: options.pendingDeloads ?? [],
    lastSession: null,
  });
}

function workSetsFor(
  liftId: CompletedSetRecord['liftId'],
  weightKg: number,
  reps: number[] = [5, 5, 5],
  targetReps = 5
): CompletedSetRecord[] {
  return reps.map((actualReps, index) => ({
    liftId,
    role: 'work' as const,
    ordinal: index + 1,
    reps: actualReps,
    targetReps,
    targetWeightKg: weightKg,
  }));
}

const REENTRY_GAP_CASES = [
  [14, 'couple-of-weeks', 0.1],
  [19, 'couple-of-weeks', 0.1],
  [27, 'couple-of-weeks', 0.1],
  [28, 'little-while', 0.2],
  [33, 'little-while', 0.2],
  [59, 'little-while', 0.2],
  [60, 'fresh-start', 0.3],
  [75, 'fresh-start', 0.3],
] as const;

describe('D1A date-suppression policy', () => {
  it.each([
    '26 Dec 2026',
    '2026-12-26',
    '12/26',
    'Saturday',
    'Tue',
    'December',
    'Dec',
    '8:15 pm',
    '14:30',
    '14 days',
    '19 days since your last lift',
    '2 weeks ago',
    '3 months',
    '24 hours',
    '4-day streak',
    '2 overdue sessions',
    'You missed 3 workouts',
  ])('flags forbidden user-facing text: %s', (forbidden) => {
    expect(findDateSuppressionViolations(forbidden).length).toBeGreaterThan(0);
  });

  it.each([
    'Welcome back. Zero pressure today.',
    'Next up: Workout B • Squat — First warm-up (5 × 30 kg)',
    'Your spot is saved.',
    'Been a couple of weeks',
    'Been a little while',
    'Welcome back — fresh start',
    'A friendly hello after a few days off. No catch-up needed.',
    'Just do 5 empty-bar reps today?',
    'Gravity won a rep today — 4 of 5 logged. Same weight next time; bank it and recover.',
    'Building speed: dropping weight 10% to move the bar fast today.',
    'Low Battery: 1 top work set, guilt-free.',
    'Volume today · incl. warm-ups',
    'Lifetime vault',
    '+1,920 kg',
    '1 × 5 @ 70 kg',
    'Squat: 70 kg → 62 kg',
    'Set up bench press with the empty bar.',
    'Next: Barbell row — Warm-up 1 (5 reps × 25 kg)',
    'Reset local data?',
    'Clears saved workouts, weights, equipment, and settings on this device. This can\'t be undone.',
  ])('allows approved non-calendar copy: %s', (allowed) => {
    expect(findDateSuppressionViolations(allowed)).toEqual([]);
  });

  it('allows MM:SS countdown timers only on timer surfaces', () => {
    expect(findDateSuppressionViolations('03:00').length).toBeGreaterThan(0);
    expect(
      findDateSuppressionViolations('03:00', { allowCountdownTimers: true })
    ).toEqual([]);
    expect(
      findDateSuppressionViolations('8:15 pm', {
        allowCountdownTimers: true,
      }).length
    ).toBeGreaterThan(0);
    expect(DATE_SUPPRESSION_POLICY.weekdayPattern.test('Tuesday')).toBe(true);
    expect(DATE_SUPPRESSION_POLICY.monthPattern.test('December')).toBe(true);
  });

  it('keeps Settings, Reset local data, and Station Shift copy date-free', () => {
    const strings = flattenStrings({
      SETTINGS_COPY,
      RESET_LOCAL_DATA_COPY,
      STATION_SHIFT_COPY,
    });
    expect(strings.length).toBeGreaterThan(0);
    for (const text of strings) {
      expect({ text, violations: findDateSuppressionViolations(text) }).toEqual(
        { text, violations: [] }
      );
    }
  });
});

describe('D1A date suppression — Shame-Free Re-entry Card', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it.each(REENTRY_GAP_CASES)(
    'renders the %i-day gap (%s tier) with no day count, bankedAt date, weekday, or month name',
    async (days, tierId, dropPct) => {
      const bankedAt = new Date(NOW - days * REENTRY_DAY_MS).toISOString();
      const lastSession = makeBankedLog('reentry-session', [], { bankedAt });
      seedStore({
        lastSession,
        sessionHistory: [lastSession],
        sessionsBanked: 1,
        dismissedReentryForSessionId: null,
      });

      const screen = await renderWithProviders(<ReentryCard now={NOW} />);
      expect(screen.getByTestId('reentry-card')).toBeTruthy();
      expect(screen.getByTestId('reentry-headline')).toHaveTextContent(
        formatReentryHeadline(tierId)
      );
      expect(screen.getByTestId('reentry-drop-label')).toHaveTextContent(
        formatReentryDropLabel(dropPct)
      );
      expect(screen.getByTestId('reentry-body')).toHaveTextContent(
        REENTRY_CARD_COPY.body
      );

      const rendered = renderedOutput(screen);
      expect(findDateSuppressionViolations(rendered)).toEqual([]);
      expect(rendered).not.toMatch(
        new RegExp(`\\b${days}\\+?\\s*(?:days?|weeks?|months?)\\b`, 'i')
      );
      for (const variant of formattedDateVariants(bankedAt)) {
        expect(rendered).not.toContain(variant);
      }
    }
  );

  it('keeps every re-entry tier, action, ack, preview, and formatter string date-free', () => {
    const strings = [
      ...flattenStrings({ REENTRY_TIER_COPY, REENTRY_CARD_COPY, REENTRY_ACK_COPY }),
      ...[0.1, 0.2, 0.3].flatMap((dropPct) => [
        formatReentryDropLabel(dropPct),
        formatReentryEaseCtaLabel(dropPct),
      ]),
      formatReentryPreviewLine('Squat', 70, 62) ?? '',
    ];
    for (const text of strings) {
      expect({ text, violations: findDateSuppressionViolations(text) }).toEqual(
        { text, violations: [] }
      );
    }
  });
});

describe('D1A date suppression — Launch and stale unfinished-workout policy', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders no carryover card or date/elapsed text for a >=24h-old last session, and keeps the stale Unfinished workout card date-free', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const staleBankedAt = new Date(NOW - 30 * HOUR_MS).toISOString();
    const lastSession = makeBankedLog('stale-session', [], {
      bankedAt: staleBankedAt,
    });
    const staleSnapshot = buildActiveSessionSnapshot(
      {
        phase: 'active',
        programId: 'stronglifts-5x5',
        workoutId: 'A',
        battery: 'full',
        targetWeightKg: 20,
        liftWeights: {},
        completedSets: [
          {
            liftId: 'squat',
            role: 'work',
            ordinal: 1,
            reps: 5,
            targetReps: 5,
            targetWeightKg: 20,
          },
        ],
        loadedPlatesPerSideKg: [],
        restEndsAt: null,
        breatherEndsAt: null,
        restDurationMs: 180_000,
        restCuePlayed: false,
        restCueScheduledFor: null,
        pendingStationShift: null,
        lastSetFeedback: null,
        lastSetUndo: null,
        sessionEffort: null,
        sessionNote: '',
      },
      NOW - 30 * HOUR_MS
    );
    seedStore({
      lastSession,
      sessionHistory: [lastSession],
      sessionsBanked: 1,
      dismissedReentryForSessionId: null,
      savedActiveSession: staleSnapshot,
    });

    const screen = await renderWithProviders(<EmptyBarSmokeScreen />);
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    // Below the 14-day threshold the Re-entry Card stays hidden.
    expect(screen.queryByTestId('reentry-card')).toBeNull();
    const removedCarryoverPattern = new RegExp(
      LAUNCH_POLICY.removedHomepageCopy.join('|'),
      'i'
    );
    expect(screen.queryByText(removedCarryoverPattern)).toBeNull();

    // A stale (>= 24h) persisted session surfaces the calm recovery card with
    // no date, weekday, month, wall-clock time, or elapsed day/hour count.
    expect(screen.getByTestId('unfinished-workout-card')).toBeTruthy();
    expect(screen.getByTestId('unfinished-workout-title')).toHaveTextContent(
      STALE_WORKOUT_CARD_POLICY.title
    );
    expect(screen.getByTestId('unfinished-workout-resume-button')).toBeTruthy();
    expect(
      screen.getByTestId('unfinished-workout-discard-button')
    ).toBeTruthy();

    const rendered = renderedOutput(screen);
    expect(rendered).not.toMatch(removedCarryoverPattern);
    expect(findDateSuppressionViolations(rendered)).toEqual([]);
    expect(rendered).not.toMatch(/\b\d+\+?\s*(?:hours?|hrs?)\b/i);
    const elapsedPattern = new RegExp(
      STALE_WORKOUT_CARD_POLICY.bannedElapsedTerms.join('|'),
      'i'
    );
    expect(rendered).not.toMatch(elapsedPattern);
    const staleIso = new Date(NOW - 30 * HOUR_MS).toISOString();
    for (const variant of [
      ...formattedDateVariants(staleBankedAt),
      ...formattedDateVariants(staleIso),
    ]) {
      expect(rendered).not.toContain(variant);
    }
  });
});

describe('D1A date suppression — Screen 5 Session Complete', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function expectScreen5DateFree(
    screen: Awaited<ReturnType<typeof renderWithProviders>>
  ) {
    const rendered = renderedOutput(screen);
    expect(findDateSuppressionViolations(rendered)).toEqual([]);
    expect(rendered).not.toMatch(
      new RegExp(
        `\\b(?:${SESSION_COMPLETE_POLICY.bannedShameTerms.join('|')})\\b`,
        'i'
      )
    );
    expect(rendered).not.toMatch(/\b(?:streak|overdue)\b/i);
    expect(rendered).not.toMatch(
      /\b\d+\+?\s*(?:days?|weeks?|months?|hours?)\b/i
    );
  }

  it('renders a default TOP LIFT session with a deload notice without dates, weekdays, months, streaks, or overdue counts', async () => {
    const completedSets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'warmup',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 30,
      },
      ...workSetsFor('squat', 70),
    ];
    const previousSessions: BankedSessionLog[] = [
      makeBankedLog('previous-1', [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetReps: 5,
          targetWeightKg: 100,
        },
      ]),
    ];
    const pendingDeloads: DeloadEvent[] = [
      {
        liftId: 'squat',
        liftName: LIFT_NAMES.squat,
        previousWeightKg: 70,
        newWeightKg: 62.5,
        message: PROGRESSION_COPY.deloadMessage,
      },
    ];
    seedBankedStore({
      completedSets,
      sessionHistory: previousSessions,
      pendingDeloads,
    });

    const screen = await renderWithProviders(<EmptyBarSmokeScreen />);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('deload-message-squat')).toBeTruthy();
    expect(screen.getByText(DELOAD_NOTICE_COPY.caption)).toBeTruthy();
    expect(screen.getByText(formatDeloadNotice(62.5))).toBeTruthy();
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.topLiftLabel
    );
    expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
    expectScreen5DateFree(screen);
  });

  it('renders a PR session without dates, weekdays, months, streaks, or overdue counts', async () => {
    seedBankedStore({
      completedSets: workSetsFor('squat', 70),
      sessionHistory: [],
    });

    const screen = await renderWithProviders(<EmptyBarSmokeScreen />);
    expect(screen.getByTestId('hero-lift-pr-pill-squat')).toBeTruthy();
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );
    expectScreen5DateFree(screen);
  });

  it('renders a missed-work-set session without dates, weekdays, months, streaks, or overdue/missed counts', async () => {
    seedBankedStore({
      completedSets: workSetsFor('squat', 70, [5, 5, 4]),
      sessionHistory: [],
    });

    const screen = await renderWithProviders(<EmptyBarSmokeScreen />);
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      PROGRESSION_COPY.formatVaultMissedRepAffirmation(4, 5)
    );
    expectScreen5DateFree(screen);
  });

  it('renders a warm-up-only early exit without dates, weekdays, months, streaks, or overdue counts', async () => {
    const completedSets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'warmup',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 30,
      },
      {
        liftId: 'squat',
        role: 'warmup',
        ordinal: 2,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 40,
      },
    ];
    seedBankedStore({
      completedSets,
      sessionHistory: [],
      battery: 'half',
    });

    const screen = await renderWithProviders(<EmptyBarSmokeScreen />);
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.warmupLabel
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expectScreen5DateFree(screen);
  });

  it('keeps Screen 5 copy pools, deload and affirmation templates date-free', () => {
    const strings = [
      ...flattenStrings({
        SESSION_COMPLETE_COPY,
        EFFORT_COPY,
        HERO_SUMMARY_COPY,
        VAULT_COPY,
        PROGRESSION_COPY,
        DELOAD_NOTICE_COPY,
        MAINTENANCE_CUE_COPY,
        REDUCED_SESSION_CHOICE_COPY,
        RESET_LOCAL_DATA_COPY,
        SETTINGS_COPY,
        STATION_SHIFT_COPY,
        REST_CUE_NOTIFICATION_COPY,
      }),
      ...allRecoveryCopy(),
      ...DOPAMINE_SNACKS,
      formatDeloadNotice(62.5),
      getMaintenanceCue('half') ?? '',
      getMaintenanceCue('low') ?? '',
      getReducedSessionChoiceCopy('half').title,
      getReducedSessionChoiceCopy('low').title,
      PROGRESSION_COPY.formatRestMissedRepDetail(4, 5),
      PROGRESSION_COPY.formatRestMissedRepDetail(1, 5),
      PROGRESSION_COPY.formatVaultMissedRepAffirmation(4, 5),
      PROGRESSION_COPY.formatVaultMissedRepAffirmation(1, 5),
    ];
    for (const text of strings) {
      expect({ text, violations: findDateSuppressionViolations(text) }).toEqual(
        { text, violations: [] }
      );
    }
    const shamePattern = new RegExp(
      `\\b(?:${SESSION_COMPLETE_POLICY.bannedShameTerms.join('|')})\\b`,
      'i'
    );
    const shameChecked = [
      ...DOPAMINE_SNACKS,
      ...flattenStrings({ SESSION_COMPLETE_COPY }),
    ];
    for (const text of shameChecked) {
      expect({ text, shame: shamePattern.test(text) }).toEqual({
        text,
        shame: false,
      });
    }
  });
});

describe('D1A date suppression — notification copy and scheduler payloads', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('keeps every notification string, settings row, and channel copy date-free', () => {
    const strings = [
      ...allNotificationCopy(),
      GENTLE_REMINDERS_HEADING,
      GENTLE_REMINDERS_SUBTITLE,
      ...flattenStrings(NOTIFICATION_PREFERENCES_COPY),
      ...flattenStrings(NOTIFICATION_CHANNEL_COPY),
      REENGAGEMENT_NOTIFICATION_TITLE,
      ...REENGAGEMENT_NUDGE_COPY,
    ];
    for (const text of strings) {
      expect({ text, violations: findDateSuppressionViolations(text) }).toEqual(
        { text, violations: [] }
      );
    }
    for (const anchor of TRANSITION_ANCHOR_LIST) {
      const surfaces = [anchor.label, anchor.description, ...anchor.copyPool];
      const clockLabel = `${String(anchor.hour).padStart(2, '0')}:${String(
        anchor.minute
      ).padStart(2, '0')}`;
      for (const text of surfaces) {
        expect(text).not.toContain(clockLabel);
      }
      expect(findDateSuppressionViolations(surfaces.join('\n'))).toEqual([]);
    }
  });

  it('keeps scheduled titles and bodies clean and never leaks schedule hour/minute params', async () => {
    const cues = cueSettingsForMode('sound-and-haptics');
    const mockedSchedule = jest.mocked(Notifications.scheduleNotificationAsync);

    for (const anchor of TRANSITION_ANCHOR_LIST) {
      for (let index = 0; index < anchor.copyPool.length; index += 1) {
        const random = () => (index + 0.5) / anchor.copyPool.length;
        mockedSchedule.mockClear();
        await scheduleTransitionAnchorNotification(anchor.id, cues, { random });
        expect(mockedSchedule).toHaveBeenCalledTimes(1);
        const request = mockedSchedule.mock.calls[0][0];
        const title = String(request.content.title ?? '');
        const body = String(request.content.body ?? '');
        expect(title).toBe(anchor.label);
        expect(body).toBe(pickNotificationCopy(anchor.copyPool, random));
        expect(findDateSuppressionViolations(`${title}\n${body}`)).toEqual([]);
        expect(request.trigger).toMatchObject({
          hour: anchor.hour,
          minute: anchor.minute,
        });
        const clockLabel = `${String(anchor.hour).padStart(2, '0')}:${String(
          anchor.minute
        ).padStart(2, '0')}`;
        expect(`${title}\n${body}`).not.toContain(clockLabel);
      }
    }

    for (let index = 0; index < REENGAGEMENT_NUDGE_COPY.length; index += 1) {
      const random = () => (index + 0.5) / REENGAGEMENT_NUDGE_COPY.length;
      mockedSchedule.mockClear();
      await scheduleReengagementNudge(cues, { random });
      expect(mockedSchedule).toHaveBeenCalledTimes(1);
      const request = mockedSchedule.mock.calls[0][0];
      const title = String(request.content.title ?? '');
      const body = String(request.content.body ?? '');
      expect(title).toBe(REENGAGEMENT_NOTIFICATION_TITLE);
      expect(body).toBe(pickNotificationCopy(REENGAGEMENT_NUDGE_COPY, random));
      expect(findDateSuppressionViolations(`${title}\n${body}`)).toEqual([]);
    }
  });
});

describe('D1A date suppression — Android widget snapshots and templates', () => {
  function widgetSource(
    overrides: Partial<WidgetSnapshotSource> = {}
  ): WidgetSnapshotSource {
    return {
      phase: 'launch',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      liftWeights: {},
      completedSets: [],
      ...overrides,
    };
  }

  it('keeps launch, banked, and in-progress widget snapshots free of dates, weekdays, wall-clock times, and elapsed counts', () => {
    const rampAndWork: CompletedSetRecord[] = [
      { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      { liftId: 'squat', role: 'warmup', ordinal: 2, reps: 5 },
      { liftId: 'squat', role: 'warmup', ordinal: 3, reps: 3 },
      { liftId: 'squat', role: 'warmup', ordinal: 4, reps: 2 },
      ...[1, 2, 3, 4, 5].map((ordinal) => ({
        liftId: 'squat' as const,
        role: 'work' as const,
        ordinal,
        reps: 5,
      })),
    ];
    const snapshots: Array<[string, WidgetSnapshot]> = [
      ['default', buildDefaultWidgetSnapshot()],
      ['launch', buildWidgetSnapshot(widgetSource({ phase: 'launch' }))],
      ['banked', buildWidgetSnapshot(widgetSource({ phase: 'banked' }))],
      ['active', buildWidgetSnapshot(widgetSource({ phase: 'active' }))],
      [
        'rest',
        buildWidgetSnapshot(
          widgetSource({
            phase: 'rest',
            completedSets: [
              { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
            ],
          })
        ),
      ],
      [
        'breather',
        buildWidgetSnapshot(
          widgetSource({
            phase: 'breather',
            liftWeights: { 'bench-press': 70 },
            completedSets: rampAndWork,
          })
        ),
      ],
      [
        'stationShift',
        buildWidgetSnapshot(
          widgetSource({
            phase: 'stationShift',
            liftWeights: { 'bench-press': 70 },
            completedSets: rampAndWork,
          })
        ),
      ],
    ];

    for (const [phase, snapshot] of snapshots) {
      const payload = [
        snapshot.brand,
        snapshot.nextLabel,
        snapshot.startLabel,
        snapshot.deepLink,
      ].join('\n');
      expect({
        phase,
        violations: findDateSuppressionViolations(payload),
      }).toEqual({ phase, violations: [] });
      expect(snapshot.nextLabel.trim().length).toBeGreaterThan(0);
      expect(snapshot.brand).toBe(WIDGET_BRAND);
      expect(snapshot.startLabel).toBe(WIDGET_START_LABEL);
      expect(snapshot.deepLink).toBe(WIDGET_START_URL);
    }

    const copyStrings = [
      WIDGET_APP_LABEL,
      WIDGET_DESCRIPTION,
      WIDGET_BRAND,
      WIDGET_START_LABEL,
      DEFAULT_WIDGET_NEXT_LABEL,
      WIDGET_START_URL,
      formatWidgetNextActionEmptyBar('Squat', 5, 20),
      formatWidgetNextActionWeighted('Squat', 5, 70),
    ];
    for (const text of copyStrings) {
      expect({ text, violations: findDateSuppressionViolations(text) }).toEqual(
        { text, violations: [] }
      );
    }
  });

  it('keeps native Android widget templates and string resources free of date/time copy', () => {
    const fs = require('fs');
    const path = require('path');
    const templateRoot = path.join(process.cwd(), 'plugins', 'tiny-lifts-widget');
    for (const relative of WIDGET_TEMPLATE_FILES) {
      const contents = fs.readFileSync(
        path.join(templateRoot, ...relative.split('/')),
        'utf8'
      );
      expect({
        file: relative,
        violations: findDateSuppressionViolations(contents),
      }).toEqual({ file: relative, violations: [] });
    }
  });
});
