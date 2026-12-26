import React from 'react';
import { Dimensions, processColor, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  formatEffortAccessibilityLabel,
  formatLifetimeSessionsLabel,
  formatLocalizedNumber,
  formatMuteToggleLabel,
  formatNextUpLabel,
  formatRepsWeight,
  formatSessionCompletePill,
  formatVolumeDeltaKg,
  formatWeightKgLabel,
} from '../copy/format';
import {
  DOPAMINE_SNACKS,
  EFFORT_COPY,
  HERO_SUMMARY_COPY,
} from '../copy/ledgerCopy';
import {
  PROGRESSION_COPY,
  PROGRESSION_POLICY,
} from '../copy/progressionCopy';
import { SESSION_COMPLETE_COPY } from '../copy/sessionCompleteCopy';
import { formatWeightKg } from '../copy/weight';
import { resetVaultLockFeedbackForTests } from '../feedback/vaultLockFeedback';
import {
  buildHeroLiftRows,
  buildNextUp,
  buildTodayWorkoutRows,
  computeBankedKg,
  DEFAULT_EFFORT_LEVEL,
} from '../ledger/ledgerMath';
import type { BankedSessionLog, EffortLevel } from '../ledger/ledgerMath';
import { BATTERY_META } from '../program/programEngine';
import type {
  CompletedSetRecord,
  LiftId,
} from '../program/programEngine';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
  loadLifetimeLedger,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
} from '../storage/progressionStorage';
import { useSessionStore } from '../store/sessionStore';
import type { SessionStoreState } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  radii,
  spacing,
  touchTargets,
  typography,
} from '../theme/tokens';
import type { ColorPalette, ThemeMode } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const EFFORT_LEVELS: readonly EffortLevel[] = ['easy', 'solid', 'grind'];

const AFFIRMATION_COLORS = {
  lightBackground: '#ECFDF5',
  lightBorder: '#A7F3D0',
  lightText: '#065F46',
  darkText: '#A7F3D0',
} as const;

const MEDALLION_COLORS = {
  light: {
    rim: '#B58D3D',
    background: '#ECFDF5',
    collar: '#FFFFFF',
    ink: '#047857',
    accent: '#059669',
  },
  dark: {
    rim: '#C9A24E',
    background: '#0D2820',
    collar: '#171D24',
    ink: '#34D399',
    accent: '#10B981',
  },
} as const;

const PR_PILL_BACKGROUND = {
  light: '#059669',
  dark: '#047857',
} as const;

const ROW_PR_PILL_COLORS = {
  light: {
    background: '#ECFDF5',
    border: '#A7F3D0',
    text: '#047857',
  },
  dark: {
    background: '#0D2820',
    border: '#065F46',
    text: '#34D399',
  },
} as const;

const TOP_LIFT_WEIGHT_TINT = {
  light: '#047857',
  dark: '#34D399',
} as const;

const VIEWPORT_CASES = [
  ['light', 360, 72],
  ['light', 390, 76],
  ['dark', 360, 72],
  ['dark', 390, 76],
] as const;

const WEIGHT_FONT_CASES = [
  [100, 15, 43, 53.5],
  [72.5, 13, 42.5, 53],
  [102.5, 13, 42.5, 53],
  [1000, 13, 42.5, 53],
] as const;

const RESPONSIVE_WEIGHT_CASES = VIEWPORT_CASES.flatMap(
  ([theme, viewportWidth, tokenSize]) =>
    WEIGHT_FONT_CASES.map(
      ([weightKg, fontSize, y, unitY]) =>
        [weightKg, theme, viewportWidth, tokenSize, fontSize, y, unitY] as const
    )
);

const DONE_PRESSED_BACKGROUND = {
  light: '#059669',
  dark: '#047857',
} as const;

const BRIDGE_BACKGROUND = {
  light: '#F8FAFC',
  dark: '#1B232C',
} as const;

const SELECTED_CHIP_TEXT_COLOR = {
  light: lightPalette.selectionInk,
  dark: darkPalette.selectionInk,
} as const;

const LIGHT_DIVIDER = '#E2E8F0';
const WHITE = '#FFFFFF';

let randomSpy: jest.SpiedFunction<typeof Math.random>;

function paletteFor(mode: ThemeMode): ColorPalette {
  return mode === 'light' ? lightPalette : darkPalette;
}

function mockWindowWidth(width: number) {
  jest.spyOn(Dimensions, 'get').mockReturnValue({
    width,
    height: 844,
    scale: 1,
    fontScale: 1,
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return flatten(node.props.style);
}

function flatten(style: unknown): Record<string, any> {
  return StyleSheet.flatten(style as never) as Record<string, any>;
}

function childTestIds(node: {
  children: Array<{ props: Record<string, any> } | string>;
}): string[] {
  return node.children.map((child) =>
    typeof child === 'string' ? '' : String(child.props.testID ?? '')
  );
}

function collectTestIds(node: unknown, ids: string[] = []): string[] {
  if (!node || typeof node !== 'object') {
    return ids;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectTestIds(child, ids));
    return ids;
  }
  const element = node as {
    props?: Record<string, any>;
    children?: unknown[];
  };
  if (element.props?.testID) {
    ids.push(String(element.props.testID));
  }
  if (Array.isArray(element.children)) {
    element.children.forEach((child) => collectTestIds(child, ids));
  }
  return ids;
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

function resolvedColor(value: unknown): unknown {
  if (typeof value === 'object' && value !== null && 'payload' in value) {
    return (value as { payload: unknown }).payload;
  }
  return value;
}

function firstNumber(value: unknown): number {
  return Array.isArray(value) ? Number(value[0]) : Number(value);
}

interface FiberLike {
  memoizedProps?: Record<string, any> | null;
  return: FiberLike | null;
}

function findPressableStyle(
  node: { unstable_fiber: unknown },
  testID: string
): ((state: { pressed: boolean }) => unknown) | null {
  let fiber = node.unstable_fiber as FiberLike | null;
  while (fiber) {
    const props = fiber.memoizedProps;
    if (
      props &&
      props.testID === testID &&
      typeof props.style === 'function'
    ) {
      return props.style as (state: { pressed: boolean }) => unknown;
    }
    fiber = fiber.return;
  }
  return null;
}

function workSet(
  liftId: LiftId,
  weightKg: number,
  reps = 5,
  ordinal = 1,
  targetReps?: number
): CompletedSetRecord {
  const set: CompletedSetRecord = {
    liftId,
    role: 'work',
    ordinal,
    reps,
    targetWeightKg: weightKg,
  };
  if (targetReps !== undefined) {
    set.targetReps = targetReps;
  }
  return set;
}

function warmupSet(
  liftId: LiftId,
  weightKg: number,
  reps = 5,
  ordinal = 1
): CompletedSetRecord {
  return {
    liftId,
    role: 'warmup',
    ordinal,
    reps,
    targetWeightKg: weightKg,
  };
}

function makeBankedSession(
  id: string,
  completedSets: CompletedSetRecord[],
  overrides: Partial<BankedSessionLog> = {}
): BankedSessionLog {
  return {
    id,
    programId: overrides.programId ?? 'stronglifts-5x5',
    workoutId: overrides.workoutId ?? 'A',
    battery: overrides.battery ?? 'full',
    completedSets,
    addedKg: overrides.addedKg ?? 0,
    effort: overrides.effort ?? null,
    note: overrides.note ?? '',
    safeBonus: overrides.safeBonus ?? false,
    nextUpWorkoutId: overrides.nextUpWorkoutId ?? 'B',
    nextUpLabel:
      overrides.nextUpLabel ?? buildNextUp('stronglifts-5x5', 'A').label,
    bankedAt: overrides.bankedAt ?? '2026-01-01T10:00:00.000Z',
  };
}

interface BankedStateOptions {
  completedSets: CompletedSetRecord[];
  previousSessions?: BankedSessionLog[];
  currentSession?: Partial<BankedSessionLog>;
  overrides?: Partial<SessionStoreState>;
}

function bankedState(options: BankedStateOptions): Partial<SessionStoreState> {
  const workoutId = options.currentSession?.workoutId ?? 'A';
  const nextUp = buildNextUp('stronglifts-5x5', workoutId);
  const targetWeightKg = options.overrides?.targetWeightKg ?? 20;
  const current = makeBankedSession(
    options.currentSession?.id ?? 'session-current',
    options.completedSets,
    {
      workoutId,
      nextUpWorkoutId: nextUp.workoutId,
      nextUpLabel: nextUp.label,
      addedKg: computeBankedKg(options.completedSets, targetWeightKg),
      ...options.currentSession,
    }
  );
  const sessionHistory = [...(options.previousSessions ?? []), current];
  return {
    phase: 'banked',
    programId: 'stronglifts-5x5',
    workoutId: nextUp.workoutId,
    completedSets: options.completedSets,
    sessionsBanked: sessionHistory.length,
    lifetimeBankKg: computeBankedKg(
      options.completedSets,
      targetWeightKg
    ),
    lastSession: current,
    sessionHistory,
    ...options.overrides,
  };
}

function resetStore(overrides: Partial<SessionStoreState> = {}) {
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

async function renderScreen(theme: ThemeMode = 'light') {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Screen 5 vault overhaul layout (issue #39)', () => {
  beforeEach(async () => {
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    resetStore();
    jest.clearAllMocks();
    resetVaultLockFeedbackForTests();
    randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('header and affirmation banner', () => {
    it.each(['light', 'dark'] as const)(
      'keeps the headline, drops the old subtitle and header controls, and places the single affirmation banner directly under it (%s)',
      async (theme) => {
        resetStore(bankedState({ completedSets: [workSet('squat', 70)] }));
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        const title = screen.getByTestId('session-complete-title');
        expect(title).toHaveTextContent(SESSION_COMPLETE_COPY.title);
        expect(title.props.numberOfLines).toBe(1);
        expect(flattenedStyle(title)).toMatchObject({
          color: palette.inkPrimary,
          fontSize: typography.h1.fontSize,
          fontFamily: fontFamilies.extrabold,
        });
        expect(
          screen.queryByText(SESSION_COMPLETE_COPY.subtitle)
        ).toBeNull();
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
        expect(screen.queryByTestId(/gear|settings|mute/i)).toBeNull();

        const orderedIds = collectTestIds(screen.toJSON());
        const titleIndex = orderedIds.indexOf('session-complete-title');
        expect(titleIndex).toBeGreaterThanOrEqual(0);
        expect(orderedIds.indexOf('affirmation-banner')).toBe(titleIndex + 1);

        const banner = screen.getByTestId('affirmation-banner');
        expect(screen.getAllByTestId('affirmation-banner')).toHaveLength(1);
        expect(childTestIds(banner)).toEqual([
          'affirmation-checkmark',
          'affirmation-text',
        ]);
        const checkmark = screen.getByTestId('affirmation-checkmark');
        const affirmation = screen.getByTestId('affirmation-text');
        expect(checkmark).toHaveTextContent(SESSION_COMPLETE_COPY.checkmark);
        expect(affirmation).toHaveTextContent(DOPAMINE_SNACKS[0]);

        expect(flattenedStyle(banner)).toMatchObject({
          backgroundColor:
            theme === 'light'
              ? AFFIRMATION_COLORS.lightBackground
              : palette.selectedTint,
          borderColor:
            theme === 'light'
              ? AFFIRMATION_COLORS.lightBorder
              : palette.selectedBorder,
          borderWidth: 1,
          borderRadius: 8,
          paddingHorizontal: 14,
          paddingVertical: 10,
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 4,
        });

        const textColor =
          theme === 'light'
            ? AFFIRMATION_COLORS.lightText
            : AFFIRMATION_COLORS.darkText;
        expect(flattenedStyle(affirmation)).toMatchObject({
          color: textColor,
          fontSize: 13,
          lineHeight: 18,
          fontFamily: fontFamilies.medium,
          flex: 1,
        });
        expect(flattenedStyle(checkmark)).toMatchObject({
          color: textColor,
          flexShrink: 0,
        });
      }
    );

    it('rotates affirmations from the shared pool using the seeded RNG value', async () => {
      resetStore(bankedState({ completedSets: [workSet('squat', 70)] }));
      randomSpy.mockReturnValue(0.9999);
      const screen = await renderScreen('light');

      expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
        DOPAMINE_SNACKS[DOPAMINE_SNACKS.length - 1]
      );
      expect(screen.queryByText(DOPAMINE_SNACKS[0])).toBeNull();
    });

    it('uses the rotating pool for warm-up-only sessions and ignores short warm-up reps for the missed-rep override', async () => {
      const shortWarmup = {
        ...warmupSet('squat', 40, 2, 1),
        targetReps: 5,
      };
      resetStore(bankedState({ completedSets: [shortWarmup] }));
      const screen = await renderScreen('light');

      expect(screen.getAllByTestId('affirmation-banner')).toHaveLength(1);
      expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
        DOPAMINE_SNACKS[0]
      );
      expect(screen.queryByTestId('top-lift-medallion')).toBeTruthy();
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.warmupLabel
      );
      for (const phrase of PROGRESSION_POLICY.vaultAffirmationBannedPhrases) {
        expect(screen.getByTestId('affirmation-text')).not.toHaveTextContent(
          new RegExp(escapeRegExp(phrase), 'i')
        );
      }
    });

    it('replaces the rotating quote inside the same affirmation banner with calm missed-rep copy and never stacks a separate banner', async () => {
      const missedSet = workSet('squat', 70, 4, 1, 5);
      const completedSets = [
        warmupSet('squat', 20, 5, 1),
        missedSet,
        workSet('squat', 70, 5, 2, 5),
      ];
      resetStore(bankedState({ completedSets }));
      const screen = await renderScreen('light');
      const expectedCopy =
        PROGRESSION_COPY.formatVaultMissedRepAffirmation(
          missedSet.reps,
          missedSet.targetReps ?? missedSet.reps
        );

      expect(screen.getAllByTestId(/banner/i)).toHaveLength(1);
      expect(screen.getAllByTestId('affirmation-banner')).toHaveLength(1);
      expect(screen.getAllByTestId('affirmation-text')).toHaveLength(1);
      const banner = screen.getByTestId('affirmation-banner');
      expect(
        within(banner).getByTestId('affirmation-text')
      ).toHaveTextContent(expectedCopy);
      expect(
        within(banner).getByTestId('affirmation-checkmark')
      ).toHaveTextContent(SESSION_COMPLETE_COPY.checkmark);
      expect(screen.queryByText(DOPAMINE_SNACKS[0])).toBeNull();
      expect(
        screen.queryByText(DOPAMINE_SNACKS[DOPAMINE_SNACKS.length - 1])
      ).toBeNull();
      for (const phrase of PROGRESSION_POLICY.vaultAffirmationBannedPhrases) {
        expect(expectedCopy.toLowerCase()).not.toContain(
          phrase.toLowerCase()
        );
        expect(screen.getByTestId('affirmation-text')).not.toHaveTextContent(
          new RegExp(escapeRegExp(phrase), 'i')
        );
      }
      expect(screen.queryByTestId('affirmation-strip')).toBeNull();
      expect(screen.queryByTestId('dopamine-snack-card')).toBeNull();
    });
  });

  describe("Today's workout card", () => {
    it.each(['light', 'dark'] as const)(
      "styles the Today's workout card, medallion token, detached pill, PR row pill, and inline volume label in %s theme",
      async (theme) => {
        resetStore(bankedState({ completedSets: [workSet('squat', 70)] }));
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);
        const medallion = MEDALLION_COLORS[theme];

        const card = screen.getByTestId('today-workout-card');
        expect(flattenedStyle(card)).toMatchObject({
          backgroundColor: palette.card,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: radii.card,
          padding: spacing.cardPadding,
          gap: 8,
        });
        expect(childTestIds(card)).toEqual([
          'today-workout-title',
          'today-workout-upper',
          'today-workout-divider',
          'hero-volume-column',
        ]);

        const title = screen.getByTestId('today-workout-title');
        expect(title).toHaveTextContent(
          SESSION_COMPLETE_COPY.todayWorkoutTitle
        );
        expect(flattenedStyle(title)).toMatchObject({
          fontFamily: fontFamilies.semibold,
          fontSize: 14,
          lineHeight: 20,
          color: palette.inkPrimary,
        });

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

        const stack = screen.getByTestId('top-lift-stack');
        expect(flattenedStyle(stack)).toMatchObject({
          alignItems: 'center',
          gap: 6,
        });
        expect(childTestIds(stack)).toEqual([
          'top-lift-medallion',
          'top-lift-pill',
        ]);

        const svg = screen.getByTestId('top-lift-medallion');
        expect(Number(svg.props.width)).toBe(76);
        expect(Number(svg.props.height)).toBe(76);
        expect(Number(svg.props.vbWidth)).toBe(80);
        expect(Number(svg.props.vbHeight)).toBe(80);
        expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();

        const rim = screen.getByTestId('top-lift-medallion-rim');
        expect(resolvedColor(rim.props.fill)).toBe(
          processColor(medallion.background)
        );
        expect(resolvedColor(rim.props.stroke)).toBe(
          processColor(medallion.rim)
        );
        expect(screen.queryByTestId('top-lift-medallion-ring')).toBeNull();
        for (const testID of [
          'top-lift-medallion-notches',
          'top-lift-medallion-laurel-left',
          'top-lift-medallion-laurel-right',
        ]) {
          expect(resolvedColor(screen.getByTestId(testID).props.stroke)).toBe(
            processColor(medallion.accent)
          );
        }
        for (const testID of [
          'top-lift-medallion-leaves-left',
          'top-lift-medallion-leaves-right',
          'top-lift-medallion-anchor',
        ]) {
          expect(resolvedColor(screen.getByTestId(testID).props.fill)).toBe(
            processColor(medallion.accent)
          );
        }
        const collar = screen.getByTestId('top-lift-medallion-collar');
        expect(resolvedColor(collar.props.fill)).toBe(
          processColor(medallion.collar)
        );
        expect(resolvedColor(collar.props.stroke)).toBe(
          processColor(medallion.rim)
        );
        const weightLabel = screen.getByTestId('top-lift-medallion-weight');
        expect(resolvedColor(weightLabel.props.fill)).toBe(
          processColor(medallion.ink)
        );
        expect(Number(weightLabel.props.font.fontSize)).toBe(18);
        expect(firstNumber(weightLabel.props.y)).toBe(44);
        expect(
          resolvedColor(
            screen.getByTestId('top-lift-medallion-unit').props.fill
          )
        ).toBe(processColor(medallion.ink));

        const pill = screen.getByTestId('top-lift-pill');
        const pillStyle = flattenedStyle(pill);
        expect(pillStyle.backgroundColor).toBe(PR_PILL_BACKGROUND[theme]);
        expect(pillStyle.height).toBe(18);
        expect(pillStyle.minWidth).toBeGreaterThanOrEqual(42);
        expect(pillStyle.borderRadius).toBe(9999);
        expect(pillStyle.paddingHorizontal).toBe(8);
        expect(pillStyle.alignItems).toBe('center');
        expect(pillStyle.justifyContent).toBe('center');

        const pillText = screen.getByTestId('top-lift-pill-text');
        expect(pillText).toHaveTextContent(SESSION_COMPLETE_COPY.newPrLabel);
        expect(pillText.props.numberOfLines).toBe(1);
        expect(flattenedStyle(pillText)).toMatchObject({
          color: WHITE,
          fontFamily: fontFamilies.bold,
          fontSize: 10,
          lineHeight: 12,
          letterSpacing: 0.5,
          textAlign: 'center',
          textTransform: 'uppercase',
        });

        const identity = screen.getByTestId('hero-lift-identity-squat');
        expect(flattenedStyle(identity)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 1,
        });
        expect(childTestIds(identity)).toEqual([
          'hero-lift-name-squat',
          'hero-lift-pr-pill-squat',
        ]);
        const rowPrPill = screen.getByTestId('hero-lift-pr-pill-squat');
        expect(flattenedStyle(rowPrPill)).toMatchObject({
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
        const rowPrText = screen.getByTestId('hero-lift-pr-text-squat');
        expect(rowPrText).toHaveTextContent(SESSION_COMPLETE_COPY.rowPrLabel);
        expect(flattenedStyle(rowPrText)).toMatchObject({
          color: ROW_PR_PILL_COLORS[theme].text,
          fontFamily: fontFamilies.bold,
          fontSize: 9,
          lineHeight: 9,
          fontWeight: '700',
          letterSpacing: 0.4,
          textTransform: 'uppercase',
        });
        const summary = screen.getByTestId('hero-lift-summary-squat');
        expect(flattenedStyle(summary).color).toBe(palette.inkPrimary);
        expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();

        expect(
          flattenedStyle(screen.getByTestId('today-workout-divider'))
        ).toMatchObject({
          height: 1,
          alignSelf: 'stretch',
          backgroundColor:
            theme === 'light' ? LIGHT_DIVIDER : palette.border,
        });

        const volumeColumn = screen.getByTestId('hero-volume-column');
        expect(flattenedStyle(volumeColumn)).toMatchObject({
          alignItems: 'center',
          gap: 1,
        });
        expect(childTestIds(volumeColumn)).toEqual([
          'hero-volume-delta',
          'today-volume-label',
        ]);
        const volumeLabel = screen.getByTestId('today-volume-label');
        expect(volumeLabel).toHaveTextContent(
          SESSION_COMPLETE_COPY.volumeToday
        );
        expect(volumeLabel).not.toHaveTextContent(
          SESSION_COMPLETE_COPY.volumeIncludesWarmups
        );
        expect(flattenedStyle(volumeLabel)).toMatchObject({
          fontFamily: fontFamilies.regular,
          fontSize: 13,
          lineHeight: 18,
          color: palette.inkSecondary,
          textAlign: 'center',
        });
        expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      }
    );

    it('draws the 76x76 medallion on an 80x80 viewBox with exact SVG plate geometry, colors, bottom anchor, and no lift label', async () => {
      const weightKg = 72.5;
      resetStore(bankedState({ completedSets: [workSet('squat', weightKg)] }));
      const screen = await renderScreen('light');
      const medallion = MEDALLION_COLORS.light;

      const svg = screen.getByTestId('top-lift-medallion');
      expect(Number(svg.props.width)).toBe(76);
      expect(Number(svg.props.height)).toBe(76);
      expect(Number(svg.props.vbWidth)).toBe(80);
      expect(Number(svg.props.vbHeight)).toBe(80);
      expect(collectTestIds(svg)).toEqual([
        'top-lift-medallion',
        'top-lift-medallion-rim',
        'top-lift-medallion-notches',
        'top-lift-medallion-laurel-left',
        'top-lift-medallion-laurel-right',
        'top-lift-medallion-leaves-left',
        'top-lift-medallion-leaves-right',
        'top-lift-medallion-anchor',
        'top-lift-medallion-collar',
        'top-lift-medallion-weight',
        'top-lift-medallion-unit',
      ]);
      expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
      expect(screen.queryByTestId('top-lift-medallion-ring')).toBeNull();

      const rim = screen.getByTestId('top-lift-medallion-rim');
      expect(Number(rim.props.cx)).toBe(40);
      expect(Number(rim.props.cy)).toBe(40);
      expect(Number(rim.props.r)).toBe(38);
      expect(resolvedColor(rim.props.fill)).toBe(
        processColor(medallion.background)
      );
      expect(resolvedColor(rim.props.stroke)).toBe(
        processColor(medallion.rim)
      );
      expect(Number(rim.props.strokeWidth)).toBe(3);

      const notches = screen.getByTestId('top-lift-medallion-notches');
      expect(Number(notches.props.cx)).toBe(40);
      expect(Number(notches.props.cy)).toBe(40);
      expect(Number(notches.props.r)).toBe(34.5);
      expect(resolvedColor(notches.props.stroke)).toBe(
        processColor(medallion.accent)
      );
      expect(Number(notches.props.strokeWidth)).toBe(1.5);
      expect(
        (notches.props.strokeDasharray as Array<string | number>).map(
          Number
        )
      ).toEqual([2.5, 3.5]);
      expect(Number(notches.props.opacity)).toBe(0.35);

      const leftLaurel = screen.getByTestId(
        'top-lift-medallion-laurel-left'
      );
      expect(leftLaurel.props.d).toBe(
        'M 28.5 65.8 A 28.2 28.2 0 0 1 21.1 19.0'
      );
      expect([null, 'none']).toContain(leftLaurel.props.fill);
      expect(resolvedColor(leftLaurel.props.stroke)).toBe(
        processColor(medallion.accent)
      );
      expect(Number(leftLaurel.props.strokeWidth)).toBe(1.3);
      expect(Number(leftLaurel.props.strokeLinecap)).toBe(1);

      const rightLaurel = screen.getByTestId(
        'top-lift-medallion-laurel-right'
      );
      expect(rightLaurel.props.d).toBe(
        'M 51.5 65.8 A 28.2 28.2 0 0 0 58.9 19.0'
      );
      expect([null, 'none']).toContain(rightLaurel.props.fill);
      expect(resolvedColor(rightLaurel.props.stroke)).toBe(
        processColor(medallion.accent)
      );
      expect(Number(rightLaurel.props.strokeWidth)).toBe(1.3);
      expect(Number(rightLaurel.props.strokeLinecap)).toBe(1);

      expect(
        screen.getByTestId('top-lift-medallion-leaves-left').props.d
      ).toBe(
        'M 22.6 62.2 Q 22.8 57.2 19.2 53.7 Q 16.8 59.6 22.6 62.2 Z M 22.6 62.2 Q 18.7 57.2 13.5 60.9 Q 17.8 63.6 22.6 62.2 Z M 16.6 55.8 Q 18.3 51.0 16.0 46.6 Q 11.9 51.5 16.6 55.8 Z M 16.6 55.8 Q 14.4 49.8 8.4 51.7 Q 11.6 55.6 16.6 55.8 Z M 12.9 47.8 Q 15.9 43.8 15.1 38.8 Q 9.7 42.2 12.9 47.8 Z M 12.9 47.8 Q 12.6 41.4 6.3 41.4 Q 8.2 46.0 12.9 47.8 Z M 11.8 39.0 Q 16.0 36.2 16.7 31.2 Q 10.5 32.8 11.8 39.0 Z M 11.8 39.0 Q 13.5 32.9 7.5 30.9 Q 7.9 35.9 11.8 39.0 Z M 13.5 30.4 Q 18.3 28.9 20.5 24.4 Q 14.2 24.0 13.5 30.4 Z M 13.5 30.4 Q 17.0 25.1 11.9 21.3 Q 10.7 26.2 13.5 30.4 Z M 17.8 22.6 Q 22.8 22.8 26.3 19.2 Q 20.4 16.8 17.8 22.6 Z M 17.8 22.6 Q 22.8 18.7 19.1 13.5 Q 16.4 17.8 17.8 22.6 Z'
      );
      expect(
        screen.getByTestId('top-lift-medallion-leaves-right').props.d
      ).toBe(
        'M 57.4 62.2 Q 57.2 57.2 60.8 53.7 Q 63.2 59.6 57.4 62.2 Z M 57.4 62.2 Q 61.3 57.2 66.5 60.9 Q 62.2 63.6 57.4 62.2 Z M 63.4 55.8 Q 61.7 51.0 64.0 46.6 Q 68.1 51.5 63.4 55.8 Z M 63.4 55.8 Q 65.6 49.8 71.6 51.7 Q 68.4 55.6 63.4 55.8 Z M 67.1 47.8 Q 64.1 43.8 64.9 38.8 Q 70.3 42.2 67.1 47.8 Z M 67.1 47.8 Q 67.4 41.4 73.7 41.4 Q 71.8 46.0 67.1 47.8 Z M 68.2 39.0 Q 64.0 36.2 63.3 31.2 Q 69.5 32.8 68.2 39.0 Z M 68.2 39.0 Q 66.5 32.9 72.5 30.9 Q 72.1 35.9 68.2 39.0 Z M 66.5 30.4 Q 61.7 28.9 59.5 24.4 Q 65.8 24.0 66.5 30.4 Z M 66.5 30.4 Q 63.0 25.1 68.1 21.3 Q 69.3 26.2 66.5 30.4 Z M 62.2 22.6 Q 57.2 22.8 53.7 19.2 Q 59.6 16.8 62.2 22.6 Z M 62.2 22.6 Q 57.2 18.7 60.9 13.5 Q 63.6 17.8 62.2 22.6 Z'
      );
      for (const testID of [
        'top-lift-medallion-leaves-left',
        'top-lift-medallion-leaves-right',
      ]) {
        const leaves = screen.getByTestId(testID);
        expect(resolvedColor(leaves.props.fill)).toBe(
          processColor(medallion.accent)
        );
      }

      const anchor = screen.getByTestId('top-lift-medallion-anchor');
      expect(Number(anchor.props.cx)).toBe(40);
      expect(Number(anchor.props.cy)).toBe(66.2);
      expect(Number(anchor.props.r)).toBe(1.5);
      expect(resolvedColor(anchor.props.fill)).toBe(
        processColor(medallion.accent)
      );

      const collar = screen.getByTestId('top-lift-medallion-collar');
      expect(Number(collar.props.cx)).toBe(40);
      expect(Number(collar.props.cy)).toBe(40);
      expect(Number(collar.props.r)).toBe(19);
      expect(resolvedColor(collar.props.fill)).toBe(
        processColor(medallion.collar)
      );
      expect(resolvedColor(collar.props.stroke)).toBe(
        processColor(medallion.rim)
      );
      expect(Number(collar.props.strokeWidth)).toBe(1.2);

      const weightLabel = screen.getByTestId('top-lift-medallion-weight');
      expect(nodeText(weightLabel)).toBe(formatWeightKg(weightKg));
      expect(weightLabel.props.font).toMatchObject({
        fontFamily: fontFamilies.extrabold,
        fontWeight: '800',
        textAnchor: 'middle',
      });
      expect(Number(weightLabel.props.font.fontSize)).toBe(13);
      expect(Number(weightLabel.props.font.letterSpacing)).toBe(-0.3);
      expect(resolvedColor(weightLabel.props.fill)).toBe(
        processColor(medallion.ink)
      );
      expect(firstNumber(weightLabel.props.x)).toBe(40);
      expect(firstNumber(weightLabel.props.y)).toBe(42.5);

      const unitLabel = screen.getByTestId('top-lift-medallion-unit');
      expect(nodeText(unitLabel)).toBe(
        HERO_SUMMARY_COPY.weightUnit.toUpperCase()
      );
      expect(unitLabel.props.font).toMatchObject({
        fontFamily: fontFamilies.bold,
        fontWeight: '700',
        textAnchor: 'middle',
      });
      expect(Number(unitLabel.props.font.fontSize)).toBe(7.5);
      expect(Number(unitLabel.props.font.letterSpacing)).toBe(0.4);
      expect(resolvedColor(unitLabel.props.fill)).toBe(
        processColor(medallion.ink)
      );
      expect(firstNumber(unitLabel.props.x)).toBe(40);
      expect(firstNumber(unitLabel.props.y)).toBe(53);
    });

    it('picks the highest working weight across lifts for the medallion and renders first-logged PR rows beside it', async () => {
      const completedSets = [
        workSet('squat', 70),
        workSet('bench-press', 50),
        workSet('barbell-row', 60),
      ];
      resetStore(bankedState({ completedSets }));
      const screen = await renderScreen('light');

      expect(
        nodeText(screen.getByTestId('top-lift-medallion-weight'))
      ).toBe(formatWeightKg(70));
      expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.newPrLabel
      );

      expect(
        childTestIds(screen.getByTestId('today-workout-upper'))
      ).toEqual(['top-lift-stack', 'hero-session-summary']);
      const list = screen.getByTestId('hero-session-summary');
      expect(childTestIds(list)).toEqual([
        'hero-lift-row-squat',
        'hero-lift-row-bench-press',
        'hero-lift-row-barbell-row',
      ]);
      expect(flattenedStyle(list)).toMatchObject({
        flex: 1,
        justifyContent: 'center',
        gap: 6,
      });

      const expectedRows = buildTodayWorkoutRows(completedSets, 20);
      expect(expectedRows.map((row) => row.liftId)).toEqual([
        'squat',
        'bench-press',
        'barbell-row',
      ]);
      for (const row of expectedRows) {
        expect(row.isPersonalRecord).toBe(true);
        const workWeightKg = row.workWeightKg;
        expect(workWeightKg).not.toBeNull();
        if (workWeightKg === null) {
          throw new Error('Expected a work-set weight for a PR row');
        }
        expect(row.weightLabel).toBe(
          `${formatWeightKg(workWeightKg)} ${HERO_SUMMARY_COPY.weightUnit}`
        );
        expect(`${row.summaryPrefix}${row.weightLabel}`).toBe(row.summary);
        const rowNode = screen.getByTestId(
          `hero-lift-row-${row.liftId}`
        );
        expect(flattenedStyle(rowNode)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'nowrap',
          gap: 8,
        });
        expect(childTestIds(rowNode)).toEqual([
          `hero-lift-identity-${row.liftId}`,
          `hero-lift-summary-${row.liftId}`,
        ]);
        const identity = screen.getByTestId(
          `hero-lift-identity-${row.liftId}`
        );
        expect(flattenedStyle(identity)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 1,
        });
        expect(childTestIds(identity)).toEqual([
          `hero-lift-name-${row.liftId}`,
          `hero-lift-pr-pill-${row.liftId}`,
        ]);
        expect(
          screen.getByTestId(`hero-lift-pr-text-${row.liftId}`)
        ).toHaveTextContent(SESSION_COMPLETE_COPY.rowPrLabel);
        const name = screen.getByTestId(
          `hero-lift-name-${row.liftId}`
        );
        const summary = screen.getByTestId(
          `hero-lift-summary-${row.liftId}`
        );
        expect(name).toHaveTextContent(row.liftName);
        expect(summary).toHaveTextContent(row.summary);
        expect(nodeText(summary)).toBe(row.summary);
        expect(name.props.numberOfLines).toBe(1);
        expect(summary.props.numberOfLines).toBe(1);
        expect(flattenedStyle(name)).toMatchObject({
          color: lightPalette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: typography['body-md'].fontSize,
          lineHeight: typography['body-md'].lineHeight,
        });
        expect(flattenedStyle(summary)).toMatchObject({
          color: lightPalette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          textAlign: 'right',
          fontVariant: ['tabular-nums'],
          fontSize: typography['body-md'].fontSize,
          lineHeight: typography['body-md'].lineHeight,
        });
        expect(
          screen.queryByTestId(`hero-lift-weight-${row.liftId}`)
        ).toBeNull();
      }
    });

    it.each(VIEWPORT_CASES)(
      'centers a single warm-up-only row, shows the WARM-UP pill, and keeps volume copy inline (%s theme, %ipx viewport)',
      async (theme, viewportWidth, expectedTokenSize) => {
        mockWindowWidth(viewportWidth);
        const completedSets = [
          warmupSet('squat', 20, 5, 1),
          warmupSet('squat', 40, 5, 2),
          warmupSet('squat', 50, 3, 3),
        ];
        const previous = makeBankedSession(
          'session-prev',
          [workSet('squat', 100)],
          { workoutId: 'B' }
        );
        resetStore(
          bankedState({ completedSets, previousSessions: [previous] })
        );
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);
        const narrow = viewportWidth <= 360;

        const upper = screen.getByTestId('today-workout-upper');
        expect(flattenedStyle(upper)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          gap: narrow ? 12 : 14,
        });
        const list = screen.getByTestId('hero-session-summary');
        expect(flattenedStyle(list)).toMatchObject({
          flex: 1,
          justifyContent: 'center',
          gap: 6,
        });
        expect(childTestIds(list)).toEqual(['hero-lift-row-squat']);

        const svg = screen.getByTestId('top-lift-medallion');
        expect(Number(svg.props.width)).toBe(expectedTokenSize);
        expect(Number(svg.props.height)).toBe(expectedTokenSize);
        expect(Number(svg.props.vbWidth)).toBe(80);
        expect(Number(svg.props.vbHeight)).toBe(80);
        expect(
          nodeText(screen.getByTestId('top-lift-medallion-weight'))
        ).toBe(formatWeightKg(50));
        expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
        expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
          SESSION_COMPLETE_COPY.warmupLabel
        );
        expect(
          screen.queryByText(SESSION_COMPLETE_COPY.newPrLabel)
        ).toBeNull();
        expect(
          screen.queryByText(SESSION_COMPLETE_COPY.topLiftLabel)
        ).toBeNull();

        const rowNode = screen.getByTestId('hero-lift-row-squat');
        expect(flattenedStyle(rowNode)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: narrow ? 6 : 8,
        });
        expect(childTestIds(rowNode)).toEqual([
          'hero-lift-identity-squat',
          'hero-lift-summary-squat',
        ]);
        const identity = screen.getByTestId('hero-lift-identity-squat');
        expect(childTestIds(identity)).toEqual(['hero-lift-name-squat']);
        expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
        expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();

        const [warmupRow] = buildTodayWorkoutRows(completedSets, 20);
        expect(warmupRow.isPersonalRecord).toBe(false);
        expect(warmupRow.weightLabel).toBeNull();
        const name = screen.getByTestId('hero-lift-name-squat');
        expect(name).toHaveTextContent(warmupRow.liftName);
        const summary = screen.getByTestId('hero-lift-summary-squat');
        expect(summary).toHaveTextContent(warmupRow.summary);
        expect(nodeText(summary)).toBe(warmupRow.summary);
        expect(summary).not.toHaveTextContent(
          new RegExp(escapeRegExp(HERO_SUMMARY_COPY.atSeparator.trim()))
        );
        expect(flattenedStyle(name)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: narrow ? 13 : typography['body-md'].fontSize,
          lineHeight: narrow ? 18 : typography['body-md'].lineHeight,
        });
        expect(flattenedStyle(summary)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: narrow ? 13 : typography['body-md'].fontSize,
          lineHeight: narrow ? 18 : typography['body-md'].lineHeight,
        });

        const volumeColumn = screen.getByTestId('hero-volume-column');
        expect(flattenedStyle(volumeColumn)).toMatchObject({
          alignItems: 'center',
          gap: 1,
        });
        expect(childTestIds(volumeColumn)).toEqual([
          'hero-volume-delta',
          'today-volume-label',
        ]);
        const volumeLabel = screen.getByTestId('today-volume-label');
        expect(volumeLabel).toHaveTextContent(
          SESSION_COMPLETE_COPY.volumeTodayWithWarmups
        );
        expect(flattenedStyle(volumeLabel)).toMatchObject({
          fontFamily: fontFamilies.regular,
          fontSize: 13,
          lineHeight: 18,
          color: palette.inkSecondary,
          textAlign: 'center',
        });
        expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      }
    );

    it.each(VIEWPORT_CASES)(
      'renders a single-lift TOP LIFT with an emerald-tinted weight and no inline PR pill (%s theme, %ipx viewport)',
      async (theme, viewportWidth, expectedTokenSize) => {
        mockWindowWidth(viewportWidth);
        const completedSets = [workSet('squat', 70)];
        const previous = makeBankedSession(
          'session-prev',
          [workSet('squat', 70)],
          { workoutId: 'B' }
        );
        resetStore(
          bankedState({ completedSets, previousSessions: [previous] })
        );
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);
        const narrow = viewportWidth <= 360;

        const svg = screen.getByTestId('top-lift-medallion');
        expect(Number(svg.props.width)).toBe(expectedTokenSize);
        expect(Number(svg.props.height)).toBe(expectedTokenSize);
        expect(Number(svg.props.vbWidth)).toBe(80);
        expect(Number(svg.props.vbHeight)).toBe(80);
        expect(
          nodeText(screen.getByTestId('top-lift-medallion-weight'))
        ).toBe(formatWeightKg(70));
        expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
        expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
          SESSION_COMPLETE_COPY.topLiftLabel
        );
        expect(
          screen.queryByText(SESSION_COMPLETE_COPY.newPrLabel)
        ).toBeNull();
        expect(
          screen.queryByText(SESSION_COMPLETE_COPY.warmupLabel)
        ).toBeNull();

        const upper = screen.getByTestId('today-workout-upper');
        expect(flattenedStyle(upper)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          gap: narrow ? 12 : 14,
        });
        const rowNode = screen.getByTestId('hero-lift-row-squat');
        expect(flattenedStyle(rowNode)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: narrow ? 6 : 8,
        });
        expect(childTestIds(rowNode)).toEqual([
          'hero-lift-identity-squat',
          'hero-lift-summary-squat',
        ]);
        const identity = screen.getByTestId('hero-lift-identity-squat');
        expect(flattenedStyle(identity)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 1,
        });
        expect(childTestIds(identity)).toEqual(['hero-lift-name-squat']);
        expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();

        const [expectedRow] = buildTodayWorkoutRows(
          completedSets,
          20,
          [previous]
        );
        expect(expectedRow.isPersonalRecord).toBe(false);
        expect(expectedRow.weightLabel).toBe(
          `${formatWeightKg(70)} ${HERO_SUMMARY_COPY.weightUnit}`
        );
        const name = screen.getByTestId('hero-lift-name-squat');
        const summary = screen.getByTestId('hero-lift-summary-squat');
        expect(name).toHaveTextContent(expectedRow.liftName);
        expect(summary).toHaveTextContent(expectedRow.summary);
        expect(nodeText(summary)).toBe(expectedRow.summary);
        expect(flattenedStyle(name)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: narrow ? 13 : typography['body-md'].fontSize,
          lineHeight: narrow ? 18 : typography['body-md'].lineHeight,
        });
        expect(flattenedStyle(summary)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          textAlign: 'right',
          fontVariant: ['tabular-nums'],
          fontSize: narrow ? 13 : typography['body-md'].fontSize,
          lineHeight: narrow ? 18 : typography['body-md'].lineHeight,
        });
        const tintedWeight = screen.getByTestId('hero-lift-weight-squat');
        expect(nodeText(tintedWeight)).toBe(expectedRow.weightLabel);
        expect(flattenedStyle(tintedWeight)).toMatchObject({
          color: TOP_LIFT_WEIGHT_TINT[theme],
          fontFamily: fontFamilies.semibold,
          fontWeight: '600',
        });
      }
    );

    it.each(VIEWPORT_CASES)(
      'tints every tied TOP LIFT max weight and renders no inline PR pills (%s theme, %ipx viewport)',
      async (theme, viewportWidth) => {
        mockWindowWidth(viewportWidth);
        const completedSets = [
          workSet('bench-press', 20),
          workSet('barbell-row', 20),
        ];
        const previous = makeBankedSession(
          'session-prev',
          [workSet('bench-press', 20), workSet('barbell-row', 20)],
          { workoutId: 'B' }
        );
        resetStore(
          bankedState({ completedSets, previousSessions: [previous] })
        );
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        expect(
          nodeText(screen.getByTestId('top-lift-medallion-weight'))
        ).toBe(formatWeightKg(20));
        expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
          SESSION_COMPLETE_COPY.topLiftLabel
        );
        expect(
          screen.queryByText(SESSION_COMPLETE_COPY.newPrLabel)
        ).toBeNull();
        expect(screen.queryAllByTestId(/hero-lift-pr-pill-/)).toHaveLength(0);

        const expectedRows = buildTodayWorkoutRows(
          completedSets,
          20,
          [previous]
        );
        expect(expectedRows.map((row) => row.liftId)).toEqual([
          'bench-press',
          'barbell-row',
        ]);
        for (const row of expectedRows) {
          expect(row.isPersonalRecord).toBe(false);
          expect(row.weightLabel).toBe(
            `${formatWeightKg(20)} ${HERO_SUMMARY_COPY.weightUnit}`
          );
          const rowNode = screen.getByTestId(`hero-lift-row-${row.liftId}`);
          expect(childTestIds(rowNode)).toEqual([
            `hero-lift-identity-${row.liftId}`,
            `hero-lift-summary-${row.liftId}`,
          ]);
          expect(
            childTestIds(
              screen.getByTestId(`hero-lift-identity-${row.liftId}`)
            )
          ).toEqual([`hero-lift-name-${row.liftId}`]);
          const summary = screen.getByTestId(
            `hero-lift-summary-${row.liftId}`
          );
          expect(summary).toHaveTextContent(row.summary);
          expect(nodeText(summary)).toBe(row.summary);
          expect(flattenedStyle(summary).color).toBe(palette.inkPrimary);
          const tintedWeight = screen.getByTestId(
            `hero-lift-weight-${row.liftId}`
          );
          expect(nodeText(tintedWeight)).toBe(row.weightLabel);
          expect(flattenedStyle(tintedWeight)).toMatchObject({
            color: TOP_LIFT_WEIGHT_TINT[theme],
            fontFamily: fontFamilies.semibold,
            fontWeight: '600',
          });
        }
      }
    );

    it.each(['light', 'dark'] as const)(
      'tints only the row matching the TOP LIFT weight in %s theme',
      async (theme) => {
        mockWindowWidth(390);
        const completedSets = [
          workSet('squat', 70),
          workSet('bench-press', 30),
        ];
        const previous = makeBankedSession(
          'session-prev',
          [workSet('squat', 80), workSet('bench-press', 40)],
          { workoutId: 'B' }
        );
        resetStore(
          bankedState({ completedSets, previousSessions: [previous] })
        );
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        expect(
          nodeText(screen.getByTestId('top-lift-medallion-weight'))
        ).toBe(formatWeightKg(70));
        expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
          SESSION_COMPLETE_COPY.topLiftLabel
        );
        expect(screen.getByTestId('hero-lift-weight-squat')).toHaveTextContent(
          `${formatWeightKg(70)} ${HERO_SUMMARY_COPY.weightUnit}`
        );
        expect(
          screen.queryByTestId('hero-lift-weight-bench-press')
        ).toBeNull();
        const expectedRows = buildTodayWorkoutRows(
          completedSets,
          20,
          [previous]
        );
        const benchRow = expectedRows[1];
        const benchSummary = screen.getByTestId(
          'hero-lift-summary-bench-press'
        );
        expect(benchSummary).toHaveTextContent(benchRow.summary);
        expect(nodeText(benchSummary)).toBe(benchRow.summary);
        expect(flattenedStyle(benchSummary).color).toBe(palette.inkPrimary);
      }
    );

    it.each(VIEWPORT_CASES)(
      'awards NEW PR to the lighter PR lift while a heavier non-PR squat stays neutral (%s theme, %ipx viewport)',
      async (theme, viewportWidth) => {
        mockWindowWidth(viewportWidth);
        const completedSets = [
          workSet('squat', 70),
          workSet('bench-press', 50),
        ];
        const previous = makeBankedSession(
          'session-prev',
          [workSet('squat', 70), workSet('bench-press', 45)],
          { workoutId: 'B' }
        );
        resetStore(
          bankedState({ completedSets, previousSessions: [previous] })
        );
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        expect(
          nodeText(screen.getByTestId('top-lift-medallion-weight'))
        ).toBe(formatWeightKg(50));
        expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
          SESSION_COMPLETE_COPY.newPrLabel
        );

        const expectedRows = buildTodayWorkoutRows(
          completedSets,
          20,
          [previous]
        );
        expect(
          expectedRows.map(({ liftId, isPersonalRecord }) => ({
            liftId,
            isPersonalRecord,
          }))
        ).toEqual([
          { liftId: 'squat', isPersonalRecord: false },
          { liftId: 'bench-press', isPersonalRecord: true },
        ]);

        const squatIdentity = screen.getByTestId('hero-lift-identity-squat');
        expect(childTestIds(squatIdentity)).toEqual(['hero-lift-name-squat']);
        expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
        expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
        const squatSummary = screen.getByTestId('hero-lift-summary-squat');
        expect(squatSummary).toHaveTextContent(expectedRows[0].summary);
        expect(nodeText(squatSummary)).toBe(expectedRows[0].summary);
        expect(flattenedStyle(squatSummary).color).toBe(palette.inkPrimary);

        const benchIdentity = screen.getByTestId(
          'hero-lift-identity-bench-press'
        );
        expect(childTestIds(benchIdentity)).toEqual([
          'hero-lift-name-bench-press',
          'hero-lift-pr-pill-bench-press',
        ]);
        const benchPill = screen.getByTestId(
          'hero-lift-pr-pill-bench-press'
        );
        expect(flattenedStyle(benchPill)).toMatchObject({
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
        const benchPillText = screen.getByTestId(
          'hero-lift-pr-text-bench-press'
        );
        expect(benchPillText).toHaveTextContent(
          SESSION_COMPLETE_COPY.rowPrLabel
        );
        expect(flattenedStyle(benchPillText)).toMatchObject({
          color: ROW_PR_PILL_COLORS[theme].text,
          fontFamily: fontFamilies.bold,
          fontSize: 9,
          lineHeight: 9,
          fontWeight: '700',
          letterSpacing: 0.4,
          textTransform: 'uppercase',
        });
        const benchSummary = screen.getByTestId(
          'hero-lift-summary-bench-press'
        );
        expect(benchSummary).toHaveTextContent(expectedRows[1].summary);
        expect(nodeText(benchSummary)).toBe(expectedRows[1].summary);
        expect(flattenedStyle(benchSummary).color).toBe(palette.inkPrimary);
        expect(
          screen.queryByTestId('hero-lift-weight-bench-press')
        ).toBeNull();
      }
    );

    it.each(VIEWPORT_CASES)(
      'renders PR pills on multiple PR rows including a long overhead-press name with missed reps (%s theme, %ipx viewport)',
      async (theme, viewportWidth, expectedTokenSize) => {
        mockWindowWidth(viewportWidth);
        const completedSets = [
          workSet('squat', 60, 5, 1, 5),
          workSet('overhead-press', 70, 5, 1, 5),
          workSet('overhead-press', 70, 5, 2, 5),
          workSet('overhead-press', 70, 4, 3, 5),
          workSet('barbell-row', 40, 5, 1, 5),
        ];
        resetStore(bankedState({ completedSets }));
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);
        const narrow = viewportWidth <= 360;
        const expectedRows = buildTodayWorkoutRows(completedSets, 20, []);
        expect(expectedRows.every((row) => row.isPersonalRecord)).toBe(true);

        const svg = screen.getByTestId('top-lift-medallion');
        expect(Number(svg.props.width)).toBe(expectedTokenSize);
        expect(Number(svg.props.height)).toBe(expectedTokenSize);
        expect(
          nodeText(screen.getByTestId('top-lift-medallion-weight'))
        ).toBe(formatWeightKg(70));
        expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
          SESSION_COMPLETE_COPY.newPrLabel
        );

        const list = screen.getByTestId('hero-session-summary');
        expect(childTestIds(list)).toEqual([
          'hero-lift-row-squat',
          'hero-lift-row-overhead-press',
          'hero-lift-row-barbell-row',
        ]);
        const expectedTextStyle = {
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: narrow ? 13 : typography['body-md'].fontSize,
          lineHeight: narrow ? 18 : typography['body-md'].lineHeight,
        };
        for (const row of expectedRows) {
          const rowNode = screen.getByTestId(`hero-lift-row-${row.liftId}`);
          expect(flattenedStyle(rowNode)).toMatchObject({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: narrow ? 6 : 8,
          });
          expect(childTestIds(rowNode)).toEqual([
            `hero-lift-identity-${row.liftId}`,
            `hero-lift-summary-${row.liftId}`,
          ]);
          const identity = screen.getByTestId(
            `hero-lift-identity-${row.liftId}`
          );
          expect(flattenedStyle(identity)).toMatchObject({
            flexDirection: 'row',
            alignItems: 'center',
            flexShrink: 1,
          });
          expect(childTestIds(identity)).toEqual([
            `hero-lift-name-${row.liftId}`,
            `hero-lift-pr-pill-${row.liftId}`,
          ]);
          const name = screen.getByTestId(`hero-lift-name-${row.liftId}`);
          const summary = screen.getByTestId(
            `hero-lift-summary-${row.liftId}`
          );
          expect(name).toHaveTextContent(row.liftName);
          expect(name.props.numberOfLines).toBe(1);
          expect(flattenedStyle(name)).toMatchObject(expectedTextStyle);
          expect(summary).toHaveTextContent(row.summary);
          expect(nodeText(summary)).toBe(row.summary);
          expect(summary.props.numberOfLines).toBe(1);
          expect(flattenedStyle(summary)).toMatchObject({
            ...expectedTextStyle,
            textAlign: 'right',
            fontVariant: ['tabular-nums'],
          });
          expect(
            screen.getByTestId(`hero-lift-pr-text-${row.liftId}`)
          ).toHaveTextContent(SESSION_COMPLETE_COPY.rowPrLabel);
          expect(
            screen.queryByTestId(`hero-lift-weight-${row.liftId}`)
          ).toBeNull();
        }

        const overheadRow = expectedRows[1];
        const expectedOverheadSummary = `5${HERO_SUMMARY_COPY.repsSeparator}5${HERO_SUMMARY_COPY.repsSeparator}4${HERO_SUMMARY_COPY.atSeparator}${formatWeightKg(70)} ${HERO_SUMMARY_COPY.weightUnit}`;
        expect(overheadRow.summary).toBe(expectedOverheadSummary);
        expect(
          screen.getByTestId('hero-lift-summary-overhead-press')
        ).toHaveTextContent(expectedOverheadSummary);
      }
    );

    it.each([
      ['an equal', 70, SESSION_COMPLETE_COPY.topLiftLabel],
      ['a lighter', 65, SESSION_COMPLETE_COPY.newPrLabel],
      ['a heavier', 75, SESSION_COMPLETE_COPY.topLiftLabel],
    ] as const)(
      "compares today's 70 kg top work set against %s previous best (%i kg) for the pill",
      async (_label, previousBestKg, expectedPill) => {
        const previous = makeBankedSession(
          'session-prev',
          [workSet('squat', previousBestKg)],
          { workoutId: 'B' }
        );
        resetStore(
          bankedState({
            completedSets: [workSet('squat', 70)],
            previousSessions: [previous],
          })
        );
        const screen = await renderScreen('light');

        expect(
          nodeText(screen.getByTestId('top-lift-medallion-weight'))
        ).toBe(formatWeightKg(70));
        expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
        expect(
          screen.getByTestId('top-lift-pill-text')
        ).toHaveTextContent(expectedPill);

        const isPersonalRecord =
          expectedPill === SESSION_COMPLETE_COPY.newPrLabel;
        const identity = screen.getByTestId('hero-lift-identity-squat');
        const summary = screen.getByTestId('hero-lift-summary-squat');
        if (isPersonalRecord) {
          expect(childTestIds(identity)).toEqual([
            'hero-lift-name-squat',
            'hero-lift-pr-pill-squat',
          ]);
          expect(
            screen.getByTestId('hero-lift-pr-text-squat')
          ).toHaveTextContent(SESSION_COMPLETE_COPY.rowPrLabel);
          expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
          expect(flattenedStyle(summary).color).toBe(
            lightPalette.inkPrimary
          );
        } else {
          expect(childTestIds(identity)).toEqual(['hero-lift-name-squat']);
          expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
          const weight = screen.getByTestId('hero-lift-weight-squat');
          expect(nodeText(weight)).toBe(
            `${formatWeightKg(70)} ${HERO_SUMMARY_COPY.weightUnit}`
          );
          expect(flattenedStyle(weight)).toMatchObject({
            color: TOP_LIFT_WEIGHT_TINT.light,
            fontFamily: fontFamilies.semibold,
            fontWeight: '600',
          });
          expect(flattenedStyle(summary).color).toBe(
            lightPalette.inkPrimary
          );
        }
      }
    );

    it('marks a heavier working target override as a NEW PR over the previous saved best', async () => {
      const targetOverrideSets: CompletedSetRecord[] = [
        { liftId: 'squat', role: 'work', ordinal: 1, reps: 5 },
      ];
      const previous = makeBankedSession(
        'session-prev',
        [workSet('squat', 70)],
        { workoutId: 'B' }
      );
      resetStore(
        bankedState({
          completedSets: targetOverrideSets,
          previousSessions: [previous],
          overrides: { targetWeightKg: 75 },
        })
      );
      const screen = await renderScreen('light');

      expect(
        nodeText(screen.getByTestId('top-lift-medallion-weight'))
      ).toBe(formatWeightKg(75));
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.newPrLabel
      );
      expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
      expect(
        childTestIds(screen.getByTestId('hero-lift-identity-squat'))
      ).toEqual(['hero-lift-name-squat', 'hero-lift-pr-pill-squat']);
      expect(
        screen.getByTestId('hero-lift-pr-text-squat')
      ).toHaveTextContent(SESSION_COMPLETE_COPY.rowPrLabel);
      expect(screen.queryByTestId('hero-lift-weight-squat')).toBeNull();
    });

    it('ignores warm-up loads for top-lift and PR decisions while comparing against the previous work-set best', async () => {
      const completedSets = [
        warmupSet('squat', 100, 5, 1),
        workSet('squat', 70),
        warmupSet('bench-press', 90, 5, 1),
        workSet('bench-press', 50),
      ];
      const previous = makeBankedSession(
        'session-prev',
        [warmupSet('squat', 120, 5, 1), workSet('squat', 65)],
        { workoutId: 'B' }
      );
      resetStore(
        bankedState({ completedSets, previousSessions: [previous] })
      );
      const screen = await renderScreen('light');

      expect(
        nodeText(screen.getByTestId('top-lift-medallion-weight'))
      ).toBe(formatWeightKg(70));
      expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
      expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
        SESSION_COMPLETE_COPY.newPrLabel
      );

      const expectedRows = buildTodayWorkoutRows(
        completedSets,
        20,
        [previous]
      );
      expect(expectedRows.every((row) => row.isPersonalRecord)).toBe(true);
      for (const row of expectedRows) {
        const identity = screen.getByTestId(
          `hero-lift-identity-${row.liftId}`
        );
        expect(childTestIds(identity)).toEqual([
          `hero-lift-name-${row.liftId}`,
          `hero-lift-pr-pill-${row.liftId}`,
        ]);
        expect(
          screen.getByTestId(`hero-lift-pr-text-${row.liftId}`)
        ).toHaveTextContent(SESSION_COMPLETE_COPY.rowPrLabel);
        const name = screen.getByTestId(`hero-lift-name-${row.liftId}`);
        const summary = screen.getByTestId(
          `hero-lift-summary-${row.liftId}`
        );
        expect(name).toHaveTextContent(row.liftName);
        expect(summary).toHaveTextContent(row.summary);
        expect(nodeText(summary)).toBe(row.summary);
        expect(
          screen.queryByTestId(`hero-lift-weight-${row.liftId}`)
        ).toBeNull();
      }
      expect(
        screen.getByTestId('hero-lift-summary-squat')
      ).not.toHaveTextContent(/100/);
    });

    it('centers the session volume with comma formatting and the Volume today label', async () => {
      const completedSets = [
        warmupSet('squat', 20, 5, 1),
        warmupSet('squat', 40, 5, 2),
        warmupSet('squat', 50, 3, 3),
        warmupSet('squat', 60, 2, 4),
        workSet('squat', 70, 5, 1),
        workSet('squat', 70, 5, 2),
        workSet('squat', 70, 5, 3),
        workSet('overhead-press', 20, 5, 1),
        workSet('overhead-press', 20, 5, 2),
        workSet('overhead-press', 20, 5, 3),
      ];
      expect(computeBankedKg(completedSets, 20)).toBe(1920);
      resetStore(
        bankedState({
          completedSets,
          currentSession: { workoutId: 'B', battery: 'half' },
          overrides: { battery: 'half' },
        })
      );
      const screen = await renderScreen('light');

      expect(
        screen.getByText(
          formatSessionCompletePill(BATTERY_META.half.label, 'B')
        )
      ).toBeTruthy();
      const volumeColumn = screen.getByTestId('hero-volume-column');
      expect(flattenedStyle(volumeColumn)).toMatchObject({
        alignItems: 'center',
        gap: 1,
      });
      expect(childTestIds(volumeColumn)).toEqual([
        'hero-volume-delta',
        'today-volume-label',
      ]);

      const volumeDelta = screen.getByTestId('hero-volume-delta');
      expect(volumeDelta).toHaveTextContent(formatVolumeDeltaKg(1920));
      expect(volumeDelta).toHaveTextContent('+1,920 kg');
      expect(volumeDelta).not.toHaveTextContent(/\+1920/);
      expect(flattenedStyle(volumeDelta)).toMatchObject({
        textAlign: 'center',
        color: lightPalette.inkPrimary,
        fontFamily: fontFamilies.extrabold,
        fontSize: typography.h1.fontSize,
        fontVariant: ['tabular-nums'],
      });

      const volumeLabel = screen.getByTestId('today-volume-label');
      expect(volumeLabel).toHaveTextContent(
        SESSION_COMPLETE_COPY.volumeTodayWithWarmups
      );
      expect(flattenedStyle(volumeLabel)).toMatchObject({
        fontFamily: fontFamilies.regular,
        fontSize: 13,
        lineHeight: 18,
        textAlign: 'center',
        color: lightPalette.inkSecondary,
      });
      expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      expect(screen.getAllByTestId('today-volume-label')).toHaveLength(1);
      expect(
        flattenedStyle(screen.getByTestId('today-workout-divider'))
      ).toMatchObject({
        height: 1,
        alignSelf: 'stretch',
        backgroundColor: LIGHT_DIVIDER,
      });

      for (const row of buildHeroLiftRows(completedSets, 20)) {
        expect(
          screen.getByTestId(`hero-lift-name-${row.liftId}`)
        ).toHaveTextContent(row.liftName);
        expect(
          screen.getByTestId(`hero-lift-summary-${row.liftId}`)
        ).toHaveTextContent(row.summary);
      }
    });

    it('uses the plain today volume label when warm-up sets logged zero reps', async () => {
      const completedSets = [
        warmupSet('squat', 20, 0, 1),
        workSet('squat', 70, 5, 1),
      ];
      expect(computeBankedKg(completedSets, 20)).toBe(350);
      resetStore(bankedState({ completedSets }));
      const screen = await renderScreen('light');

      expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
      expect(
        screen.queryByText(
          new RegExp(SESSION_COMPLETE_COPY.volumeIncludesWarmups)
        )
      ).toBeNull();
      expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
        formatVolumeDeltaKg(350)
      );
      const volumeLabel = screen.getByTestId('today-volume-label');
      expect(volumeLabel).toHaveTextContent(SESSION_COMPLETE_COPY.volumeToday);
      expect(volumeLabel).not.toHaveTextContent(
        SESSION_COMPLETE_COPY.volumeIncludesWarmups
      );
      expect(flattenedStyle(volumeLabel)).toMatchObject({
        fontFamily: fontFamilies.regular,
        fontSize: 13,
        lineHeight: 18,
        color: lightPalette.inkSecondary,
        textAlign: 'center',
      });
      const volumeColumn = screen.getByTestId('hero-volume-column');
      expect(childTestIds(volumeColumn)).toEqual([
        'hero-volume-delta',
        'today-volume-label',
      ]);
    });

    it.each(RESPONSIVE_WEIGHT_CASES)(
      'auto-sizes the medallion weight for %s kg in %s theme at %ipx viewport (%ipx token)',
      async (
        weightKg,
        theme,
        viewportWidth,
        expectedTokenSize,
        expectedFontSize,
        expectedY,
        expectedUnitY
      ) => {
        mockWindowWidth(viewportWidth);
        resetStore(
          bankedState({ completedSets: [workSet('squat', weightKg)] })
        );
        const screen = await renderScreen(theme);
        const medallion = MEDALLION_COLORS[theme];

        const svg = screen.getByTestId('top-lift-medallion');
        expect(Number(svg.props.width)).toBe(expectedTokenSize);
        expect(Number(svg.props.height)).toBe(expectedTokenSize);
        expect(Number(svg.props.vbWidth)).toBe(80);
        expect(Number(svg.props.vbHeight)).toBe(80);

        const weightLabel = screen.getByTestId('top-lift-medallion-weight');
        expect(nodeText(weightLabel)).toBe(formatWeightKg(weightKg));
        expect(weightLabel.props.font).toMatchObject({
          fontFamily: fontFamilies.extrabold,
          fontWeight: '800',
          textAnchor: 'middle',
        });
        expect(Number(weightLabel.props.font.fontSize)).toBe(
          expectedFontSize
        );
        expect(Number(weightLabel.props.font.letterSpacing)).toBe(-0.3);
        expect(resolvedColor(weightLabel.props.fill)).toBe(
          processColor(medallion.ink)
        );
        expect(firstNumber(weightLabel.props.x)).toBe(40);
        expect(firstNumber(weightLabel.props.y)).toBe(expectedY);
        expect(firstNumber(weightLabel.props.y)).toBeGreaterThan(40 - 19);
        expect(firstNumber(weightLabel.props.y)).toBeLessThan(40 + 19);
        expect(screen.queryByTestId('top-lift-medallion-lift')).toBeNull();
        expect(screen.queryByTestId('top-lift-medallion-ring')).toBeNull();

        const unitLabel = screen.getByTestId('top-lift-medallion-unit');
        expect(nodeText(unitLabel)).toBe(
          HERO_SUMMARY_COPY.weightUnit.toUpperCase()
        );
        expect(Number(unitLabel.props.font.fontSize)).toBe(7.5);
        expect(firstNumber(unitLabel.props.x)).toBe(40);
        expect(firstNumber(unitLabel.props.y)).toBe(expectedUnitY);
      }
    );
  });

  describe('Lifetime vault card', () => {
    it.each(['light', 'dark'] as const)(
      'renders the separate Lifetime vault card with a hollow padlock, 50/50 columns, divider, and comma-formatted totals in %s theme',
      async (theme) => {
        resetStore(
          bankedState({
            completedSets: [workSet('squat', 70)],
            overrides: { lifetimeBankKg: 12345, sessionsBanked: 1234 },
          })
        );
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        const todayCard = screen.getByTestId('today-workout-card');
        const vault = screen.getByTestId('lifetime-vault-card');
        expect(
          within(todayCard).queryByTestId('lifetime-vault-card')
        ).toBeNull();
        expect(
          within(vault).queryByTestId('today-workout-card')
        ).toBeNull();
        expect(flattenedStyle(vault)).toMatchObject({
          backgroundColor: palette.card,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: radii.card,
          padding: spacing.cardPadding,
          gap: spacing.sectionGap,
        });
        const orderedIds = collectTestIds(screen.toJSON());
        expect(orderedIds.indexOf('lifetime-vault-card')).toBeGreaterThan(
          orderedIds.indexOf('today-workout-card')
        );

        const icon = screen.getByTestId('lifetime-vault-icon');
        expect(Number(icon.props.width)).toBe(14);
        expect(Number(icon.props.height)).toBe(16);
        expect(Number(icon.props.vbWidth)).toBe(14);
        expect(Number(icon.props.vbHeight)).toBe(16);

        const shackle = within(icon).getByTestId(
          'lifetime-vault-icon-shackle'
        );
        expect(shackle.props.d).toBe('M 4 7 V 4.5 a 3 3 0 0 1 6 0 V 7');
        const body = within(icon).getByTestId(
          'lifetime-vault-icon-body'
        );
        expect(Number(body.props.x)).toBe(1);
        expect(Number(body.props.y)).toBe(7);
        expect(Number(body.props.width)).toBe(12);
        expect(Number(body.props.height)).toBe(8);
        expect(Number(body.props.rx)).toBe(2);
        const keyhole = within(icon).getByTestId(
          'lifetime-vault-icon-keyhole'
        );
        expect(Number(keyhole.props.cx)).toBe(7);
        expect(Number(keyhole.props.cy)).toBe(11);
        expect(Number(keyhole.props.r)).toBe(1.1);
        for (const part of [shackle, body, keyhole]) {
          expect([null, 'none']).toContain(part.props.fill);
          expect(resolvedColor(part.props.stroke)).toBe(
            processColor(palette.inkSecondary)
          );
          expect(Number(part.props.strokeWidth)).toBe(1.5);
        }
        expect(Number(shackle.props.strokeLinecap)).toBe(1);

        const headerRow = icon.parent!;
        expect(flattenedStyle(headerRow)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
        });
        expect(childTestIds(headerRow)).toEqual([
          'lifetime-vault-icon',
          'lifetime-vault-title',
        ]);
        const title = screen.getByTestId('lifetime-vault-title');
        expect(title).toHaveTextContent(
          SESSION_COMPLETE_COPY.lifetimeVaultTitle
        );
        expect(flattenedStyle(title)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: 13,
          lineHeight: 18,
        });

        const totalColumn = screen.getByTestId('hero-lifetime-column');
        const sessionsColumn = screen.getByTestId(
          'lifetime-sessions-column'
        );
        const columnsRow = totalColumn.parent!;
        expect(flattenedStyle(columnsRow)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'stretch',
          gap: spacing.sectionGap,
        });
        expect(childTestIds(columnsRow)).toEqual([
          'hero-lifetime-column',
          'lifetime-vault-divider',
          'lifetime-sessions-column',
        ]);
        expect(flattenedStyle(totalColumn)).toMatchObject({
          flex: 1,
          gap: 2,
          alignItems: 'center',
        });
        expect(flattenedStyle(sessionsColumn)).toMatchObject({
          flex: 1,
          gap: 2,
          alignItems: 'center',
        });

        expect(
          flattenedStyle(screen.getByTestId('lifetime-vault-divider'))
        ).toMatchObject({
          width: 1,
          alignSelf: 'stretch',
          backgroundColor:
            theme === 'light' ? LIGHT_DIVIDER : palette.border,
        });

        const total = screen.getByTestId('hero-lifetime-total');
        expect(total).toHaveTextContent(formatWeightKgLabel(12345));
        expect(total).toHaveTextContent('12,345 kg');
        expect(total).not.toHaveTextContent(/12345/);
        expect(flattenedStyle(total)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.bold,
          fontSize: 24,
          lineHeight: 29,
          fontVariant: ['tabular-nums'],
          textAlign: 'center',
        });
        const totalLabel = screen.getByTestId('lifetime-total-label');
        expect(totalLabel).toHaveTextContent(
          SESSION_COMPLETE_COPY.totalVolumeLabel
        );
        expect(flattenedStyle(totalLabel)).toMatchObject({
          color: palette.inkSecondary,
          fontSize: 13,
          lineHeight: 18,
          textAlign: 'center',
        });

        const sessionsCount = screen.getByTestId(
          'lifetime-sessions-count'
        );
        expect(sessionsCount).toHaveTextContent(
          formatLocalizedNumber(1234)
        );
        expect(sessionsCount).toHaveTextContent('1,234');
        expect(sessionsCount).not.toHaveTextContent(/1234/);
        expect(flattenedStyle(sessionsCount)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.bold,
          fontSize: 24,
          lineHeight: 29,
          fontVariant: ['tabular-nums'],
          textAlign: 'center',
        });
        const sessionsLabel = screen.getByTestId(
          'lifetime-sessions-label'
        );
        expect(sessionsLabel).toHaveTextContent(
          SESSION_COMPLETE_COPY.sessionPlural
        );
        expect(flattenedStyle(sessionsLabel)).toMatchObject({
          color: palette.inkSecondary,
          fontSize: 13,
          lineHeight: 18,
          textAlign: 'center',
        });
        expect(
          screen.queryByText(formatLifetimeSessionsLabel(1234))
        ).toBeNull();
      }
    );

    it.each([
      [1, SESSION_COMPLETE_COPY.sessionSingular],
      [2, SESSION_COMPLETE_COPY.sessionPlural],
      [1200, SESSION_COMPLETE_COPY.sessionPlural],
    ] as const)(
      'formats %i banked sessions with commas and the matching singular/plural label',
      async (count, expectedLabel) => {
        resetStore(
          bankedState({
            completedSets: [workSet('squat', 70)],
            overrides: { sessionsBanked: count },
          })
        );
        const screen = await renderScreen('light');

        expect(
          screen.getByTestId('lifetime-sessions-count')
        ).toHaveTextContent(formatLocalizedNumber(count));
        expect(
          screen.getByTestId('lifetime-sessions-label')
        ).toHaveTextContent(expectedLabel);
      }
    );
  });

  describe('Forward Momentum Bridge card', () => {
    it.each(['light', 'dark'] as const)(
      'renders the compact single-line bridge with shared next-up copy and no legacy reps text in %s theme',
      async (theme) => {
        resetStore(bankedState({ completedSets: [workSet('squat', 70)] }));
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);
        const nextUp = buildNextUp('stronglifts-5x5', 'A');

        expect(radii.pill).toBe(8);
        expect(spacing.cardPaddingCompact).toBe(12);
        expect(flattenedStyle(screen.getByTestId('forward-momentum-bridge'))).toMatchObject({
          backgroundColor: BRIDGE_BACKGROUND[theme],
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: radii.pill,
          paddingVertical: 10,
          paddingHorizontal: spacing.cardPaddingCompact,
        });

        const bookmark = screen.getByTestId('bookmark-icon');
        expect(flattenedStyle(bookmark)).toMatchObject({
          width: 12,
          height: 18,
          alignItems: 'center',
          justifyContent: 'center',
        });
        expect(flattenedStyle(bookmark.parent!)).toMatchObject({
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 8,
        });
        const bookmarkSvg = bookmark.queryAll(
          (node) => node.props.vbWidth === 14
        )[0];
        expect(bookmarkSvg).toBeTruthy();
        expect(Number(bookmarkSvg.props.width)).toBe(12);
        expect(Number(bookmarkSvg.props.height)).toBe(15);
        expect(Number(bookmarkSvg.props.vbHeight)).toBe(18);
        const bookmarkPath = bookmark.queryAll(
          (node) => typeof node.props.d === 'string'
        )[0];
        expect(bookmarkPath).toBeTruthy();
        expect(resolvedColor(bookmarkPath.props.fill)).toBe(
          processColor(palette.inkMuted)
        );

        const nextUpLabel = screen.getByTestId('next-up-label');
        const expectedLabel = formatNextUpLabel({
          workoutId: nextUp.workoutId,
          liftName: nextUp.liftName,
          reps: nextUp.reps,
          weightKg: nextUp.weightKg,
          firstSetLabel: nextUp.firstSetLabel,
        });
        expect(nextUp.label).toBe(expectedLabel);
        expect(nextUpLabel).toHaveTextContent(expectedLabel);
        const nextUpWeight = screen.getByTestId('next-up-weight');
        expect(nextUpWeight).toHaveTextContent(nextUp.weightLabel);
        expect(nextUpWeight.props.numberOfLines).toBe(1);
        const compactRepsWeight = `${nextUp.reps}${
          HERO_SUMMARY_COPY.timesSeparator
        }${formatWeightKg(nextUp.weightKg)} ${
          HERO_SUMMARY_COPY.weightUnit
        }`;
        expect(nextUpLabel).toHaveTextContent(
          new RegExp(escapeRegExp(compactRepsWeight))
        );
        expect(expectedLabel).toContain(compactRepsWeight);
        expect(nextUpLabel.props.numberOfLines).toBe(1);
        expect(nextUpLabel.props.adjustsFontSizeToFit).toBe(true);
        expect(nextUpLabel.props.minimumFontScale).toBe(0.85);
        expect(flattenedStyle(nextUpLabel)).toMatchObject({
          color: palette.inkPrimary,
          fontFamily: fontFamilies.semibold,
          fontSize: 13,
          lineHeight: 18,
          flexShrink: 1,
        });
        const copyColumn = nextUpLabel.parent!;
        expect(flattenedStyle(copyColumn)).toMatchObject({
          flex: 1,
          gap: 2,
        });
        expect(childTestIds(copyColumn)).toEqual([
          'next-up-label',
          'forward-momentum-subtext',
        ]);

        const oldRepsWeight = formatRepsWeight(
          nextUp.reps,
          nextUp.weightKg
        );
        expect(oldRepsWeight).not.toBe(compactRepsWeight);
        expect(nextUpLabel).not.toHaveTextContent(
          new RegExp(escapeRegExp(oldRepsWeight))
        );
        expect(
          screen.queryByText(new RegExp(escapeRegExp(oldRepsWeight)))
        ).toBeNull();

        const subtext = screen.getByTestId(
          'forward-momentum-subtext'
        );
        expect(subtext).toHaveTextContent(
          SESSION_COMPLETE_COPY.forwardMomentumSubtext
        );
        expect(typography.caption.fontSize).toBe(11);
        expect(flattenedStyle(subtext)).toMatchObject({
          color: palette.inkSecondary,
          fontFamily: fontFamilies.medium,
          fontSize: typography.caption.fontSize,
          lineHeight: typography.caption.lineHeight,
        });
      }
    );
  });

  describe('Effort logger', () => {
    it.each(['light', 'dark'] as const)(
      'renders no pre-selected effort chip and styles unselected chips and the note input in %s theme',
      async (theme) => {
        resetStore(bankedState({ completedSets: [workSet('squat', 70)] }));
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        expect(useSessionStore.getState().sessionEffort).toBeNull();
        expect(screen.getByTestId('effort-logger')).toBeTruthy();
        expect(
          screen.getByText(SESSION_COMPLETE_COPY.effortQuestion)
        ).toBeTruthy();

        for (const effort of EFFORT_LEVELS) {
          const chip = screen.getByTestId(`effort-chip-${effort}`);
          expect(chip.props.accessibilityRole).toBe('button');
          expect(chip.props.accessibilityLabel).toBe(
            formatEffortAccessibilityLabel(EFFORT_COPY[effort])
          );
          expect(chip.props.accessibilityState).toMatchObject({
            selected: false,
          });
          expect(flattenedStyle(chip)).toMatchObject({
            flex: 1,
            minHeight: touchTargets.min,
            borderWidth: 1,
            borderRadius: radii.pill,
            backgroundColor: palette.card,
            borderColor: palette.border,
            alignItems: 'center',
            justifyContent: 'center',
          });
          const label = within(chip).getByText(EFFORT_COPY[effort]);
          expect(flattenedStyle(label)).toMatchObject({
            color: palette.inkSecondary,
            fontSize: typography['body-md'].fontSize,
            fontFamily: fontFamilies.regular,
          });
        }
        expect(radii.pill).toBe(8);
        expect(touchTargets.min).toBe(48);

        const noteInput = screen.getByTestId('session-note-input');
        expect(noteInput.props.placeholder).toBe(
          SESSION_COMPLETE_COPY.noteInputPlaceholder
        );
        expect(noteInput.props.accessibilityLabel).toBe(
          SESSION_COMPLETE_COPY.noteInputAccessibilityLabel
        );
        expect(noteInput.props.placeholderTextColor).toBe(
          palette.inkMuted
        );
        expect(noteInput.props.value).toBe('');
        expect(flattenedStyle(noteInput)).toMatchObject({
          height: 44,
          minHeight: 44,
          borderWidth: 1,
          borderRadius: radii.pill,
          paddingHorizontal: spacing.cardPaddingCompact,
          paddingVertical: spacing.cardPaddingCompact,
          backgroundColor: palette.card,
          borderColor: palette.border,
          color: palette.inkPrimary,
          fontSize: 14,
          fontFamily: fontFamilies.regular,
        });
        expect(spacing.cardPaddingCompact).toBe(12);
      }
    );

    it.each(['light', 'dark'] as const)(
      'styles the selected chip with soft green tokens, saves it automatically, and toggles it off in %s theme',
      async (theme) => {
        resetStore(bankedState({ completedSets: [workSet('squat', 70)] }));
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        const easy = () => screen.getByTestId('effort-chip-easy');
        const solid = () => screen.getByTestId('effort-chip-solid');

        await fireEvent.press(easy());
        expect(easy().props.accessibilityState).toMatchObject({
          selected: true,
        });
        expect(solid().props.accessibilityState).toMatchObject({
          selected: false,
        });
        expect(flattenedStyle(easy())).toMatchObject({
          backgroundColor: palette.selectionFill,
          borderColor: palette.selectionBorder,
          borderWidth: 1,
        });
        const easyLabel = within(easy()).getByText(EFFORT_COPY.easy);
        expect(flattenedStyle(easyLabel).color).toBe(
          SELECTED_CHIP_TEXT_COLOR[theme]
        );
        expect(flattenedStyle(easyLabel).fontFamily).toBe(fontFamilies.bold);
        expect(useSessionStore.getState().sessionEffort).toBe('easy');
        expect(useSessionStore.getState().lastSession?.effort).toBe('easy');

        await flushLedgerPersistence();
        const persisted = await loadLifetimeLedger();
        expect(persisted?.sessionsBanked).toBe(1);
        expect(persisted?.lastSession?.effort).toBe('easy');

        await fireEvent.press(solid());
        expect(solid().props.accessibilityState).toMatchObject({
          selected: true,
        });
        expect(easy().props.accessibilityState).toMatchObject({
          selected: false,
        });
        expect(flattenedStyle(easy()).backgroundColor).toBe(palette.card);
        expect(flattenedStyle(solid()).backgroundColor).toBe(
          palette.selectionFill
        );
        expect(useSessionStore.getState().sessionEffort).toBe('solid');

        await fireEvent.press(solid());
        expect(solid().props.accessibilityState).toMatchObject({
          selected: false,
        });
        expect(easy().props.accessibilityState).toMatchObject({
          selected: false,
        });
        expect(flattenedStyle(solid())).toMatchObject({
          backgroundColor: palette.card,
          borderColor: palette.border,
        });
        expect(
          flattenedStyle(
            within(solid()).getByText(EFFORT_COPY.solid)
          ).color
        ).toBe(palette.inkSecondary);
        expect(useSessionStore.getState().sessionEffort).toBeNull();
        expect(useSessionStore.getState().lastSession?.effort).toBeNull();

        await flushLedgerPersistence();
        const afterClear = await loadLifetimeLedger();
        expect(afterClear?.sessionsBanked).toBe(1);
        expect(afterClear?.lastSession?.effort).toBeNull();
      }
    );
  });

  describe('pinned Done CTA', () => {
    it.each(['light', 'dark'] as const)(
      'pins the Done CTA outside the scroll view, styles the accent button, and uses the mode-specific pressed color in %s theme',
      async (theme) => {
        resetStore(bankedState({ completedSets: [workSet('squat', 70)] }));
        const screen = await renderScreen(theme);
        const palette = paletteFor(theme);

        const scroll = screen.getByTestId('banked-screen-scroll');
        const footer = screen.getByTestId('session-complete-footer');
        expect(
          within(scroll).queryByTestId('session-complete-footer')
        ).toBeNull();
        expect(
          within(scroll).queryByTestId('return-home-button')
        ).toBeNull();
        expect(
          within(footer).getByTestId('return-home-button')
        ).toBeTruthy();
        expect(flattenedStyle(footer)).toMatchObject({
          backgroundColor: palette.canvas,
          borderTopColor: palette.border,
          borderTopWidth: 1,
          paddingTop: spacing.sectionGap,
        });

        const button = screen.getByTestId('return-home-button');
        expect(palette.accentPrimary).toBe('#10B981');
        expect(touchTargets.primaryButton).toBe(52);
        expect(radii.button).toBe(8);
        expect(flattenedStyle(button)).toMatchObject({
          width: '100%',
          height: touchTargets.primaryButton,
          borderRadius: radii.button,
          backgroundColor: palette.accentPrimary,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
        });

        const label = within(button).getByText(
          SESSION_COMPLETE_COPY.cta
        );
        expect(flattenedStyle(label)).toMatchObject({
          color: WHITE,
          fontFamily: fontFamilies.extrabold,
          fontSize: 16,
          lineHeight: 22,
        });

        const styleCallback = findPressableStyle(
          button,
          'return-home-button'
        );
        expect(styleCallback).not.toBeNull();
        expect(flatten(styleCallback!({ pressed: false }))).toMatchObject({
          height: 52,
          borderRadius: 8,
          backgroundColor: palette.accentPrimary,
        });
        const pressedStyle = flatten(styleCallback!({ pressed: true }));
        expect(pressedStyle.backgroundColor).toBe(
          DONE_PRESSED_BACKGROUND[theme]
        );
        expect(pressedStyle.height).toBe(52);
        expect(pressedStyle.borderRadius).toBe(8);
      }
    );
  });

  describe('auto-commit and auto-save smoke', () => {
    it('renders persisted banked data, re-persists on open, and Done returns to Launch without duplicating the session', async () => {
      const currentSets = [workSet('squat', 70)];
      const previous = makeBankedSession(
        'session-prev',
        [workSet('squat', 65)],
        { workoutId: 'B' }
      );
      resetStore(
        bankedState({
          completedSets: currentSets,
          previousSessions: [previous],
          currentSession: { id: 'session-current', workoutId: 'A' },
          overrides: { sessionsBanked: 2, lifetimeBankKg: 12345 },
        })
      );
      const screen = await renderScreen('light');

      expect(screen.getByTestId('banked-screen')).toBeTruthy();
      expect(
        screen.getByTestId('hero-lifetime-total')
      ).toHaveTextContent(formatWeightKgLabel(12345));
      expect(
        screen.getByTestId('lifetime-sessions-count')
      ).toHaveTextContent(formatLocalizedNumber(2));
      expect(
        screen.getByTestId('top-lift-pill-text')
      ).toHaveTextContent(SESSION_COMPLETE_COPY.newPrLabel);
      expect(useSessionStore.getState().sessionsBanked).toBe(2);

      await flushLedgerPersistence();
      await flushProgressionPersistence();
      const persistedOnOpen = await loadLifetimeLedger();
      expect(persistedOnOpen?.sessionsBanked).toBe(2);
      expect(persistedOnOpen?.lifetimeBankKg).toBe(12345);
      expect(persistedOnOpen?.lastSession?.id).toBe('session-current');
      expect(persistedOnOpen?.sessionHistory).toHaveLength(2);

      await fireEvent.press(screen.getByTestId('return-home-button'));
      await flushLedgerPersistence();
      await flushProgressionPersistence();

      expect(screen.getByTestId('launch-screen')).toBeTruthy();
      expect(screen.queryByTestId('banked-screen')).toBeNull();
      const state = useSessionStore.getState();
      expect(state.phase).toBe('launch');
      expect(state.sessionsBanked).toBe(2);
      expect(state.sessionHistory).toHaveLength(2);
      expect(state.workoutId).toBe('B');
      const stored = await loadLifetimeLedger();
      expect(stored?.sessionsBanked).toBe(2);
      expect(stored?.sessionHistory).toHaveLength(2);
      expect(stored?.lastSession?.id).toBe('session-current');
    });
  });
});
