import React from 'react';
import { StyleSheet } from 'react-native';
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
import {
  formatActiveSetPill,
  formatLocalizedNumber,
  formatMuteToggleLabel,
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
  GOVERNOR_COPY,
  SESSION_COMPLETE_COPY,
  SESSION_COMPLETE_POLICY,
} from '../copy/sessionCompleteCopy';
import { resetVaultLockFeedbackForTests } from '../feedback/vaultLockFeedback';
import { DOPAMINE_SNACKS } from '../ledger/dopamineSnacks';
import {
  buildHeroLiftRows,
  buildNextUp,
  DEFAULT_EFFORT_LEVEL,
  formatCarryoverSummary,
} from '../ledger/ledgerMath';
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
  loadLifetimeLedger,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
} from '../storage/progressionStorage';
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

const nextUpAfterWorkoutA = buildNextUp('stronglifts-5x5', 'A').label;
const LIGHT_BANNER_BORDER = '#A7F3D0';
const SELECTED_CHIP_TEXT_COLOR = {
  light: '#065F46',
  dark: '#A7F3D0',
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
const WHITE_TEXT_COLOR = '#FFFFFF';
const carriedForwardOrLastTimePattern = new RegExp(
  `${SESSION_COMPLETE_COPY.legacy.carriedForward}|${CARRYOVER_COPY.prefix}`
);
const bannedShamePattern = new RegExp(
  SESSION_COMPLETE_POLICY.bannedShameTerms.join('|'),
  'i'
);
const halfBatteryWorkoutBSets: CompletedSetRecord[] = [
  { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5, targetWeightKg: 20 },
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
  { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5, targetWeightKg: 20 },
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
    liftWeights: {},
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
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
    ).toBe(SELECTED_CHIP_TEXT_COLOR.light);
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      DOPAMINE_SNACKS[0]
    );
    expect(
      flattenedStyle(screen.getByTestId('affirmation-text')).color
    ).toBe(SELECTED_CHIP_TEXT_COLOR.light);

    // Card 1: Today's workout with medallion, lift rows, divider, and volume.
    const todayCard = screen.getByTestId('today-workout-card');
    expect(flattenedStyle(todayCard)).toMatchObject({
      backgroundColor: lightPalette.card,
      borderColor: lightPalette.border,
      borderWidth: 1,
      borderRadius: radii.card,
      padding: spacing.cardPadding,
    });
    const todayTitle = screen.getByTestId('today-workout-title');
    expect(todayTitle).toHaveTextContent(SESSION_COMPLETE_COPY.todayWorkoutTitle);
    expect(flattenedStyle(todayTitle).color).toBe(lightPalette.inkSecondary);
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
    expect(Number(medallion.props.width)).toBe(52);
    expect(Number(medallion.props.height)).toBe(52);
    const bankedSets =
      useSessionStore.getState().lastSession?.completedSets ?? [];
    const squatRow = expectedLiftRow(bankedSets, 20, 'squat');
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(20)
    );
    expect(nodeText(screen.getByTestId('top-lift-medallion-unit'))).toBe(
      HERO_SUMMARY_COPY.weightUnit.toUpperCase()
    );
    expect(nodeText(screen.getByTestId('top-lift-medallion-lift'))).toBe(
      squatRow.liftName.toUpperCase()
    );
    const topLiftPill = screen.getByTestId('top-lift-pill');
    expect(flattenedStyle(topLiftPill)).toMatchObject({
      backgroundColor: TOP_LIFT_PILL_BACKGROUND.light,
      height: 15,
      borderRadius: 9999,
    });
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.topLiftLabel
    );
    expect(
      flattenedStyle(screen.getByTestId('top-lift-pill-text')).color
    ).toBe(WHITE_TEXT_COLOR);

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

    // Divider and centered session volume in Card 1.
    const divider = screen.getByTestId('today-workout-divider');
    expect(flattenedStyle(divider)).toMatchObject({
      height: 1,
      alignSelf: 'stretch',
      backgroundColor: LIGHT_CARD_DIVIDER,
    });
    const volumeColumn = screen.getByTestId('hero-volume-column');
    expect(flattenedStyle(volumeColumn).alignItems).toBe('center');
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(100)
    );
    const volumeLabel = screen.getByTestId('today-volume-label');
    expect(volumeLabel).toHaveTextContent(SESSION_COMPLETE_COPY.volumeToday);
    expect(flattenedStyle(volumeLabel).color).toBe(lightPalette.inkSecondary);
    const warmupNote = screen.getByTestId('hero-volume-warmup-note');
    expect(warmupNote).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups
    );
    expect(flattenedStyle(warmupNote).color).toBe(lightPalette.inkMuted);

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
      formatWeightKgLabel(100)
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

    // Governor only on Full Battery.
    expect(screen.getByTestId('governor-card')).toBeTruthy();
    expect(screen.getByText(GOVERNOR_COPY.title)).toBeTruthy();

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
    expect(state.lifetimeBankKg).toBe(100);
    expect(state.lastSession).toMatchObject({
      addedKg: 100,
      effort: null,
      note: '',
      safeBonus: false,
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

  it('toggles feedback mute from the Launch header and persists it', async () => {
    const screen = await renderScreen('light');
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(useSessionStore.getState().feedbackMuted).toBe(false);

    await fireEvent.press(screen.getByTestId('feedback-mute-toggle'));
    expect(useSessionStore.getState().feedbackMuted).toBe(true);

    await flushLedgerPersistence();
    await screen.unmount();
    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
  });

  it.each(['light', 'dark'] as const)(
    'omits the speaker/mute toggle from the Screen 5 header in %s theme',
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
      expect(
        screen.queryByLabelText(formatMuteToggleLabel(false))
      ).toBeNull();
      expect(
        screen.queryByLabelText(formatMuteToggleLabel(true))
      ).toBeNull();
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
    expect(state.lifetimeBankKg).toBe(100);
    expect(state.workoutId).toBe('B');
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession?.workoutId).toBe('A');

    await flushLedgerPersistence();
    const stored = await loadLifetimeLedger();
    expect(stored?.sessionsBanked).toBe(1);
    expect(stored?.sessionHistory).toHaveLength(1);
    expect(stored?.lastSession?.workoutId).toBe('A');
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
      safeBonus: false,
      nextUpWorkoutId: 'B' as const,
      nextUpLabel: nextUpAfterWorkoutA,
      bankedAt: '2026-01-01T10:00:00.000Z',
    };
    resetStore({
      phase: 'banked',
      workoutId: 'B',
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

    // Re-mounting Screen 5 re-runs the open commit but must stay idempotent.
    await screen.unmount();
    const remounted = await renderScreen('light');
    expect(remounted.getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);
    expect(useSessionStore.getState().workoutId).toBe('B');
    expect(useSessionStore.getState().lastSession?.id).toBe(firstSessionId);
    await remounted.unmount();

    // Force-close right after Screen 5 opens: flush disk writes, wipe memory,
    // and hydrate as a cold app start without ever pressing Done.
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    resetStore();
    await hydrateLedgerFromStorage();

    const restored = useSessionStore.getState();
    expect(restored.sessionsBanked).toBe(1);
    expect(restored.lifetimeBankKg).toBe(100);
    expect(restored.workoutId).toBe('B');
    expect(restored.sessionHistory).toHaveLength(1);
    expect(restored.lastSession).toMatchObject({
      id: firstSessionId,
      workoutId: 'A',
      nextUpWorkoutId: 'B',
      addedKg: 100,
    });
    expect(restored.lastSession?.completedSets).toHaveLength(1);
  });

  it('randomizes the embedded affirmation per mount using the rotating pool', async () => {
    const first = await renderScreen('light');
    await bankAfterWarmup(first);
    expect(first.getByTestId('affirmation-text')).toHaveTextContent(
      DOPAMINE_SNACKS[0]
    );
    await first.unmount();

    (Math.random as jest.Mock).mockReturnValue(0.9999);
    const second = await renderScreen('light');
    expect(second.getByTestId('banked-screen')).toBeTruthy();
    expect(
      second.getByTestId('affirmation-text')
    ).toHaveTextContent(DOPAMINE_SNACKS[DOPAMINE_SNACKS.length - 1]);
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
    expect(nodeText(screen.getByTestId('top-lift-medallion-lift'))).toBe(
      squatRow.liftName.toUpperCase()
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
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeToday
    );
    expect(screen.getByTestId('hero-volume-warmup-note')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups
    );
    expect(
      flattenedStyle(screen.getByTestId('hero-volume-warmup-note')).color
    ).toBe(darkPalette.inkMuted);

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
      backgroundColor: lightPalette.selectedTint,
      borderColor: lightPalette.selectedBorder,
      borderWidth: 1,
      borderRadius: radii.pill,
    });
    expect(
      flattenedStyle(within(selectedChip).getByText(EFFORT_COPY.easy)).color
    ).toBe(SELECTED_CHIP_TEXT_COLOR.light);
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
    await flushLedgerPersistence();
    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'easy',
      note: 'Felt smooth today',
    });
    expect(useSessionStore.getState().lifetimeBankKg).toBe(100);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);

    const restarted = await renderScreen('light');
    expect(restarted.getByTestId('launch-screen')).toBeTruthy();
    expect(
      restarted.getByText(ACTIVE_SET_COPY.lastSessionBanked)
    ).toBeTruthy();
    expect(
      restarted.getByText(
        formatCarryoverSummary('easy', 'Felt smooth today')
      )
    ).toBeTruthy();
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
    expect(
      screen.getByText(
        formatProgramWorkoutPill(
          PROGRAMS['stronglifts-5x5'].name,
          'B'
        )
      )
    ).toBeTruthy();
    expect(
      screen.getByText(ACTIVE_SET_COPY.lastSessionBanked)
    ).toBeTruthy();
    expect(
      screen.getByText(
        formatCarryoverSummary('grind', 'Heavy but finished')
      )
    ).toBeTruthy();
    expect(useSessionStore.getState().sessionEffort).toBeNull();
    expect(useSessionStore.getState().sessionNote).toBe('');

    // Next session banks; Screen 5 has no carried-forward box or Last time echo.
    await bankAfterWarmup(screen);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(200)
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

  it('offers at most one capped Safe Bonus toggle on Full Battery and can remove it', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(screen.getAllByTestId('governor-toggle')).toHaveLength(1);
    expect(
      screen.getByTestId('governor-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(
      screen.getByText(GOVERNOR_COPY.explanation)
    ).toBeTruthy();

    const completedBefore = useSessionStore.getState().completedSets.length;
    await fireEvent.press(screen.getByTestId('governor-toggle'));

    expect(
      screen.getByTestId('governor-toggle').props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(useSessionStore.getState().safeBonusEnabled).toBe(true);
    expect(useSessionStore.getState().lastSession?.safeBonus).toBe(true);
    expect(screen.getByTestId('governor-active-note')).toBeTruthy();
    expect(useSessionStore.getState().completedSets).toHaveLength(
      completedBefore
    );
    expect(screen.getAllByTestId('governor-toggle')).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('governor-toggle'));
    expect(
      screen.getByTestId('governor-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(useSessionStore.getState().safeBonusEnabled).toBe(false);
    expect(useSessionStore.getState().lastSession?.safeBonus).toBe(false);
  });

  it.each(['low', 'half'] as const)(
    'never shows The Governor on %s battery sessions',
    async (battery) => {
      resetStore({ battery });
      const screen = await renderScreen('light');
      await bankAfterWarmup(screen);

      expect(screen.getByTestId('banked-screen')).toBeTruthy();
      expect(screen.queryByTestId('governor-card')).toBeNull();
      expect(screen.queryByTestId('governor-toggle')).toBeNull();

      await act(async () => {
        useSessionStore.getState().toggleSafeBonus();
      });
      expect(useSessionStore.getState().safeBonusEnabled).toBe(false);
    }
  );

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
      formatVolumeDeltaKg(920)
    );
    expect(screen.getByTestId('hero-volume-warmup-note')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups
    );
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(920)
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
    expect(state.lifetimeBankKg).toBe(920);
    expect(state.lastSession?.addedKg).toBe(920);
    expect(state.lastSession?.completedSets).toHaveLength(5);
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
      lifetimeBankKg: 1920,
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
    expect(volumeDelta).toHaveTextContent(formatVolumeDeltaKg(1920));
    expect(volumeDelta).toHaveTextContent(/,/);
    expect(screen.getByTestId('hero-volume-warmup-note')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups
    );
    const lifetimeTotal = screen.getByTestId('hero-lifetime-total');
    expect(lifetimeTotal).toHaveTextContent(formatWeightKgLabel(1920));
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
      expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      expect(
        screen.queryByText(SESSION_COMPLETE_COPY.volumeIncludesWarmups)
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

      expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      expect(
        screen.queryByText(SESSION_COMPLETE_COPY.volumeIncludesWarmups)
      ).toBeNull();
      expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
        formatVolumeDeltaKg(100)
      );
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
      formatVolumeDeltaKg(300)
    );
    expect(screen.getByTestId('hero-volume-warmup-note')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups
    );
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(40)
    );
    expect(nodeText(screen.getByTestId('top-lift-medallion-lift'))).toBe(
      squatRow.liftName.toUpperCase()
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.topLiftLabel
    );
    // 5 × 20 kg + 5 × 40 kg, counted at each set’s logged warm-up load.
    expect(useSessionStore.getState().lastSession?.addedKg).toBe(300);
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
      lifetimeBankKg: 3320,
    });

    const screen = await renderScreen('light', 360);
    const expectedRows = buildHeroLiftRows(fullBatteryWorkoutASets, 20);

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
      expect(flattenedStyle(row).flexDirection).toBe('row');
      expect(flattenedStyle(row).flexWrap).toBe('nowrap');
      expect(name.props.numberOfLines).toBe(1);
      expect(summary.props.numberOfLines).toBe(1);
      expect(flattenedStyle(summary).textAlign).toBe('right');
      expect(flattenedStyle(summary).fontVariant).toEqual(['tabular-nums']);
      expect(summary).not.toHaveTextContent('•');
      expect(summary).not.toHaveTextContent(/\n/);
    }
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(3320)
    );
    expect(screen.getByTestId('hero-volume-warmup-note')).toBeTruthy();
  });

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
    ).toBe(SELECTED_CHIP_TEXT_COLOR.dark);
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      DOPAMINE_SNACKS[0]
    );
    expect(
      flattenedStyle(screen.getByTestId('affirmation-text')).color
    ).toBe(SELECTED_CHIP_TEXT_COLOR.dark);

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
      backgroundColor: darkPalette.selectedTint,
      borderColor: darkPalette.selectedBorder,
    });
    expect(
      flattenedStyle(within(selectedChip).getByText(EFFORT_COPY.easy)).color
    ).toBe(SELECTED_CHIP_TEXT_COLOR.dark);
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
