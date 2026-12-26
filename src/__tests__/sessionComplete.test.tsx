import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import * as ExpoAudio from 'expo-audio';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ACTIVE_SET_COPY } from '../copy/activeSetCopy';
import { LAUNCH_POLICY } from '../copy/launchCopy';
import {
  formatActiveSetPill,
  formatLocalizedNumber,
  formatProgramWorkoutPill,
  formatSessionCompletePill,
  formatVolumeDeltaKg,
  formatWeightKgLabel,
} from '../copy/format';
import {
  CARRYOVER_COPY,
  EFFORT_COPY,
  HERO_SUMMARY_COPY,
} from '../copy/ledgerCopy';
import { formatWeightKg } from '../copy/weight';
import {
  SESSION_COMPLETE_COPY,
  SESSION_COMPLETE_POLICY,
} from '../copy/sessionCompleteCopy';
import { resetVaultLockFeedbackForTests } from '../feedback/vaultLockFeedback';
import { DOPAMINE_SNACKS } from '../ledger/dopamineSnacks';
import {
  buildHeroLiftRows,
  buildNextUp,
  computeBankedKg,
  DEFAULT_EFFORT_LEVEL,
  formatCarryoverSummary,
} from '../ledger/ledgerMath';
import type { BankedSessionLog } from '../ledger/ledgerMath';
import {
  BATTERY_META,
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  LIFT_NAMES,
  PROGRAMS,
} from '../program/programEngine';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
  LIFETIME_LEDGER_STORAGE_KEY,
  loadLifetimeLedger,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
} from '../storage/progressionStorage';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  hydrateLedgerFromStorage,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  radii,
  spacing,
  touchTargets,
} from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const impactAsyncMock = Haptics.impactAsync as jest.Mock;
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;
const setAudioModeAsyncMock = ExpoAudio.setAudioModeAsync as jest.Mock;

// Explicit loaded Squat fixture for the legacy ramp/warm-up scenarios in this
// suite (StrongLifts day-one defaults are bar-relative).
const FIXTURE_LIFT_WEIGHTS = { squat: 70 };
const nextUpAfterWorkoutA = buildNextUp(
  'stronglifts-5x5',
  'A',
  undefined,
  undefined,
  20,
  { liftWeights: FIXTURE_LIFT_WEIGHTS }
).label;
const LIGHT_BANNER_BORDER = '#A7F3D0';
const AFFIRMATION_TEXT_COLOR = {
  light: '#065F46',
  dark: '#A7F3D0',
} as const;
const SELECTED_CHIP_TEXT_COLOR = {
  light: lightPalette.selectionInk,
  dark: darkPalette.selectionInk,
} as const;
const LIGHT_CARD_DIVIDER = '#E2E8F0';
const BRIDGE_BACKGROUND_BY_MODE = {
  light: '#F8FAFC',
  dark: '#1B232C',
} as const;
const TOP_LIFT_PILL_BACKGROUND = {
  light: '#059669',
  dark: '#047857',
} as const;
const ROW_PR_PILL_COLORS = {
  light: { background: '#ECFDF5', border: '#A7F3D0', text: '#047857' },
  dark: { background: '#0D2820', border: '#065F46', text: '#34D399' },
} as const;
const TOP_LIFT_WEIGHT_TINT_COLORS = {
  light: '#047857',
  dark: '#34D399',
} as const;
const WHITE_TEXT_COLOR = '#FFFFFF';
const carriedForwardOrLastTimePattern = new RegExp(
  `${SESSION_COMPLETE_COPY.legacy.carriedForward}|${CARRYOVER_COPY.prefix}`
);
const removedHomepageCopyPattern = new RegExp(
  LAUNCH_POLICY.removedHomepageCopy.join('|'),
  'i'
);
const bannedShamePattern = new RegExp(
  SESSION_COMPLETE_POLICY.bannedShameTerms.join('|'),
  'i'
);
const halfBatteryWorkoutBSets: CompletedSetRecord[] = [
  { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5, targetWeightKg: 30 },
  { liftId: 'squat', role: 'warmup', ordinal: 2, reps: 5, targetWeightKg: 40 },
  { liftId: 'squat', role: 'warmup', ordinal: 3, reps: 3, targetWeightKg: 50 },
  { liftId: 'squat', role: 'warmup', ordinal: 4, reps: 2, targetWeightKg: 60 },
  { liftId: 'squat', role: 'work', ordinal: 1, reps: 5, targetWeightKg: 70 },
  { liftId: 'squat', role: 'work', ordinal: 2, reps: 5, targetWeightKg: 70 },
  { liftId: 'squat', role: 'work', ordinal: 3, reps: 5, targetWeightKg: 70 },
  {
    liftId: 'overhead-press',
    role: 'work',
    ordinal: 1,
    reps: 5,
    targetWeightKg: 20,
  },
  {
    liftId: 'overhead-press',
    role: 'work',
    ordinal: 2,
    reps: 5,
    targetWeightKg: 20,
  },
  {
    liftId: 'overhead-press',
    role: 'work',
    ordinal: 3,
    reps: 5,
    targetWeightKg: 20,
  },
];

const fullBatteryWorkoutASets: CompletedSetRecord[] = [
  { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5, targetWeightKg: 30 },
  { liftId: 'squat', role: 'warmup', ordinal: 2, reps: 5, targetWeightKg: 40 },
  { liftId: 'squat', role: 'warmup', ordinal: 3, reps: 3, targetWeightKg: 50 },
  { liftId: 'squat', role: 'warmup', ordinal: 4, reps: 2, targetWeightKg: 60 },
  ...[1, 2, 3, 4, 5].map((ordinal) => ({
    liftId: 'squat' as const,
    role: 'work' as const,
    ordinal,
    reps: 5,
    targetWeightKg: 70,
  })),
  ...[1, 2, 3, 4, 5].map((ordinal) => ({
    liftId: 'bench-press' as const,
    role: 'work' as const,
    ordinal,
    reps: 5,
    targetWeightKg: 20,
  })),
  ...[1, 2, 3, 4, 5].map((ordinal) => ({
    liftId: 'barbell-row' as const,
    role: 'work' as const,
    ordinal,
    reps: 5,
    targetWeightKg: 20,
  })),
];

function expectedLiftRow(
  completedSets: readonly CompletedSetRecord[],
  targetWeightKg: number,
  liftId: CompletedSetRecord['liftId']
) {
  const row = buildHeroLiftRows(completedSets, targetWeightKg).find(
    (candidate) => candidate.liftId === liftId
  );
  if (!row) {
    throw new Error(`Missing expected hero lift row for ${liftId}`);
  }
  return row;
}

function nodeText(node: { props?: Record<string, any> }): string {
  const children = node.props?.children;
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children
      .map((child) => {
        if (typeof child === 'string' || typeof child === 'number') {
          return String(child);
        }
        if (child && typeof child === 'object' && 'props' in child) {
          return nodeText(child as { props?: Record<string, any> });
        }
        return '';
      })
      .join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    return nodeText(children as { props?: Record<string, any> });
  }
  return '';
}

function collectTestIds(node: any, ids: string[] = []): string[] {
  if (!node || typeof node !== 'object') {
    return ids;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectTestIds(child, ids));
    return ids;
  }
  if (node.props?.testID) {
    ids.push(String(node.props.testID));
  }
  if (Array.isArray(node.children)) {
    node.children.forEach((child: any) => collectTestIds(child, ids));
  }
  return ids;
}

async function renderScreen(
  theme: 'light' | 'dark' = 'light',
  width: number = initialMetrics.frame.width
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        ...initialMetrics,
        frame: { ...initialMetrics.frame, width },
      }}
    >
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function resetStore(overrides: Record<string, unknown> = {}) {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: FIXTURE_LIFT_WEIGHTS,
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    ...overrides,
  });
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function childTestIds(node: {
  children: Array<{ props: Record<string, any> } | string>;
}): string[] {
  return node.children.map((child) =>
    typeof child === 'string' ? '' : String(child.props.testID ?? '')
  );
}

function firstNumber(value: unknown): number {
  return Array.isArray(value) ? Number(value[0]) : Number(value);
}

function mockWindowWidth(width: number) {
  jest.spyOn(Dimensions, 'get').mockReturnValue({
    width,
    height: 844,
    scale: 1,
    fontScale: 1,
  } as any);
}

function makePreviousSession(
  id: string,
  completedSets: CompletedSetRecord[],
  workoutId: 'A' | 'B' = 'B'
): BankedSessionLog {
  return {
    id,
    programId: 'stronglifts-5x5',
    workoutId,
    battery: 'full',
    completedSets,
    addedKg: 0,
    effort: null,
    note: '',
    nextUpWorkoutId: workoutId === 'A' ? 'B' : 'A',
    nextUpLabel: buildNextUp('stronglifts-5x5', workoutId).label,
    bankedAt: '2026-01-01T10:00:00.000Z',
  };
}

function expectRowPrPill(
  screen: Awaited<ReturnType<typeof renderScreen>>,
  liftId: string,
  theme: 'light' | 'dark'
) {
  const pill = screen.getByTestId(`hero-lift-pr-pill-${liftId}`);
  expect(flattenedStyle(pill)).toMatchObject({
    backgroundColor: ROW_PR_PILL_COLORS[theme].background,
    borderColor: ROW_PR_PILL_COLORS[theme].border,
    borderWidth: 1,
    height: 15,
    paddingHorizontal: 4.5,
    borderRadius: 9999,
    marginLeft: 5,
    alignItems: 'center',
    justifyContent: 'center',
  });
  const text = screen.getByTestId(`hero-lift-pr-text-${liftId}`);
  expect(text).toHaveTextContent(SESSION_COMPLETE_COPY.rowPrLabel);
  expect(flattenedStyle(text)).toMatchObject({
    color: ROW_PR_PILL_COLORS[theme].text,
    fontFamily: fontFamilies.bold,
    fontSize: 9,
    lineHeight: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  });
}

function expectTintedWeight(
  screen: Awaited<ReturnType<typeof renderScreen>>,
  liftId: string,
  weightKg: number,
  theme: 'light' | 'dark'
) {
  const weight = screen.getByTestId(`hero-lift-weight-${liftId}`);
  expect(nodeText(weight)).toBe(
    `${formatWeightKg(weightKg)} ${HERO_SUMMARY_COPY.weightUnit}`
  );
  expect(flattenedStyle(weight)).toMatchObject({
    color: TOP_LIFT_WEIGHT_TINT_COLORS[theme],
    fontFamily: fontFamilies.semibold,
    fontWeight: '600',
  });
}

function latestAudioPlayer() {
  const results = createAudioPlayerMock.mock.results;
  return results[results.length - 1]?.value as {
    play: jest.Mock;
    seekTo: jest.Mock;
  };
}

async function bankAfterWarmup(screen: Awaited<ReturnType<typeof renderScreen>>) {
  await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
  await fireEvent.press(screen.getByTestId('done-reps-button'));
  await act(async () => {
    useSessionStore.getState().finishRest();
  });
  await fireEvent.press(screen.getByTestId('bank-today-button'));
}

async function completeRemainingWarmups(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  const state = useSessionStore.getState();
  const plan = generateSessionPlan(
    state.programId,
    state.workoutId,
    state.battery
  );
  const warmupTotal = expandPlanSets(plan, state.liftWeights).filter(
    (set) => set.role === 'warmup'
  ).length;
  const warmupDone = state.completedSets.filter(
    (set) => set.role === 'warmup'
  ).length;
  const remaining = Math.max(0, warmupTotal - warmupDone);
  for (let index = 0; index < remaining; index += 1) {
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    const phase = useSessionStore.getState().phase;
    if (phase === 'rest') {
      await act(async () => {
        useSessionStore.getState().finishRest();
      });
    } else if (phase === 'breather') {
      await act(async () => {
        useSessionStore.getState().skipBreather();
      });
    }
  }
}

describe('Session Complete & Banked payoff', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    resetStore();
    jest.clearAllMocks();
    resetVaultLockFeedbackForTests();
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps the Workout banked. headline and labels the primary CTA Done', () => {
    expect(SESSION_COMPLETE_COPY.title).toBe('Workout banked.');
    expect(SESSION_COMPLETE_COPY.cta).toBe('Done');
    expect(SESSION_COMPLETE_COPY.cta).not.toBe(
      SESSION_COMPLETE_COPY.legacy.bankWorkoutCta
    );
  });

  it('renders the banked header, affirmation banner, separate Today\'s workout and Lifetime vault cards, compact bridge, optional logging, and pinned CTA after banking early', async () => {
    const screen = await renderScreen('light');

    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    const title = screen.getByTestId('session-complete-title');
    expect(title).toHaveTextContent(SESSION_COMPLETE_COPY.title);
    expect(title.props.numberOfLines).toBe(1);
    // No subtitle under the title.
    expect(screen.queryByText(SESSION_COMPLETE_COPY.subtitle)).toBeNull();
    expect(screen.queryByTestId('session-complete-subtitle')).toBeNull();
    expect(
      screen.getByText(
        formatSessionCompletePill(BATTERY_META.full.label, 'A')
      )
    ).toBeTruthy();

    // Old stacked boxes/seal/stamp and removed card/banner testIDs are gone.
    for (const removedId of [
      'vault-lock-card',
      'vault-latch',
      'vault-stamp',
      'lifetime-ledger-card',
      'dopamine-snack-card',
      'banked-hero-card',
      'vault-locked-badge',
      'hero-stats-row',
      'hero-stats-divider',
      'affirmation-strip',
    ]) {
      expect(screen.queryByTestId(removedId)).toBeNull();
    }
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.dopamineSnack)
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.depositedIntoLedger)
    ).toBeNull();
    expect(
      screen.queryByText(
        new RegExp(SESSION_COMPLETE_COPY.legacy.vaultLockEngaged)
      )
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.vaultLockedBadge)
    ).toBeNull();

    // Title is followed directly by the affirmation banner.
    const orderedTestIds = collectTestIds(screen.toJSON());
    const titleIndex = orderedTestIds.indexOf('session-complete-title');
    expect(titleIndex).toBeGreaterThanOrEqual(0);
    expect(orderedTestIds.indexOf('affirmation-banner')).toBe(titleIndex + 1);

    const banner = screen.getByTestId('affirmation-banner');
    expect(flattenedStyle(banner)).toMatchObject({
      backgroundColor: lightPalette.selectedTint,
      borderColor: LIGHT_BANNER_BORDER,
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
      flexDirection: 'row',
    });
    expect(screen.getByTestId('affirmation-checkmark')).toHaveTextContent(
      SESSION_COMPLETE_COPY.checkmark
    );
    expect(
      flattenedStyle(screen.getByTestId('affirmation-checkmark')).color
    ).toBe(AFFIRMATION_TEXT_COLOR.light);
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      DOPAMINE_SNACKS[0]
    );
    expect(
      flattenedStyle(screen.getByTestId('affirmation-text')).color
    ).toBe(AFFIRMATION_TEXT_COLOR.light);

    // Card 1: Today's workout with medallion, lift rows, divider, and volume.
    const todayCard = screen.getByTestId('today-workout-card');
    expect(flattenedStyle(todayCard)).toMatchObject({
      backgroundColor: lightPalette.card,
      borderColor: lightPalette.border,
      borderWidth: 1,
      borderRadius: radii.card,
      padding: spacing.cardPadding,
      gap: 8,
    });
    const todayTitle = screen.getByTestId('today-workout-title');
    expect(todayTitle).toHaveTextContent(SESSION_COMPLETE_COPY.todayWorkoutTitle);
    expect(flattenedStyle(todayTitle).color).toBe(lightPalette.inkPrimary);
    expect(childTestIds(todayCard)).toEqual([
      'today-workout-title',
      'today-workout-upper',
      'today-workout-divider',
      'hero-volume-column',
    ]);
    expect(orderedTestIds.indexOf('today-workout-card')).toBeGreaterThan(
      orderedTestIds.indexOf('affirmation-banner')
    );
    expect(orderedTestIds.indexOf('lifetime-vault-card')).toBeGreaterThan(
      orderedTestIds.indexOf('today-workout-card')
    );

    const upper = screen.getByTestId('today-workout-upper');
    expect(flattenedStyle(upper)).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    });
    expect(childTestIds(upper)).toEqual([
      'top-lift-stack',
      'hero-session-summary',
    ]);

    const medallion = screen.getByTestId('top-lift-medallion');
    expect(Number(medallion.props.width)).toBe(76);
    expect(Number(medallion.props.height)).toBe(76);
    expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
    expect(screen.queryByTestId('top-lift-medallion-ring')).toBeNull();
    const bankedSets =
      useSessionStore.getState().lastSession?.completedSets ?? [];
    const squatRow = expectedLiftRow(bankedSets, 30, 'squat');
    const medallionWeight = screen.getByTestId('top-lift-medallion-weight');
    expect(nodeText(medallionWeight)).toBe(formatWeightKg(30));
    expect(Number(medallionWeight.props.font.fontSize)).toBe(18);
    expect(firstNumber(medallionWeight.props.y)).toBe(44);
    const medallionUnit = screen.getByTestId('top-lift-medallion-unit');
    expect(nodeText(medallionUnit)).toBe(
      HERO_SUMMARY_COPY.weightUnit.toUpperCase()
    );
    expect(Number(medallionUnit.props.font.fontSize)).toBe(7.5);
    expect(firstNumber(medallionUnit.props.y)).toBe(54.5);
    const topLiftPill = screen.getByTestId('top-lift-pill');
    expect(flattenedStyle(topLiftPill)).toMatchObject({
      backgroundColor: TOP_LIFT_PILL_BACKGROUND.light,
      height: 18,
      minWidth: 42,
      borderRadius: 9999,
      paddingHorizontal: 8,
    });
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.warmupLabel
    );
    expect(
      flattenedStyle(screen.getByTestId('top-lift-pill-text'))
    ).toMatchObject({
      color: WHITE_TEXT_COLOR,
      fontFamily: fontFamilies.bold,
      fontSize: 10,
      lineHeight: 12,
      letterSpacing: 0.5,
      textAlign: 'center',
      textTransform: 'uppercase',
    });

    const summaryList = screen.getByTestId('hero-session-summary');
    expect(within(summaryList).queryByTestId('top-lift-stack')).toBeNull();
    expect(
      within(summaryList).queryByText(SESSION_COMPLETE_COPY.topLiftLabel)
    ).toBeNull();
    const lightRow = screen.getByTestId('hero-lift-row-squat');
    const lightName = screen.getByTestId('hero-lift-name-squat');
    const lightSummary = screen.getByTestId('hero-lift-summary-squat');
    expect(lightRow).toBeTruthy();
    expect(lightName).toHaveTextContent(squatRow.liftName);
    expect(lightSummary).toHaveTextContent(squatRow.summary);
    expect(flattenedStyle(lightRow).flexDirection).toBe('row');
    expect(flattenedStyle(lightRow).justifyContent).toBe('space-between');
    expect(flattenedStyle(lightRow).flexWrap).toBe('nowrap');
    expect(lightName.props.numberOfLines).toBe(1);
    expect(lightSummary.props.numberOfLines).toBe(1);
    expect(flattenedStyle(lightName).color).toBe(lightPalette.inkPrimary);
    expect(flattenedStyle(lightName).fontFamily).toBe(fontFamilies.semibold);
    expect(flattenedStyle(lightSummary).color).toBe(lightPalette.inkPrimary);
    expect(flattenedStyle(lightSummary).fontFamily).toBe(fontFamilies.semibold);
    expect(flattenedStyle(lightSummary).textAlign).toBe('right');
    expect(flattenedStyle(lightSummary).fontVariant).toEqual(['tabular-nums']);
    expect(lightSummary).not.toHaveTextContent('•');
    expect(lightSummary).not.toHaveTextContent(
      SESSION_COMPLETE_COPY.topLiftLabel
    );
    expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
    expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
    expect(
      within(screen.getByTestId('hero-lift-identity-squat')).getByTestId(
        'hero-lift-name-squat'
      )
    ).toBeTruthy();

    // Divider and centered session volume in Card 1.
    const divider = screen.getByTestId('today-workout-divider');
    expect(flattenedStyle(divider)).toMatchObject({
      height: 1,
      alignSelf: 'stretch',
      backgroundColor: LIGHT_CARD_DIVIDER,
    });
    const volumeColumn = screen.getByTestId('hero-volume-column');
    expect(flattenedStyle(volumeColumn)).toMatchObject({
      alignItems: 'center',
      gap: 1,
    });
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(150)
    );
    const volumeLabel = screen.getByTestId('today-volume-label');
    expect(volumeLabel).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(flattenedStyle(volumeLabel)).toMatchObject({
      color: lightPalette.inkSecondary,
      fontFamily: fontFamilies.regular,
      fontSize: 13,
      lineHeight: 18,
      textAlign: 'center',
    });
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();

    // Card 2: separate Lifetime vault card with a two-column stat split.
    const lifetimeCard = screen.getByTestId('lifetime-vault-card');
    expect(flattenedStyle(lifetimeCard)).toMatchObject({
      backgroundColor: lightPalette.card,
      borderColor: lightPalette.border,
      borderWidth: 1,
      borderRadius: radii.card,
      padding: spacing.cardPadding,
    });
    expect(within(todayCard).queryByTestId('lifetime-vault-card')).toBeNull();
    expect(within(lifetimeCard).queryByTestId('today-workout-card')).toBeNull();
    expect(within(todayCard).queryByTestId('hero-lifetime-column')).toBeNull();
    expect(within(todayCard).queryByTestId('hero-lifetime-total')).toBeNull();
    expect(within(lifetimeCard).queryByTestId('hero-volume-column')).toBeNull();
    expect(screen.getByTestId('lifetime-vault-icon')).toBeTruthy();
    const lifetimeTitle = screen.getByTestId('lifetime-vault-title');
    expect(lifetimeTitle).toHaveTextContent(
      SESSION_COMPLETE_COPY.lifetimeVaultTitle
    );
    expect(flattenedStyle(lifetimeTitle).color).toBe(lightPalette.inkPrimary);
    const lifetimeColumn = screen.getByTestId('hero-lifetime-column');
    expect(flattenedStyle(lifetimeColumn).flex).toBe(1);
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(150)
    );
    const totalVolumeLabel = screen.getByTestId('lifetime-total-label');
    expect(totalVolumeLabel).toHaveTextContent(
      SESSION_COMPLETE_COPY.totalVolumeLabel
    );
    expect(flattenedStyle(totalVolumeLabel).color).toBe(
      lightPalette.inkSecondary
    );
    const lifetimeDivider = screen.getByTestId('lifetime-vault-divider');
    expect(flattenedStyle(lifetimeDivider)).toMatchObject({
      width: 1,
      alignSelf: 'stretch',
      backgroundColor: LIGHT_CARD_DIVIDER,
    });
    expect(
      flattenedStyle(screen.getByTestId('lifetime-sessions-column')).flex
    ).toBe(1);
    expect(screen.getByTestId('lifetime-sessions-count')).toHaveTextContent(
      formatLocalizedNumber(1)
    );
    const sessionsLabel = screen.getByTestId('lifetime-sessions-label');
    expect(sessionsLabel).toHaveTextContent(
      SESSION_COMPLETE_COPY.sessionSingular
    );
    expect(flattenedStyle(sessionsLabel).color).toBe(
      lightPalette.inkSecondary
    );
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.addedToLifetimeBank)
    ).toBeNull();
    expect(screen.queryByTestId('hero-session-meta')).toBeNull();
    expect(screen.queryByTestId('hero-lifetime-meta')).toBeNull();

    // Compact single-line Forward Momentum Bridge with monochrome bookmark.
    const bridge = screen.getByTestId('forward-momentum-bridge');
    expect(flattenedStyle(bridge)).toMatchObject({
      backgroundColor: BRIDGE_BACKGROUND_BY_MODE.light,
      borderColor: lightPalette.border,
      borderWidth: 1,
      borderRadius: radii.pill,
      paddingVertical: 10,
      paddingHorizontal: spacing.cardPaddingCompact,
    });
    expect(screen.getByTestId('bookmark-icon')).toBeTruthy();
    const nextUpLabel = screen.getByTestId('next-up-label');
    expect(nextUpLabel).toHaveTextContent(nextUpAfterWorkoutA);
    expect(nextUpLabel.props.numberOfLines).toBe(1);
    expect(nextUpLabel.props.adjustsFontSizeToFit).toBe(true);
    expect(nextUpLabel.props.minimumFontScale).toBe(0.85);
    expect(flattenedStyle(nextUpLabel).fontFamily).toBe(fontFamilies.semibold);
    expect(flattenedStyle(nextUpLabel).fontSize).toBe(13);
    expect(screen.getByTestId('forward-momentum-subtext')).toHaveTextContent(
      SESSION_COMPLETE_COPY.forwardMomentumSubtext
    );
    expect(
      screen.queryByText(
        new RegExp(SESSION_COMPLETE_COPY.legacy.spotSaved)
      )
    ).toBeNull();
    expect(screen.queryByTestId('carried-forward-summary')).toBeNull();
    expect(
      screen.queryByText(carriedForwardOrLastTimePattern)
    ).toBeNull();

    // No effort chip is pre-selected; unselected chips use neutral styling.
    expect(useSessionStore.getState().sessionEffort).toBeNull();
    for (const effort of ['easy', 'solid', 'grind'] as const) {
      const chip = screen.getByTestId(`effort-chip-${effort}`);
      expect(chip.props.accessibilityState).toMatchObject({ selected: false });
      expect(flattenedStyle(chip)).toMatchObject({
        backgroundColor: lightPalette.card,
        borderColor: lightPalette.border,
        borderWidth: 1,
        borderRadius: radii.pill,
        minHeight: touchTargets.min,
      });
      expect(
        within(chip).queryByText(SESSION_COMPLETE_COPY.checkmark)
      ).toBeNull();
    }
    const noteInput = screen.getByTestId('session-note-input');
    expect(noteInput.props.placeholder).toBe(
      SESSION_COMPLETE_COPY.noteInputPlaceholder
    );
    expect(flattenedStyle(noteInput)).toMatchObject({
      height: 44,
      borderWidth: 1,
      borderRadius: radii.pill,
      paddingHorizontal: spacing.cardPaddingCompact,
      paddingVertical: spacing.cardPaddingCompact,
      backgroundColor: lightPalette.card,
      borderColor: lightPalette.border,
      color: lightPalette.inkPrimary,
    });

    // Governor / Safe Bonus is deferred to v2: no card, toggle, or slot.
    expect(screen.queryByTestId('governor-card')).toBeNull();
    expect(screen.queryByTestId('governor-toggle')).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.governorTitle)
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.governorExplanation)
    ).toBeNull();

    // Pinned safe-area footer CTA with concise label.
    const returnHomeButton = screen.getByTestId('return-home-button');
    expect(returnHomeButton).toBeTruthy();
    const ctaLabel = within(returnHomeButton).getByText(
      SESSION_COMPLETE_COPY.cta
    );
    expect(ctaLabel).toBeTruthy();
    expect(flattenedStyle(returnHomeButton)).toMatchObject({
      backgroundColor: lightPalette.accentPrimary,
      height: touchTargets.primaryButton,
      borderRadius: radii.button,
    });
    expect(flattenedStyle(ctaLabel)).toMatchObject({
      color: WHITE_TEXT_COLOR,
      fontFamily: fontFamilies.extrabold,
      fontSize: 16,
    });
    const footer = screen.getByTestId('session-complete-footer');
    expect(flattenedStyle(footer)).toMatchObject({
      backgroundColor: lightPalette.canvas,
      borderTopColor: lightPalette.border,
      borderTopWidth: 1,
    });
    expect(within(footer).getByTestId('return-home-button')).toBeTruthy();
    expect(
      within(screen.getByTestId('banked-screen-scroll')).queryByTestId(
        'return-home-button'
      )
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.bankWorkoutCta)
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.uppercaseCta)
    ).toBeNull();

    // Additive-only copy: no shame/streak/calendar language.
    expect(
      screen.queryByText(bannedShamePattern)
    ).toBeNull();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(150);
    expect(state.lastSession).toMatchObject({
      addedKg: 150,
      effort: null,
      note: '',
      nextUpWorkoutId: 'B',
      nextUpLabel: nextUpAfterWorkoutA,
      completedSets: [
        { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      ],
    });
  });

  it('fires the dual heavy Vault Lock haptic and warm audio cue on mount', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(impactAsyncMock).toHaveBeenCalledTimes(2);
    expect(impactAsyncMock).toHaveBeenNthCalledWith(1, 'heavy');
    expect(impactAsyncMock).toHaveBeenNthCalledWith(2, 'heavy');

    expect(setAudioModeAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
      })
    );
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(latestAudioPlayer().play).toHaveBeenCalledTimes(1);
    });
  });

  it('suppresses Vault Lock haptics and audio when muted', async () => {
    resetStore({ feedbackMuted: true });
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(impactAsyncMock).not.toHaveBeenCalled();
    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
  });

  it('omits inline audio/mute toggles from the Launch header while keeping Settings', async () => {
    const screen = await renderScreen('light');
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.getByTestId('settings-entry-button')).toBeTruthy();
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
    await screen.unmount();
  });

  it.each(['light', 'dark'] as const)(
    'omits inline audio/mute toggles from the Screen 5 header in %s theme',
    async (theme) => {
      const screen = await renderScreen(theme);
      await bankAfterWarmup(screen);

      expect(screen.getByTestId('banked-screen')).toBeTruthy();
      expect(
        screen.getByText(
          formatSessionCompletePill(BATTERY_META.full.label, 'A')
        )
      ).toBeTruthy();
      expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
      expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    }
  );

  it('commits an active session with completed sets once when Screen 5 opens', async () => {
    resetStore({ battery: 'low' });
    await act(async () => {
      useSessionStore.getState().startEmptyBar();
      useSessionStore.getState().completeCurrentSet();
    });
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toHaveLength(1);

    await act(async () => {
      useSessionStore.getState().ensureSessionCommitted();
      useSessionStore.getState().ensureSessionCommitted();
    });

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(150);
    expect(state.workoutId).toBe('B');
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession?.workoutId).toBe('A');
    expect(state.lastSession?.affirmationIndex).toBe(0);

    await flushLedgerPersistence();
    const stored = await loadLifetimeLedger();
    expect(stored?.sessionsBanked).toBe(1);
    expect(stored?.sessionHistory).toHaveLength(1);
    expect(stored?.lastSession?.workoutId).toBe('A');
    expect(stored?.lastSession?.affirmationIndex).toBe(0);
  });

  it('selects a no-repeat quote when ensureSessionCommitted commits an active session', async () => {
    const previous = {
      ...makePreviousSession('session-prev-quote', [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 70,
        },
      ]),
      affirmationIndex: 0,
    };
    resetStore({
      phase: 'active',
      battery: 'low',
      workoutId: 'A',
      targetWeightKg: 70,
      completedSets: [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 70,
        },
      ],
      sessionsBanked: 1,
      lifetimeBankKg: 350,
      lastSession: previous,
      sessionHistory: [previous],
    });

    await act(async () => {
      useSessionStore.getState().ensureSessionCommitted();
    });
    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.lastSession?.affirmationIndex).toBe(1);

    await flushLedgerPersistence();
    const stored = await loadLifetimeLedger();
    expect(stored?.lastSession?.affirmationIndex).toBe(1);
  });

  it('re-persists an already-banked session as soon as Screen 5 opens', async () => {
    const completedSets: CompletedSetRecord[] = [
      { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
    ];
    const bankedSession = {
      id: 'session-1',
      programId: 'stronglifts-5x5' as const,
      workoutId: 'A' as const,
      battery: 'full' as const,
      completedSets,
      addedKg: 100,
      effort: null,
      note: '',
      nextUpWorkoutId: 'B' as const,
      nextUpLabel: nextUpAfterWorkoutA,
      bankedAt: '2026-01-01T10:00:00.000Z',
    };
    resetStore({
      phase: 'banked',
      workoutId: 'B',
      liftWeights: {},
      sessionsBanked: 1,
      lifetimeBankKg: 100,
      completedSets,
      lastSession: bankedSession,
      sessionHistory: [bankedSession],
    });
    expect(await loadLifetimeLedger()).toBeNull();

    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();

    await flushLedgerPersistence();
    await flushProgressionPersistence();

    const stored = await loadLifetimeLedger();
    expect(stored?.sessionsBanked).toBe(1);
    expect(stored?.lifetimeBankKg).toBe(100);
    expect(stored?.sessionHistory).toHaveLength(1);
    expect(stored?.lastSession).toMatchObject({
      id: 'session-1',
      workoutId: 'A',
      addedKg: 100,
    });
    expect(await loadProgressionState()).toEqual({
      version: 1,
      liftWeights: {},
      stallCounts: {},
      pendingDeloads: [],
    });
    const state = useSessionStore.getState();
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.lastSession?.id).toBe('session-1');
  });

  it('commits the banked session automatically on Screen 5 open and never duplicates it', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();

    const firstSessionId = useSessionStore.getState().lastSession?.id;
    expect(firstSessionId).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().lifetimeBankKg).toBe(150);
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(150)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(150)
    );

    // Re-mounting Screen 5 re-runs the open commit but must stay idempotent.
    await screen.unmount();
    const remounted = await renderScreen('light');
    expect(remounted.getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().lifetimeBankKg).toBe(150);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);
    expect(useSessionStore.getState().workoutId).toBe('B');
    expect(useSessionStore.getState().lastSession?.id).toBe(firstSessionId);
    expect(remounted.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(150)
    );
    expect(remounted.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(150)
    );
    await remounted.unmount();

    // Force-close right after Screen 5 opens: flush disk writes, wipe memory,
    // and hydrate as a cold app start without ever pressing Done.
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    resetStore();
    await hydrateLedgerFromStorage();

    const restored = useSessionStore.getState();
    expect(restored.sessionsBanked).toBe(1);
    expect(restored.lifetimeBankKg).toBe(150);
    expect(restored.workoutId).toBe('B');
    expect(restored.sessionHistory).toHaveLength(1);
    expect(restored.lastSession).toMatchObject({
      id: firstSessionId,
      workoutId: 'A',
      nextUpWorkoutId: 'B',
      addedKg: 150,
      affirmationIndex: 0,
    });
    expect(restored.lastSession?.completedSets).toHaveLength(1);
  });

  it('persists the committed affirmation quote and avoids repeating it on the next banked session', async () => {
    const first = await renderScreen('light');
    await bankAfterWarmup(first);
    expect(first.getByTestId('affirmation-text')).toHaveTextContent(
      DOPAMINE_SNACKS[0]
    );
    expect(useSessionStore.getState().lastSession?.affirmationIndex).toBe(0);
    await flushLedgerPersistence();
    expect((await loadLifetimeLedger())?.lastSession?.affirmationIndex).toBe(0);
    await first.unmount();

    // Re-mounting with a different RNG keeps the committed quote (no swap).
    (Math.random as jest.Mock).mockReturnValue(0.9999);
    const remounted = await renderScreen('light');
    expect(remounted.getByTestId('banked-screen')).toBeTruthy();
    expect(
      remounted.getByTestId('affirmation-text')
    ).toHaveTextContent(DOPAMINE_SNACKS[0]);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    await fireEvent.press(remounted.getByTestId('return-home-button'));

    // Next session would randomly pick index 0 again, but avoids the previous quote.
    (Math.random as jest.Mock).mockReturnValue(0);
    await bankAfterWarmup(remounted);
    expect(
      remounted.getByTestId('affirmation-text')
    ).toHaveTextContent(DOPAMINE_SNACKS[1]);
    expect(useSessionStore.getState().lastSession?.affirmationIndex).toBe(1);
    expect(
      useSessionStore
        .getState()
        .sessionHistory.map((session) => session.affirmationIndex)
    ).toEqual([0, 1]);
  });

  it('hydrates legacy banked sessions missing affirmationIndex and keeps a stable quote on remount', async () => {
    const legacySets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 70,
      },
    ];
    const legacySession = makePreviousSession(
      'session-legacy-quote',
      legacySets
    );
    expect(legacySession).not.toHaveProperty('affirmationIndex');
    resetStore({
      phase: 'banked',
      battery: 'low',
      workoutId: 'A',
      targetWeightKg: 70,
      completedSets: legacySets,
      sessionsBanked: 1,
      lifetimeBankKg: 350,
      lastSession: legacySession,
      sessionHistory: [legacySession],
    });

    const screen = await renderScreen('light');
    const shown = nodeText(screen.getByTestId('affirmation-text'));
    const shownIndex = DOPAMINE_SNACKS.findIndex((quote) => quote === shown);
    expect(shownIndex).toBeGreaterThanOrEqual(0);

    await flushLedgerPersistence();
    const stored = await loadLifetimeLedger();
    expect(stored?.lastSession?.affirmationIndex).toBe(shownIndex);
    expect(useSessionStore.getState().lastSession?.affirmationIndex).toBe(
      shownIndex
    );

    // Re-rendering (e.g. selecting effort) never swaps the banner quote.
    await fireEvent.press(screen.getByTestId('effort-chip-easy'));
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(shown);
    await screen.unmount();

    (Math.random as jest.Mock).mockReturnValue(0.9999);
    const remounted = await renderScreen('light');
    expect(remounted.getByTestId('affirmation-text')).toHaveTextContent(shown);
  });

  it('renders work-set hero details, NEW PR medallion, singular/plural counts, and advances Low Battery Squat to Bench press', async () => {
    const completedSets: CompletedSetRecord[] = [
      { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      { liftId: 'squat', role: 'work', ordinal: 1, reps: 5 },
    ];
    resetStore({
      phase: 'banked',
      battery: 'low',
      targetWeightKg: 70,
      completedSets,
      sessionsBanked: 3,
      lifetimeBankKg: 800,
    });

    const screen = await renderScreen('dark');
    const squatRow = expectedLiftRow(completedSets, 70, 'squat');

    expect(
      screen.getByText(
        formatSessionCompletePill(BATTERY_META.low.label, 'A')
      )
    ).toBeTruthy();
    expect(screen.getByTestId('hero-lift-row-squat')).toBeTruthy();
    const darkLiftName = screen.getByTestId('hero-lift-name-squat');
    const darkLiftSummary = screen.getByTestId('hero-lift-summary-squat');
    expect(darkLiftName).toHaveTextContent(squatRow.liftName);
    expect(darkLiftSummary).toHaveTextContent(squatRow.summary);
    expect(darkLiftSummary).not.toHaveTextContent(
      HERO_SUMMARY_COPY.warmupSetSingular
    );
    expect(darkLiftSummary).not.toHaveTextContent('•');
    expect(flattenedStyle(darkLiftName).color).toBe(darkPalette.inkPrimary);
    expect(flattenedStyle(darkLiftSummary).color).toBe(darkPalette.inkPrimary);
    expect(flattenedStyle(darkLiftSummary).textAlign).toBe('right');
    expect(flattenedStyle(darkLiftSummary).fontVariant).toEqual([
      'tabular-nums',
    ]);
    expect(darkLiftSummary.props.numberOfLines).toBe(1);
    expect(
      within(screen.getByTestId('hero-session-summary')).queryByTestId(
        'top-lift-stack'
      )
    ).toBeNull();
    expect(darkLiftSummary).not.toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );

    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(70)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );
    expect(
      flattenedStyle(screen.getByTestId('top-lift-pill')).backgroundColor
    ).toBe(TOP_LIFT_PILL_BACKGROUND.dark);

    const todayCard = screen.getByTestId('today-workout-card');
    expect(flattenedStyle(todayCard)).toMatchObject({
      backgroundColor: darkPalette.card,
      borderColor: darkPalette.border,
    });
    expect(flattenedStyle(screen.getByTestId('today-workout-title')).color).toBe(
      darkPalette.inkPrimary
    );
    expect(
      flattenedStyle(screen.getByTestId('today-workout-divider')).backgroundColor
    ).toBe(darkPalette.border);
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(450)
    );
    const volumeLabel = screen.getByTestId('today-volume-label');
    expect(volumeLabel).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(flattenedStyle(volumeLabel)).toMatchObject({
      color: darkPalette.inkSecondary,
      fontFamily: fontFamilies.regular,
      fontSize: 13,
      lineHeight: 18,
      textAlign: 'center',
    });
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();

    const lifetimeCard = screen.getByTestId('lifetime-vault-card');
    expect(flattenedStyle(lifetimeCard)).toMatchObject({
      backgroundColor: darkPalette.card,
      borderColor: darkPalette.border,
    });
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(800)
    );
    expect(
      flattenedStyle(screen.getByTestId('lifetime-vault-divider')).backgroundColor
    ).toBe(darkPalette.border);
    expect(screen.getByTestId('lifetime-sessions-count')).toHaveTextContent(
      formatLocalizedNumber(3)
    );
    expect(screen.getByTestId('lifetime-sessions-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.sessionPlural
    );
    expect(
      flattenedStyle(screen.getByTestId('hero-lifetime-column')).flex
    ).toBe(1);
    expect(
      flattenedStyle(screen.getByTestId('lifetime-sessions-column')).flex
    ).toBe(1);

    expect(screen.getByTestId('next-up-label')).toHaveTextContent(
      nextUpAfterWorkoutA
    );
    expect(screen.getByTestId('forward-momentum-subtext')).toHaveTextContent(
      SESSION_COMPLETE_COPY.forwardMomentumSubtext
    );
    expect(screen.queryByTestId('governor-card')).toBeNull();

    for (const removedId of [
      'banked-hero-card',
      'vault-locked-badge',
      'hero-stats-row',
      'hero-stats-divider',
      'affirmation-strip',
    ]) {
      expect(screen.queryByTestId(removedId)).toBeNull();
    }

    // Opening Screen 5 with seeded banked data must not fabricate a session.
    const seeded = useSessionStore.getState();
    expect(seeded.sessionsBanked).toBe(3);
    expect(seeded.lifetimeBankKg).toBe(800);
    expect(seeded.workoutId).toBe('A');
    expect(seeded.lastSession).toBeNull();
  });

  it('saves Easy | Solid | Grind and an optional note across re-render and restart', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    await fireEvent.press(screen.getByTestId('effort-chip-easy'));
    await flushLedgerPersistence();
    const afterEffort = await loadLifetimeLedger();
    expect(afterEffort?.sessionsBanked).toBe(1);
    expect(afterEffort?.sessionHistory).toHaveLength(1);
    expect(afterEffort?.lastSession).toMatchObject({
      effort: 'easy',
      note: '',
    });

    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Felt smooth today'
    );
    await flushLedgerPersistence();
    const afterNote = await loadLifetimeLedger();
    expect(afterNote?.sessionsBanked).toBe(1);
    expect(afterNote?.sessionHistory).toHaveLength(1);
    expect(afterNote?.lastSession).toMatchObject({
      effort: 'easy',
      note: 'Felt smooth today',
    });

    expect(useSessionStore.getState().sessionEffort).toBe('easy');
    expect(useSessionStore.getState().sessionNote).toBe('Felt smooth today');
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'easy',
      note: 'Felt smooth today',
    });
    expect(
      screen.getByTestId('effort-chip-easy').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('effort-chip-solid').props.accessibilityState
    ).toMatchObject({ selected: false });
    const selectedChip = screen.getByTestId('effort-chip-easy');
    expect(flattenedStyle(selectedChip)).toMatchObject({
      backgroundColor: lightPalette.selectionFill,
      borderColor: lightPalette.selectionBorder,
      borderWidth: 1,
      borderRadius: radii.pill,
    });
    const selectedChipLabel = within(selectedChip).getByText(EFFORT_COPY.easy);
    expect(flattenedStyle(selectedChipLabel).color).toBe(
      SELECTED_CHIP_TEXT_COLOR.light
    );
    expect(flattenedStyle(selectedChipLabel).fontFamily).toBe(
      fontFamilies.bold
    );
    expect(
      within(selectedChip).queryByText(SESSION_COMPLETE_COPY.checkmark)
    ).toBeNull();

    // Re-mounting the banked screen (same store) keeps the logged values.
    await screen.unmount();
    const remounted = await renderScreen('light');
    expect(
      remounted.getByTestId('effort-chip-easy').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(remounted.getByTestId('session-note-input').props.value).toBe(
      'Felt smooth today'
    );
    await remounted.unmount();

    // Simulated restart: wipe memory, hydrate from AsyncStorage.
    const bankedAtBeforeRestart =
      useSessionStore.getState().lastSession?.bankedAt;
    expect(bankedAtBeforeRestart).toBeTruthy();
    await flushLedgerPersistence();
    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'easy',
      note: 'Felt smooth today',
      bankedAt: bankedAtBeforeRestart,
    });
    expect(useSessionStore.getState().lifetimeBankKg).toBe(150);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);

    const restarted = await renderScreen('light');
    expect(restarted.getByTestId('launch-screen')).toBeTruthy();
    expect(restarted.getByText(ACTIVE_SET_COPY.launchSubtitle)).toBeTruthy();
    // Stored effort/note/timestamp stay persisted without a homepage carryover card.
    expect(restarted.queryByTestId('last-session-carryover')).toBeNull();
    expect(restarted.queryByText(removedHomepageCopyPattern)).toBeNull();
    expect(
      restarted.queryByText(
        formatCarryoverSummary('easy', 'Felt smooth today')
      )
    ).toBeNull();
  });

  it('allows closing without picking an effort and leaves effort unrecorded', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(screen.getByTestId('effort-chip-easy').props.accessibilityState).toMatchObject(
      { selected: false }
    );
    expect(screen.getByTestId('effort-chip-solid').props.accessibilityState).toMatchObject(
      { selected: false }
    );
    expect(screen.getByTestId('effort-chip-grind').props.accessibilityState).toMatchObject(
      { selected: false }
    );

    await fireEvent.press(screen.getByTestId('return-home-button'));
    await flushLedgerPersistence();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(useSessionStore.getState().lastSession?.effort).toBeNull();
    expect(screen.queryByTestId('last-session-carryover')).toBeNull();
    expect(screen.queryByText(removedHomepageCopyPattern)).toBeNull();

    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().lastSession?.effort).toBeNull();
  });

  it('banks, closes to Launch, preserves stored effort, and never echoes it on the next Screen 5', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    await fireEvent.press(screen.getByTestId('effort-chip-grind'));
    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Heavy but finished'
    );

    await fireEvent.press(screen.getByTestId('return-home-button'));
    await flushLedgerPersistence();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    const storedAfterDone = await loadLifetimeLedger();
    expect(storedAfterDone?.sessionsBanked).toBe(1);
    expect(storedAfterDone?.sessionHistory).toHaveLength(1);
    expect(storedAfterDone?.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Heavy but finished',
    });
    expect(storedAfterDone?.lastSession?.bankedAt).toBeTruthy();
    expect(
      screen.getByText(
        formatProgramWorkoutPill(
          PROGRAMS['stronglifts-5x5'].name,
          'B'
        )
      )
    ).toBeTruthy();
    // Stored effort/note/timestamp stay persisted but are not echoed on Launch.
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'grind',
      note: 'Heavy but finished',
      bankedAt: storedAfterDone?.lastSession?.bankedAt,
    });
    expect(screen.queryByTestId('last-session-carryover')).toBeNull();
    expect(screen.queryByText(removedHomepageCopyPattern)).toBeNull();
    expect(
      screen.queryByText(
        formatCarryoverSummary('grind', 'Heavy but finished')
      )
    ).toBeNull();
    expect(useSessionStore.getState().sessionEffort).toBeNull();
    expect(useSessionStore.getState().sessionNote).toBe('');

    // Next session banks; Screen 5 has no carried-forward box or Last time echo.
    await bankAfterWarmup(screen);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(300)
    );
    expect(screen.getByTestId('lifetime-sessions-count')).toHaveTextContent(
      formatLocalizedNumber(2)
    );
    expect(screen.getByTestId('lifetime-sessions-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.sessionPlural
    );
    expect(screen.queryByTestId('carried-forward-summary')).toBeNull();
    expect(
      screen.queryByText(carriedForwardOrLastTimePattern)
    ).toBeNull();
    // Historical effort remains intact in persistence.
    expect(useSessionStore.getState().sessionHistory[0].effort).toBe('grind');
    expect(useSessionStore.getState().sessionHistory[0].note).toBe(
      'Heavy but finished'
    );
  });

  it.each(['full', 'half', 'low'] as const)(
    'does not render The Governor / Safe Bonus card or slot on %s battery sessions',
    async (battery) => {
      resetStore({ battery });
      const screen = await renderScreen('light');
      await bankAfterWarmup(screen);

      expect(screen.getByTestId('banked-screen')).toBeTruthy();
      expect(screen.getByTestId('effort-logger')).toBeTruthy();
      for (const removedTestId of [
        'governor-card',
        'governor-toggle',
        'governor-active-note',
      ]) {
        expect(screen.queryByTestId(removedTestId)).toBeNull();
      }
      for (const removedCopy of [
        SESSION_COMPLETE_COPY.legacy.governorTitle,
        SESSION_COMPLETE_COPY.legacy.governorToggleLabel,
        SESSION_COMPLETE_COPY.legacy.governorActiveNote,
        SESSION_COMPLETE_COPY.legacy.governorExplanation,
      ]) {
        expect(screen.queryByText(removedCopy)).toBeNull();
      }
      expect(screen.queryByText(/safe bonus/i)).toBeNull();
    }
  );

  it('hydrates a legacy persisted session carrying the old safeBonus field and renders Screen 5 cleanly', async () => {
    const completedSets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 70,
      },
    ];
    const legacySession = {
      id: 'session-legacy-bonus',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      completedSets,
      addedKg: 350,
      effort: 'solid',
      note: 'Legacy row',
      safeBonus: true,
      nextUpWorkoutId: 'B',
      nextUpLabel: nextUpAfterWorkoutA,
      bankedAt: '2026-01-01T10:00:00.000Z',
    };
    await AsyncStorage.setItem(
      LIFETIME_LEDGER_STORAGE_KEY,
      JSON.stringify({
        lifetimeBankKg: 350,
        sessionsBanked: 1,
        feedbackMuted: false,
        lastSession: legacySession,
        sessionHistory: [legacySession],
      })
    );
    await hydrateLedgerFromStorage();
    const hydrated = useSessionStore.getState();
    expect(hydrated.lastSession).toMatchObject({
      id: 'session-legacy-bonus',
      addedKg: 350,
      effort: 'solid',
      note: 'Legacy row',
    });
    expect(hydrated.lastSession).not.toHaveProperty('safeBonus');
    expect(hydrated.lastSession).not.toHaveProperty('safeBonusEnabled');

    useSessionStore.setState({
      phase: 'banked',
      workoutId: 'B',
      completedSets,
    });
    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.queryByTestId('governor-card')).toBeNull();
    expect(screen.queryByTestId('governor-toggle')).toBeNull();
    expect(screen.queryByText(/safe bonus/i)).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.governorTitle)
    ).toBeNull();
    const quoted = nodeText(screen.getByTestId('affirmation-text'));
    expect(DOPAMINE_SNACKS.some((quote) => quote === quoted)).toBe(true);

    await flushLedgerPersistence();
    const stored = await loadLifetimeLedger();
    expect(stored?.lastSession?.id).toBe('session-legacy-bonus');
    expect(stored?.lastSession).not.toHaveProperty('safeBonus');
    expect(stored?.lastSession?.affirmationIndex).toBeGreaterThanOrEqual(0);
    expect(stored?.lastSession?.affirmationIndex).toBeLessThan(
      DOPAMINE_SNACKS.length
    );
  });

  it('opens Session Complete and persists the ledger when all scheduled lifts finish', async () => {
    resetStore({ battery: 'low' });
    const screen = await renderScreen('light');

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await completeRemainingWarmups(screen);
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'work',
          ordinal: 1,
          totalInRole: 1,
        })
      )
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushLedgerPersistence();

    // Low battery never auto-banks: finish from the reduced-session choice.
    expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    await fireEvent.press(screen.getByTestId('battery-choice-finish-button'));

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    const bankedState = useSessionStore.getState();
    const squatRow = expectedLiftRow(
      bankedState.completedSets,
      bankedState.targetWeightKg,
      'squat'
    );
    expect(screen.getByTestId('hero-lift-row-squat')).toBeTruthy();
    expect(screen.getByTestId('hero-lift-name-squat')).toHaveTextContent(
      squatRow.liftName
    );
    expect(screen.getByTestId('hero-lift-summary-squat')).toHaveTextContent(
      squatRow.summary
    );
    expect(
      screen.getByTestId('hero-session-summary')
    ).not.toHaveTextContent(HERO_SUMMARY_COPY.warmupSetSingular);
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(970)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(970)
    );
    expect(screen.getByTestId('lifetime-sessions-count')).toHaveTextContent(
      formatLocalizedNumber(1)
    );
    expect(screen.getByTestId('lifetime-sessions-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.sessionSingular
    );
    expect(screen.getByTestId('next-up-label')).toHaveTextContent(
      nextUpAfterWorkoutA
    );

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(970);
    expect(state.lastSession?.addedKg).toBe(970);
    expect(state.lastSession?.completedSets).toHaveLength(5);
    expect(state.lastSession?.affirmationIndex).toBe(0);
    expect(state.lastSession?.nextUpWorkoutId).toBe('B');
    expect(state.lastSession?.nextUpLabel).toBe(
      nextUpAfterWorkoutA
    );
  });

  it('renders Half Battery Workout B as two work-set rows with warm-up-inclusive volume', async () => {
    resetStore({
      phase: 'banked',
      battery: 'half',
      workoutId: 'B',
      targetWeightKg: 20,
      completedSets: halfBatteryWorkoutBSets,
      sessionsBanked: 1,
      lifetimeBankKg: 1970,
    });

    const screen = await renderScreen('light');
    const expectedRows = buildHeroLiftRows(halfBatteryWorkoutBSets, 20);

    expect(childTestIds(screen.getByTestId('hero-session-summary'))).toEqual([
      ...expectedRows.map((row) => `hero-lift-row-${row.liftId}`),
    ]);
    expect(screen.queryByTestId('hero-lift-row-deadlift')).toBeNull();
    for (const row of expectedRows) {
      expect(
        screen.getByTestId(`hero-lift-name-${row.liftId}`)
      ).toHaveTextContent(row.liftName);
      expect(
        screen.getByTestId(`hero-lift-summary-${row.liftId}`)
      ).toHaveTextContent(row.summary);
    }
    const volumeDelta = screen.getByTestId('hero-volume-delta');
    expect(volumeDelta).toHaveTextContent(formatVolumeDeltaKg(1970));
    expect(volumeDelta).toHaveTextContent(/,/);
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
    const lifetimeTotal = screen.getByTestId('hero-lifetime-total');
    expect(lifetimeTotal).toHaveTextContent(formatWeightKgLabel(1970));
    expect(lifetimeTotal).toHaveTextContent(/,/);
    expect(screen.getByTestId('lifetime-sessions-count')).toHaveTextContent(
      formatLocalizedNumber(1)
    );
    expect(screen.getByTestId('lifetime-sessions-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.sessionSingular
    );
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(70)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );
  });

  it.each(['light', 'dark'] as const)(
    'omits the warm-up volume note when no warm-up sets were logged in %s theme',
    async (theme) => {
      const workOnlySets: CompletedSetRecord[] = [
        {
          liftId: 'overhead-press',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 20,
        },
        {
          liftId: 'overhead-press',
          role: 'work',
          ordinal: 2,
          reps: 5,
          targetWeightKg: 20,
        },
        {
          liftId: 'overhead-press',
          role: 'work',
          ordinal: 3,
          reps: 5,
          targetWeightKg: 20,
        },
      ];
      resetStore({
        phase: 'banked',
        battery: 'half',
        workoutId: 'B',
        targetWeightKg: 20,
        completedSets: workOnlySets,
        sessionsBanked: 1,
        lifetimeBankKg: 300,
      });
      const palette = theme === 'light' ? lightPalette : darkPalette;

      const screen = await renderScreen(theme);
      const expectedRow = expectedLiftRow(
        workOnlySets,
        20,
        'overhead-press'
      );

      expect(
        screen.getByTestId('hero-lift-row-overhead-press')
      ).toBeTruthy();
      const liftName = screen.getByTestId('hero-lift-name-overhead-press');
      const liftSummary = screen.getByTestId(
        'hero-lift-summary-overhead-press'
      );
      expect(liftName).toHaveTextContent(expectedRow.liftName);
      expect(liftSummary).toHaveTextContent(expectedRow.summary);
      const volumeLabel = screen.getByTestId('today-volume-label');
      expect(volumeLabel).toHaveTextContent(SESSION_COMPLETE_COPY.volumeToday);
      expect(volumeLabel).not.toHaveTextContent(
        SESSION_COMPLETE_COPY.volumeIncludesWarmups,
        { exact: false }
      );
      expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      expect(
        screen.queryByText(
          new RegExp(SESSION_COMPLETE_COPY.volumeIncludesWarmups)
        )
      ).toBeNull();
      expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
        formatVolumeDeltaKg(300)
      );
      expect(flattenedStyle(liftName).color).toBe(palette.inkPrimary);
      expect(flattenedStyle(liftSummary).color).toBe(palette.inkPrimary);
      expect(flattenedStyle(liftSummary).textAlign).toBe('right');
      expect(flattenedStyle(liftSummary).fontVariant).toEqual([
        'tabular-nums',
      ]);
      expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
        formatWeightKg(20)
      );
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.newPrLabel
      );
      expect(
        flattenedStyle(screen.getByTestId('top-lift-pill')).backgroundColor
      ).toBe(TOP_LIFT_PILL_BACKGROUND[theme]);
      expect(
        childTestIds(
          screen.getByTestId('hero-lift-identity-overhead-press')
        )
      ).toEqual([
        'hero-lift-name-overhead-press',
        'hero-lift-pr-pill-overhead-press',
      ]);
      expectRowPrPill(screen, 'overhead-press', theme);
      expect(
        screen.queryByTestId('hero-lift-weight-overhead-press')
      ).toBeNull();
    }
  );

  it.each(['light', 'dark'] as const)(
    'omits the warm-up volume note when warm-up sets have zero reps in %s theme',
    async (theme) => {
      resetStore({
        phase: 'banked',
        battery: 'half',
        workoutId: 'B',
        targetWeightKg: 20,
        completedSets: [
          {
            liftId: 'squat',
            role: 'warmup',
            ordinal: 1,
            reps: 0,
            targetWeightKg: 20,
          },
          {
            liftId: 'overhead-press',
            role: 'work',
            ordinal: 1,
            reps: 5,
            targetWeightKg: 20,
          },
        ],
        sessionsBanked: 1,
        lifetimeBankKg: 100,
      });

      const screen = await renderScreen(theme);

      const volumeLabel = screen.getByTestId('today-volume-label');
      expect(volumeLabel).toHaveTextContent(SESSION_COMPLETE_COPY.volumeToday);
      expect(volumeLabel).not.toHaveTextContent(
        SESSION_COMPLETE_COPY.volumeIncludesWarmups,
        { exact: false }
      );
      expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      expect(
        screen.queryByText(
          new RegExp(SESSION_COMPLETE_COPY.volumeIncludesWarmups)
        )
      ).toBeNull();
      expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
        formatVolumeDeltaKg(100)
      );
      expect(
        childTestIds(screen.getByTestId('hero-lift-identity-overhead-press'))
      ).toEqual([
        'hero-lift-name-overhead-press',
        'hero-lift-pr-pill-overhead-press',
      ]);
      expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
      expect(
        screen.queryByTestId('hero-lift-weight-overhead-press')
      ).toBeNull();
      expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
    }
  );

  it('banks a warm-up-only early exit with work-free row copy and warm-up volume', async () => {
    const screen = await renderScreen('light');
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await fireEvent.press(screen.getByTestId('bank-today-button'));

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    const bankedSets =
      useSessionStore.getState().lastSession?.completedSets ?? [];
    const squatRow = expectedLiftRow(bankedSets, 20, 'squat');
    expect(childTestIds(screen.getByTestId('hero-session-summary'))).toEqual([
      `hero-lift-row-${squatRow.liftId}`,
    ]);
    const summary = screen.getByTestId('hero-lift-summary-squat');
    expect(summary).toHaveTextContent(squatRow.summary);
    expect(summary).not.toHaveTextContent(HERO_SUMMARY_COPY.atSeparator.trim());
    expect(nodeText(summary)).toContain(HERO_SUMMARY_COPY.setsSeparator);
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(350)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(40)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.warmupLabel
    );
    expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
    expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
    expect(
      within(screen.getByTestId('hero-lift-identity-squat')).getByTestId(
        'hero-lift-name-squat'
      )
    ).toBeTruthy();
    // 5 × 30 kg + 5 × 40 kg, counted at each set’s logged warm-up load.
    expect(useSessionStore.getState().lastSession?.addedKg).toBe(350);

    // Re-opening Screen 5 re-persists idempotently without double-counting.
    await screen.unmount();
    const remounted = await renderScreen('light');
    expect(remounted.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(350)
    );
    expect(remounted.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(350)
    );
    expect(remounted.getByTestId('lifetime-sessions-count')).toHaveTextContent(
      '1'
    );
    await flushLedgerPersistence();
    expect(useSessionStore.getState().lifetimeBankKg).toBe(350);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(await loadLifetimeLedger()).toMatchObject({
      lifetimeBankKg: 350,
      sessionsBanked: 1,
    });
  });

  it('logs solved achieved weights and uses them in rows, PR, medallion, and volume when nearest-available rounding applies', async () => {
    resetStore({
      battery: 'low',
      liftWeights: { squat: 73 },
      equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    });
    const screen = await renderScreen('light');

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await completeRemainingWarmups(screen);
    await fireEvent.press(screen.getByTestId('done-reps-button'));

    expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
    await act(async () => {
      useSessionStore.getState().finishReducedSession();
    });
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    const bankedSets =
      useSessionStore.getState().lastSession?.completedSets ?? [];
    const workSet = bankedSets.find((set) => set.role === 'work');
    expect(workSet).toMatchObject({
      liftId: 'squat',
      reps: 5,
      targetWeightKg: 73,
      achievedWeightKg: 72.5,
    });
    for (const warmup of bankedSets.filter((set) => set.role === 'warmup')) {
      expect(warmup.achievedWeightKg).toBe(warmup.targetWeightKg);
    }

    const expectedVolume = computeBankedKg(
      bankedSets,
      useSessionStore.getState().targetWeightKg
    );
    expect(expectedVolume).toBe(982.5);
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(expectedVolume)
    );
    expect(screen.getByTestId('hero-lift-summary-squat')).toHaveTextContent(
      `1${HERO_SUMMARY_COPY.timesSeparator}5${
        HERO_SUMMARY_COPY.atSeparator
      }${formatWeightKg(72.5)} ${HERO_SUMMARY_COPY.weightUnit}`
    );
    expect(screen.getByTestId('hero-lift-summary-squat')).not.toHaveTextContent(
      formatWeightKg(73)
    );
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(72.5)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );
    expect(screen.getByTestId('hero-lift-pr-pill-squat')).toBeTruthy();
  });

  it('compares PRs against previous achieved loads so a rounded tie is TOP LIFT', async () => {
    const previous = makePreviousSession('session-rounded-prev', [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 73,
        achievedWeightKg: 72.5,
      },
    ]);
    const completedSets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 73,
        achievedWeightKg: 72.5,
      },
    ];
    resetStore({
      phase: 'banked',
      battery: 'low',
      workoutId: 'A',
      targetWeightKg: 73,
      completedSets,
      sessionHistory: [previous],
      sessionsBanked: 2,
      lifetimeBankKg: 725,
    });

    const screen = await renderScreen('light');
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(72.5)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.topLiftLabel
    );
    expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
    expect(screen.getByTestId('hero-lift-summary-squat')).toHaveTextContent(
      `1${HERO_SUMMARY_COPY.timesSeparator}5${
        HERO_SUMMARY_COPY.atSeparator
      }${formatWeightKg(72.5)} ${HERO_SUMMARY_COPY.weightUnit}`
    );
    expect(screen.getByTestId('hero-lift-weight-squat')).toHaveTextContent(
      `${formatWeightKg(72.5)} ${HERO_SUMMARY_COPY.weightUnit}`
    );
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(362.5)
    );
  });

  it('renders missed-rep work sets as a comma-joined row without slash fractions', async () => {
    const missedRepSets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 70,
      },
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 2,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 70,
      },
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 3,
        reps: 4,
        targetReps: 5,
        targetWeightKg: 70,
      },
    ];
    resetStore({
      phase: 'banked',
      battery: 'full',
      targetWeightKg: 20,
      completedSets: missedRepSets,
      sessionsBanked: 1,
      lifetimeBankKg: 980,
    });

    const screen = await renderScreen('light');
    const expectedRow = expectedLiftRow(missedRepSets, 20, 'squat');

    const summary = screen.getByTestId('hero-lift-summary-squat');
    expect(summary).toHaveTextContent(expectedRow.summary);
    expect(nodeText(summary)).toContain(HERO_SUMMARY_COPY.repsSeparator);
    expect(summary).not.toHaveTextContent(/\d\/\d/);
    expect(summary).not.toHaveTextContent('•');
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(980)
    );
    const volumeLabel = screen.getByTestId('today-volume-label');
    expect(volumeLabel).toHaveTextContent(SESSION_COMPLETE_COPY.volumeToday);
    expect(volumeLabel).not.toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups,
      { exact: false }
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
  });

  it('lays out Full Battery three-lift rows as single-line summaries at 360px width', async () => {
    resetStore({
      phase: 'banked',
      battery: 'full',
      workoutId: 'A',
      targetWeightKg: 20,
      completedSets: fullBatteryWorkoutASets,
      sessionsBanked: 1,
      lifetimeBankKg: 3370,
    });
    mockWindowWidth(360);

    const screen = await renderScreen('light', 360);
    const expectedRows = buildHeroLiftRows(fullBatteryWorkoutASets, 20);
    const medallion = screen.getByTestId('top-lift-medallion');
    expect(Number(medallion.props.width)).toBe(72);
    expect(Number(medallion.props.height)).toBe(72);
    expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(70)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );
    expect(flattenedStyle(screen.getByTestId('today-workout-upper'))).toMatchObject(
      {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }
    );

    expect(childTestIds(screen.getByTestId('hero-session-summary'))).toEqual([
      ...expectedRows.map((row) => `hero-lift-row-${row.liftId}`),
    ]);
    for (const expectedRow of expectedRows) {
      const liftId = expectedRow.liftId;
      const row = screen.getByTestId(`hero-lift-row-${liftId}`);
      const name = screen.getByTestId(`hero-lift-name-${liftId}`);
      const summary = screen.getByTestId(`hero-lift-summary-${liftId}`);
      expect(name).toHaveTextContent(expectedRow.liftName);
      expect(summary).toHaveTextContent(expectedRow.summary);
      expect(flattenedStyle(row)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'nowrap',
        gap: 6,
      });
      expect(flattenedStyle(name)).toMatchObject({
        color: lightPalette.inkPrimary,
        fontFamily: fontFamilies.semibold,
        fontSize: 13,
        lineHeight: 18,
      });
      expect(flattenedStyle(summary)).toMatchObject({
        color: lightPalette.inkPrimary,
        fontFamily: fontFamilies.semibold,
        fontSize: 13,
        lineHeight: 18,
        textAlign: 'right',
        fontVariant: ['tabular-nums'],
      });
      expect(name.props.numberOfLines).toBe(1);
      expect(summary.props.numberOfLines).toBe(1);
      expect(summary).not.toHaveTextContent('•');
      expect(summary).not.toHaveTextContent(/\n/);
      expect(
        flattenedStyle(screen.getByTestId(`hero-lift-identity-${liftId}`))
      ).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
      });
      expect(
        childTestIds(screen.getByTestId(`hero-lift-identity-${liftId}`))
      ).toEqual([
        `hero-lift-name-${liftId}`,
        `hero-lift-pr-pill-${liftId}`,
      ]);
      expectRowPrPill(screen, liftId, 'light');
      expect(screen.queryByTestId(`hero-lift-weight-${liftId}`)).toBeNull();
    }
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(3370)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
  });

  it.each([
    [70, 18, 44, 54.5],
    [100, 15, 43, 53.5],
    [72.5, 13, 42.5, 53],
  ] as const)(
    'auto-sizes the medallion weight %s kg label to %spx at y=%s',
    async (weightKg, expectedFontSize, expectedY, expectedUnitY) => {
      const completedSets: CompletedSetRecord[] = [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: weightKg,
        },
      ];
      resetStore({
        phase: 'banked',
        battery: 'low',
        targetWeightKg: weightKg,
        completedSets,
        sessionsBanked: 1,
        lifetimeBankKg: weightKg * 5,
      });

      const screen = await renderScreen('light');
      const weightLabel = screen.getByTestId('top-lift-medallion-weight');
      expect(nodeText(weightLabel)).toBe(formatWeightKg(weightKg));
      expect(Number(weightLabel.props.font.fontSize)).toBe(expectedFontSize);
      expect(firstNumber(weightLabel.props.y)).toBe(expectedY);
      const unitLabel = screen.getByTestId('top-lift-medallion-unit');
      expect(Number(unitLabel.props.font.fontSize)).toBe(7.5);
      expect(firstNumber(unitLabel.props.y)).toBe(expectedUnitY);
    }
  );

  it.each(['light', 'dark'] as const)(
    'renders TOP LIFT with a tinted matching weight and no inline PR pill in %s theme',
    async (theme) => {
      const todaySets: CompletedSetRecord[] = [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 70,
        },
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 2,
          reps: 5,
          targetWeightKg: 70,
        },
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 3,
          reps: 5,
          targetWeightKg: 70,
        },
      ];
      const previous = makePreviousSession('session-prev', [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 70,
        },
      ]);
      resetStore({
        phase: 'banked',
        battery: 'low',
        workoutId: 'A',
        targetWeightKg: 70,
        completedSets: todaySets,
        sessionHistory: [previous],
        sessionsBanked: 2,
        lifetimeBankKg: 2100,
      });
      const palette = theme === 'light' ? lightPalette : darkPalette;

      const screen = await renderScreen(theme);
      expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
        formatWeightKg(70)
      );
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.topLiftLabel
      );
      expect(
        flattenedStyle(screen.getByTestId('top-lift-pill')).backgroundColor
      ).toBe(TOP_LIFT_PILL_BACKGROUND[theme]);
      expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
      expect(screen.queryByTestId('hero-lift-pr-text-squat')).toBeNull();
      expect(
        within(screen.getByTestId('hero-lift-identity-squat')).getByTestId(
          'hero-lift-name-squat'
        )
      ).toBeTruthy();
      const summary = screen.getByTestId('hero-lift-summary-squat');
      expect(summary).toHaveTextContent(
        expectedLiftRow(todaySets, 70, 'squat').summary
      );
      expect(flattenedStyle(summary).color).toBe(palette.inkPrimary);
      expectTintedWeight(screen, 'squat', 70, theme);
    }
  );

  it('tints every tied max-weight row in the TOP LIFT state', async () => {
    const todaySets: CompletedSetRecord[] = [
      {
        liftId: 'bench-press',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 20,
      },
      {
        liftId: 'barbell-row',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 20,
      },
    ];
    const previous = makePreviousSession('session-prev', [
      {
        liftId: 'bench-press',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 20,
      },
      {
        liftId: 'barbell-row',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 20,
      },
    ]);
    resetStore({
      phase: 'banked',
      battery: 'low',
      workoutId: 'A',
      targetWeightKg: 20,
      completedSets: todaySets,
      sessionHistory: [previous],
      sessionsBanked: 2,
      lifetimeBankKg: 400,
    });

    const screen = await renderScreen('light');
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(20)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.topLiftLabel
    );
    for (const liftId of ['bench-press', 'barbell-row'] as const) {
      expect(screen.queryByTestId(`hero-lift-pr-pill-${liftId}`)).toBeNull();
      expectTintedWeight(screen, liftId, 20, 'light');
    }
  });

  it.each(['light', 'dark'] as const)(
    'celebrates the heaviest PR token over a heavier non-PR lift and pills only PR rows in %s theme',
    async (theme) => {
      const todaySets: CompletedSetRecord[] = [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 70,
        },
        {
          liftId: 'bench-press',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 50,
        },
      ];
      const previous = makePreviousSession('session-prev', [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 70,
        },
        {
          liftId: 'bench-press',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 40,
        },
      ]);
      resetStore({
        phase: 'banked',
        battery: 'low',
        workoutId: 'A',
        targetWeightKg: 70,
        completedSets: todaySets,
        sessionHistory: [previous],
        sessionsBanked: 2,
        lifetimeBankKg: 2400,
      });
      const palette = theme === 'light' ? lightPalette : darkPalette;

      const screen = await renderScreen(theme);
      expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
        formatWeightKg(50)
      );
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.newPrLabel
      );
      expect(
        flattenedStyle(screen.getByTestId('top-lift-pill')).backgroundColor
      ).toBe(TOP_LIFT_PILL_BACKGROUND[theme]);
      expect(
        within(screen.getByTestId('hero-lift-identity-squat')).getByTestId(
          'hero-lift-name-squat'
        )
      ).toBeTruthy();
      expect(
        childTestIds(screen.getByTestId('hero-lift-identity-bench-press'))
      ).toEqual([
        'hero-lift-name-bench-press',
        'hero-lift-pr-pill-bench-press',
      ]);
      expectRowPrPill(screen, 'bench-press', theme);
      expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
      expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
      expect(screen.queryByTestId('hero-lift-weight-bench-press')).toBeNull();
      for (const row of buildHeroLiftRows(todaySets, 70)) {
        const name = screen.getByTestId(`hero-lift-name-${row.liftId}`);
        const summary = screen.getByTestId(`hero-lift-summary-${row.liftId}`);
        expect(name).toHaveTextContent(row.liftName);
        expect(summary).toHaveTextContent(row.summary);
        expect(flattenedStyle(summary).color).toBe(palette.inkPrimary);
      }
    }
  );

  it.each(['light', 'dark'] as const)(
    'renders PR pills and compact single-line rows for multiple PRs including a long lift name at 360px in %s theme',
    async (theme) => {
      mockWindowWidth(360);
      const todaySets: CompletedSetRecord[] = [
        {
          liftId: 'bench-press',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 20,
        },
        {
          liftId: 'overhead-press',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetReps: 5,
          targetWeightKg: 70,
        },
        {
          liftId: 'overhead-press',
          role: 'work',
          ordinal: 2,
          reps: 5,
          targetReps: 5,
          targetWeightKg: 70,
        },
        {
          liftId: 'overhead-press',
          role: 'work',
          ordinal: 3,
          reps: 4,
          targetReps: 5,
          targetWeightKg: 70,
        },
      ];
      resetStore({
        phase: 'banked',
        battery: 'full',
        workoutId: 'A',
        targetWeightKg: 70,
        completedSets: todaySets,
        sessionsBanked: 1,
        lifetimeBankKg: 1080,
      });
      const palette = theme === 'light' ? lightPalette : darkPalette;

      const screen = await renderScreen(theme, 360);
      const medallion = screen.getByTestId('top-lift-medallion');
      expect(Number(medallion.props.width)).toBe(72);
      expect(Number(medallion.props.height)).toBe(72);
      expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
        formatWeightKg(70)
      );
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.newPrLabel
      );
      expect(
        flattenedStyle(screen.getByTestId('today-workout-upper'))
      ).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      });
      const expectedRows = buildHeroLiftRows(todaySets, 70);
      expect(childTestIds(screen.getByTestId('hero-session-summary'))).toEqual([
        ...expectedRows.map((row) => `hero-lift-row-${row.liftId}`),
      ]);
      for (const row of expectedRows) {
        const liftId = row.liftId;
        const liftRow = screen.getByTestId(`hero-lift-row-${liftId}`);
        const identity = screen.getByTestId(`hero-lift-identity-${liftId}`);
        const name = screen.getByTestId(`hero-lift-name-${liftId}`);
        const summary = screen.getByTestId(`hero-lift-summary-${liftId}`);
        expect(flattenedStyle(liftRow)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'nowrap',
          gap: 6,
        });
        expect(flattenedStyle(identity)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 1,
        });
        expect(name).toHaveTextContent(row.liftName);
        expect(summary).toHaveTextContent(row.summary);
        expect(name.props.numberOfLines).toBe(1);
        expect(summary.props.numberOfLines).toBe(1);
        expect(flattenedStyle(name)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: 13,
          lineHeight: 18,
        });
        expect(flattenedStyle(summary)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: 13,
          lineHeight: 18,
          textAlign: 'right',
        });
        expect(childTestIds(identity)).toEqual([
          `hero-lift-name-${liftId}`,
          `hero-lift-pr-pill-${liftId}`,
        ]);
        expectRowPrPill(screen, liftId, theme);
        expect(screen.queryByTestId(`hero-lift-weight-${liftId}`)).toBeNull();
      }
      const overheadSummary = screen.getByTestId(
        'hero-lift-summary-overhead-press'
      );
      expect(overheadSummary).not.toHaveTextContent(/\d\/\d/);
      expect(nodeText(overheadSummary)).toContain(
        HERO_SUMMARY_COPY.repsSeparator
      );
    }
  );

  it('renders Session Complete cleanly in dark theme', async () => {
    const screen = await renderScreen('dark');
    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    const title = screen.getByTestId('session-complete-title');
    expect(title).toHaveTextContent(SESSION_COMPLETE_COPY.title);
    expect(flattenedStyle(title).color).toBe(darkPalette.inkPrimary);
    expect(screen.queryByText(SESSION_COMPLETE_COPY.subtitle)).toBeNull();

    const todayCard = screen.getByTestId('today-workout-card');
    const lifetimeCard = screen.getByTestId('lifetime-vault-card');
    expect(flattenedStyle(todayCard)).toMatchObject({
      backgroundColor: darkPalette.card,
      borderColor: darkPalette.border,
    });
    expect(flattenedStyle(lifetimeCard)).toMatchObject({
      backgroundColor: darkPalette.card,
      borderColor: darkPalette.border,
    });
    expect(flattenedStyle(screen.getByTestId('today-workout-title')).color).toBe(
      darkPalette.inkPrimary
    );

    const banner = screen.getByTestId('affirmation-banner');
    expect(flattenedStyle(banner)).toMatchObject({
      backgroundColor: darkPalette.selectedTint,
      borderColor: darkPalette.selectedBorder,
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
    });
    expect(screen.getByTestId('affirmation-checkmark')).toHaveTextContent(
      SESSION_COMPLETE_COPY.checkmark
    );
    expect(
      flattenedStyle(screen.getByTestId('affirmation-checkmark')).color
    ).toBe(AFFIRMATION_TEXT_COLOR.dark);
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      DOPAMINE_SNACKS[0]
    );
    expect(
      flattenedStyle(screen.getByTestId('affirmation-text')).color
    ).toBe(AFFIRMATION_TEXT_COLOR.dark);

    expect(
      flattenedStyle(screen.getByTestId('today-workout-divider')).backgroundColor
    ).toBe(darkPalette.border);
    expect(
      flattenedStyle(screen.getByTestId('lifetime-vault-divider')).backgroundColor
    ).toBe(darkPalette.border);

    const bridge = screen.getByTestId('forward-momentum-bridge');
    expect(flattenedStyle(bridge)).toMatchObject({
      backgroundColor: BRIDGE_BACKGROUND_BY_MODE.dark,
      borderColor: darkPalette.border,
    });
    expect(flattenedStyle(screen.getByTestId('next-up-label')).color).toBe(
      darkPalette.inkPrimary
    );

    const unselectedChip = screen.getByTestId('effort-chip-easy');
    expect(flattenedStyle(unselectedChip)).toMatchObject({
      backgroundColor: darkPalette.card,
      borderColor: darkPalette.border,
    });
    await fireEvent.press(unselectedChip);
    const selectedChip = screen.getByTestId('effort-chip-easy');
    expect(flattenedStyle(selectedChip)).toMatchObject({
      backgroundColor: darkPalette.selectionFill,
      borderColor: darkPalette.selectionBorder,
      borderWidth: 1,
    });
    const selectedChipLabel = within(selectedChip).getByText(EFFORT_COPY.easy);
    expect(flattenedStyle(selectedChipLabel).color).toBe(
      SELECTED_CHIP_TEXT_COLOR.dark
    );
    expect(flattenedStyle(selectedChipLabel).fontFamily).toBe(
      fontFamilies.bold
    );
    expect(
      within(selectedChip).queryByText(SESSION_COMPLETE_COPY.checkmark)
    ).toBeNull();
    await flushLedgerPersistence();

    expect(flattenedStyle(screen.getByTestId('session-note-input'))).toMatchObject(
      {
        backgroundColor: darkPalette.card,
        borderColor: darkPalette.border,
        color: darkPalette.inkPrimary,
      }
    );

    const returnHomeButton = screen.getByTestId('return-home-button');
    expect(flattenedStyle(returnHomeButton).backgroundColor).toBe(
      darkPalette.accentPrimary
    );
    const ctaLabel = within(returnHomeButton).getByText(
      SESSION_COMPLETE_COPY.cta
    );
    expect(flattenedStyle(ctaLabel)).toMatchObject({
      color: WHITE_TEXT_COLOR,
      fontFamily: fontFamilies.extrabold,
      fontSize: 16,
    });
    expect(screen.queryByTestId('banked-hero-card')).toBeNull();
    expect(screen.queryByTestId('affirmation-strip')).toBeNull();
  });
});
