import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  REENTRY_ACK_COLORS,
  REENTRY_ACK_COLLAPSE_MS,
  REENTRY_ACK_HOLD_MS,
  REENTRY_CARD_COLORS,
} from '../components/ReentryCard';
import {
  WEIGHT_ADJUST_COPY,
  formatDecreaseWeightAccessibilityLabel,
  formatIncreaseWeightAccessibilityLabel,
  formatWasWeightLabel,
  formatWeightValueKg,
} from '../copy/weightAdjustCopy';
import {
  REENTRY_ACK_COPY,
  REENTRY_CARD_COPY,
  REENTRY_COPY_POLICY,
  formatReentryDropLabel,
  formatReentryEaseCtaLabel,
  formatReentryHeadline,
  formatReentryPreviewLine,
} from '../copy/reentryCopy';
import {
  FIRST_SET_LABELS,
} from '../copy/activeSetCopy';
import {
  formatFirstSetCardTitle,
  formatRepsWeight,
  sentenceCaseLiftName,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
import type { BankedSessionLog } from '../ledger/ledgerMath';
import {
  LIFT_NAMES,
  PROGRAMS,
  type LiftId,
  type ProgramId,
  type WorkoutId,
} from '../program/programEngine';
import {
  getReentryWeightKg,
  getWeightAdjustStepsKg,
} from '../program/reentry';
import {
  getWorkingWeightKg,
  type WorkingWeightsKg,
} from '../program/liftWeights';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_COMMERCIAL_PLATES,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
} from '../storage/progressionStorage';
import {
  REENTRY_DISMISSAL_STORAGE_KEY,
  clearReentryDismissalStorage,
  flushReentryDismissalPersistence,
  loadReentryDismissal,
} from '../storage/reentryDismissalStorage';
import {
  hydrateReentryDismissalFromStorage,
  useSessionStore,
} from '../store/sessionStore';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSettingsStore } from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
} from '../theme/tokens';

const NOW = Date.parse('2026-06-15T12:00:00.000Z');
const DAY_MS = 86_400_000;

function startAckTimers() {
  jest.useFakeTimers({ doNotFake: ['Date'] });
}

async function finishAckCollapse() {
  await act(async () => {
    jest.advanceTimersByTime(
      REENTRY_ACK_HOLD_MS + REENTRY_ACK_COLLAPSE_MS + 100
    );
  });
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function textContent(node: { props?: Record<string, any> }): string {
  const children = node.props?.children;
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    return textContent(children as { props?: Record<string, any> });
  }
  return '';
}

async function renderLaunch(
  theme: 'light' | 'dark' = 'light',
  width = 390
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function setEquipment(equipment: EquipmentSettings) {
  useSettingsStore.setState({
    theme: DEFAULT_APP_SETTINGS.theme,
    feedback: DEFAULT_APP_SETTINGS.feedback,
    equipment,
    hydrated: true,
  });
  useSessionStore.setState({
    equipmentConfig: deriveEquipmentConfig(equipment),
  });
}

function resetLaunch(overrides: Record<string, unknown> = {}) {
  const defaults = cloneDefaultSettings();
  setEquipment(defaults.equipment);
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'low',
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
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    sessionEffort: null,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    equipmentConfig: deriveEquipmentConfig(defaults.equipment),
    ...overrides,
  });
}

function makeLastSession(
  daysAgo: number,
  id = 'session-2',
  overrides: Partial<BankedSessionLog> = {}
): BankedSessionLog {
  return {
    id,
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    completedSets: [],
    addedKg: 0,
    effort: 'solid',
    note: '',
    safeBonus: false,
    nextUpWorkoutId: 'B',
    nextUpLabel: 'up-next',
    bankedAt: new Date(NOW - daysAgo * DAY_MS).toISOString(),
    ...overrides,
  };
}

function seedReentry(
  options: {
    days?: number;
    id?: string;
    sessionsBanked?: number;
    liftWeights?: WorkingWeightsKg;
    dismissed?: string | null;
    programId?: ProgramId;
    workoutId?: WorkoutId;
    lastSession?: BankedSessionLog | null;
  } = {}
) {
  const lastSession =
    options.lastSession === undefined
      ? makeLastSession(options.days ?? 21, options.id ?? 'session-2')
      : options.lastSession;
  resetLaunch({
    programId: options.programId ?? 'stronglifts-5x5',
    workoutId: options.workoutId ?? 'A',
    sessionsBanked:
      options.sessionsBanked === undefined
        ? lastSession
          ? 1
          : 0
        : options.sessionsBanked,
    lastSession,
    sessionHistory: lastSession ? [lastSession] : [],
    dismissedReentryForSessionId: options.dismissed ?? null,
    liftWeights: options.liftWeights ?? {},
  });
}

function programUniqueLiftIds(programId: ProgramId): LiftId[] {
  const seen = new Set<LiftId>();
  const liftIds: LiftId[] = [];
  for (const workoutId of ['A', 'B'] as const) {
    for (const exercise of PROGRAMS[programId].workouts[workoutId]) {
      if (seen.has(exercise.liftId)) {
        continue;
      }
      seen.add(exercise.liftId);
      liftIds.push(exercise.liftId);
    }
  }
  return liftIds;
}

function expectedAdjustments(
  programId: ProgramId,
  liftWeights: WorkingWeightsKg,
  dropPct: number
): Record<string, number> {
  const config = deriveEquipmentConfig(
    cloneDefaultSettings().equipment
  );
  const weights: Record<string, number> = {};
  for (const liftId of programUniqueLiftIds(programId)) {
    const currentWeightKg = Math.max(
      getWorkingWeightKg(liftId, liftWeights, {
        programId,
        barWeightKg: config.barWeightKg,
      }),
      config.barWeightKg
    );
    weights[liftId] = getReentryWeightKg(
      currentWeightKg,
      config.barWeightKg,
      dropPct,
      config
    );
  }
  return weights;
}

function collectOrder(node: any, entries: string[] = []): string[] {
  if (node == null) {
    return entries;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      collectOrder(child, entries);
    }
    return entries;
  }
  if (typeof node === 'string') {
    if (node.trim().length > 0) {
      entries.push(node);
    }
    return entries;
  }
  if (typeof node === 'object') {
    if (typeof node.props?.testID === 'string') {
      entries.push(`#${node.props.testID}`);
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        collectOrder(child, entries);
      }
    }
  }
  return entries;
}

const tierCases = [
  [14, 'couple-of-weeks', 0.1],
  [27, 'couple-of-weeks', 0.1],
  [28, 'little-while', 0.2],
  [59, 'little-while', 0.2],
  [60, 'fresh-start', 0.3],
  [120, 'fresh-start', 0.3],
] as const;

describe('Homepage Shame-Free Re-entry Card', () => {
  beforeEach(async () => {
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    await flushReentryDismissalPersistence();
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    await clearReentryDismissalStorage();
    jest.restoreAllMocks();
    jest.clearAllMocks();
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: false,
    });
    resetLaunch();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each(tierCases)(
    'renders the %s-day tier as %s with its drop label and CTA',
    async (days, tierId, dropPct) => {
      seedReentry({ days });
      const screen = await renderLaunch();

      const card = screen.getByTestId('reentry-card');
      expect(card).toBeTruthy();
      expect(screen.getByTestId('reentry-headline')).toHaveTextContent(
        formatReentryHeadline(tierId)
      );
      expect(screen.getByTestId('reentry-drop-label')).toHaveTextContent(
        formatReentryDropLabel(dropPct)
      );
      const easeButton = screen.getByTestId('reentry-ease-button');
      expect(
        within(easeButton).getByText(formatReentryEaseCtaLabel(dropPct))
      ).toBeTruthy();
      expect(screen.getByTestId('reentry-body')).toHaveTextContent(
        REENTRY_CARD_COPY.body
      );

      // No exact day/week/month count or banned tone appears anywhere on screen.
      const renderedTree = JSON.stringify(screen.toJSON());
      expect(
        REENTRY_COPY_POLICY.exactDayCountPattern.test(renderedTree)
      ).toBe(false);
      expect(
        screen.queryByText(REENTRY_COPY_POLICY.exactDayCountPattern)
      ).toBeNull();
      for (const term of REENTRY_COPY_POLICY.bannedToneTerms) {
        expect(
          screen.queryByText(new RegExp(term, 'i'))
        ).toBeNull();
      }
    }
  );

  const hiddenCases: Array<[string, Parameters<typeof seedReentry>[0]]> = [
    ['no sessions banked', { days: 21, sessionsBanked: 0 }],
    ['13 days', { days: 13 }],
    ['matching dismissal', { days: 21, dismissed: 'session-2' }],
    [
      'a future banked timestamp',
      {
        days: 0,
        lastSession: makeLastSession(-1, 'session-2'),
      },
    ],
    [
      'all lifts at the bar',
      {
        days: 21,
        liftWeights: {
          squat: 20,
          'bench-press': 20,
          'barbell-row': 20,
          'overhead-press': 20,
          deadlift: 20,
        },
      },
    ],
  ];

  it.each(hiddenCases)(
    'renders nothing (no card wrapper or gap) for %s',
    async (_label, seedOptions) => {
      seedReentry(seedOptions);
      const screen = await renderLaunch();

      expect(screen.queryByTestId('reentry-card')).toBeNull();
      expect(screen.queryByTestId('reentry-headline')).toBeNull();
      expect(screen.queryByTestId('reentry-ease-button')).toBeNull();
      expect(screen.getByTestId('launch-screen')).toBeTruthy();
    }
  );

  it('keeps the card visible for a stale dismissal from an older session', async () => {
    seedReentry({ days: 21, id: 'session-9', dismissed: 'session-8' });
    const screen = await renderLaunch();
    expect(screen.getByTestId('reentry-card')).toBeTruthy();
  });

  it('slots the card directly below the greeting and above Quick prep only when visible', async () => {
    seedReentry({ days: 21 });
    const visible = await renderLaunch();
    const visibleOrder = collectOrder(visible.toJSON());
    const greetingIndex = visibleOrder.indexOf(
      'Welcome back. Zero pressure today.'
    );
    const cardIndex = visibleOrder.indexOf('#reentry-card');
    const runwayIndex = visibleOrder.indexOf('#runway-pill');
    expect(greetingIndex).toBeGreaterThanOrEqual(0);
    expect(cardIndex).toBeGreaterThan(greetingIndex);
    expect(runwayIndex).toBeGreaterThan(cardIndex);

    // No stale mockup artifacts on Launch.
    expect(visible.queryByText(/Last session banked/i)).toBeNull();
    expect(visible.queryByText(/Keep the .* on the bar/i)).toBeNull();
    expect(visible.queryByTestId('delta-add-arrow')).toBeNull();
    expect(visible.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(visible.queryByTestId('delta-add-span')).toBeNull();
    const batteryDetail = visible.getByTestId('battery-detail-strip');
    expect(flattenedStyle(batteryDetail).backgroundColor).toBeUndefined();
    expect(flattenedStyle(batteryDetail).borderWidth).toBeUndefined();

    await visible.unmount();

    seedReentry({ days: 13 });
    const hidden = await renderLaunch();
    const hiddenOrder = collectOrder(hidden.toJSON());
    expect(hiddenOrder.indexOf('#reentry-card')).toBe(-1);
    const hiddenGreeting = hiddenOrder.indexOf(
      'Welcome back. Zero pressure today.'
    );
    const hiddenRunway = hiddenOrder.indexOf('#runway-pill');
    expect(hiddenRunway).toBeGreaterThan(hiddenGreeting);
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'uses the shared light/dark palette, typography, and touch targets in %s at %spx',
    async (theme, width) => {
      seedReentry({ days: 21, liftWeights: { squat: 70 } });
      const screen = await renderLaunch(theme, width);
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const colors = REENTRY_CARD_COLORS[theme];

      expect(flattenedStyle(screen.getByTestId('reentry-card'))).toMatchObject({
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: 16,
        padding: 16,
      });
      expect(
        flattenedStyle(screen.getByTestId('reentry-headline'))
      ).toMatchObject({
        color: palette.inkPrimary,
        fontFamily: fontFamilies.bold,
        fontSize: 16,
      });
      expect(
        flattenedStyle(screen.getByTestId('reentry-body'))
      ).toMatchObject({
        color: palette.inkSecondary,
        fontSize: 13,
        lineHeight: 18,
      });
      expect(
        flattenedStyle(screen.getByTestId('reentry-preview-line'))
      ).toMatchObject({
        color: palette.inkPrimary,
        fontSize: 13,
        fontFamily: fontFamilies.medium,
        fontVariant: ['tabular-nums'],
      });
      expect(
        flattenedStyle(screen.getByTestId('reentry-drop-pill'))
      ).toMatchObject({
        backgroundColor: colors.pillFill,
        borderWidth: 0,
        borderRadius: 9999,
      });
      expect(
        flattenedStyle(screen.getByTestId('reentry-drop-label'))
      ).toMatchObject({
        color: colors.pillText,
        fontVariant: ['tabular-nums'],
      });

      const easeButton = screen.getByTestId('reentry-ease-button');
      expect(flattenedStyle(easeButton)).toMatchObject({
        backgroundColor: palette.accentPrimary,
        minHeight: 52,
      });
      expect(
        within(easeButton).getByText(formatReentryEaseCtaLabel(0.1))
      ).toBeTruthy();

      const keepButton = screen.getByTestId('reentry-keep-button');
      expect(flattenedStyle(keepButton)).toMatchObject({
        backgroundColor: palette.card,
        borderColor: colors.secondaryBorder,
        borderWidth: 1,
        minHeight: 52,
      });
      expect(flattenedStyle(keepButton).backgroundColor).not.toBe(
        palette.accentPrimary
      );
      expect(flattenedStyle(keepButton).borderColor).not.toBe(
        palette.accentPrimary
      );
      expect(
        within(keepButton).getByText(REENTRY_CARD_COPY.keepCurrentWeights)
      ).toBeTruthy();

      const pickOwn = screen.getByTestId('reentry-pick-own-button');
      expect(flattenedStyle(pickOwn)).toMatchObject({
        minHeight: 44,
        borderWidth: 0,
        backgroundColor: 'transparent',
      });
      const pickOwnText = within(pickOwn).getByText(
        REENTRY_CARD_COPY.pickOwnWeight
      );
      expect(flattenedStyle(pickOwnText)).toMatchObject({
        color: palette.inkSecondary,
        fontSize: 13,
        textDecorationLine: 'none',
      });
    }
  );

  it('shows the opening-lift preview line with fmtKg and omits it when unchanged', async () => {
    seedReentry({ days: 21, liftWeights: { squat: 70 } });
    const first = await renderLaunch();
    const expectedPreview = formatReentryPreviewLine(
      sentenceCaseLiftName('squat'),
      70,
      62.5
    );
    expect(expectedPreview).toBe('Squat: 70 kg → 62.5 kg');
    expect(first.getByTestId('reentry-preview-line')).toHaveTextContent(
      expectedPreview!
    );
    await first.unmount();

    // Squat stays at the bar, but row/deadlift still change: card shows, preview hides.
    seedReentry({ days: 21, liftWeights: { squat: 20 } });
    const second = await renderLaunch();
    expect(second.getByTestId('reentry-card')).toBeTruthy();
    expect(second.queryByTestId('reentry-preview-line')).toBeNull();
  });

  it('recomputes live when Settings change bar weight or the plate profile', async () => {
    seedReentry({ days: 21, liftWeights: { squat: 70 } });
    const screen = await renderLaunch();
    expect(screen.getByTestId('reentry-preview-line')).toHaveTextContent(
      'Squat: 70 kg → 62.5 kg'
    );

    const defaults = cloneDefaultSettings();
    await act(async () => {
      useSettingsStore.setState({
        equipment: {
          ...defaults.equipment,
          barWeightKg: 7,
          barWeightPreset: 'custom',
          customBarWeightKg: 7,
        },
      });
    });
    expect(screen.getByTestId('reentry-preview-line')).toHaveTextContent(
      'Squat: 70 kg → 62 kg'
    );

    const homeEquipment: EquipmentSettings = {
      ...defaults.equipment,
      environment: 'home',
      barWeightKg: 20,
      barWeightPreset: '20',
      homePlatePairs: {
        25: 0,
        20: 1,
        15: 0,
        10: 1,
        5: 0,
        2.5: 0,
        1.25: 0,
        0.5: 0,
      },
    };
    await act(async () => {
      useSettingsStore.setState({ equipment: homeEquipment });
      useSessionStore.setState({ liftWeights: { squat: 80 } });
    });
    expect(screen.getByTestId('reentry-preview-line')).toHaveTextContent(
      'Squat: 80 kg → 60 kg'
    );

    await act(async () => {
      useSessionStore.setState({
        liftWeights: {
          squat: 20,
          'bench-press': 20,
          'barbell-row': 20,
          'overhead-press': 20,
          deadlift: 20,
        },
      });
    });
    expect(screen.queryByTestId('reentry-card')).toBeNull();
  });

  it('Ease back in updates every Workout A/B lift, records dismissal, shows confirmation, collapses, persists, and refreshes the homepage', async () => {
    seedReentry({
      days: 21,
      id: 'session-2',
      dismissed: 'session-old',
      liftWeights: { squat: 70 },
    });
    useSessionStore.setState({
      stallCounts: { squat: 2, 'bench-press': 2 },
    });
    const screen = await renderLaunch();

    expect(screen.getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(
      textContent(
        within(screen.getByTestId('launch-barbell-sleeve')).getByTestId(
          'plate-label-keep-0'
        )
      )
    ).toBe(formatWeightKg(5));

    startAckTimers();
    await fireEvent.press(screen.getByTestId('reentry-ease-button'));

    const expectedWeights = expectedAdjustments(
      'stronglifts-5x5',
      { squat: 70 },
      0.1
    );
    expect(expectedWeights).toEqual({
      squat: 62.5,
      'bench-press': 20,
      'barbell-row': 25,
      'overhead-press': 20,
      deadlift: 35,
    });
    const state = useSessionStore.getState();
    expect(state.liftWeights).toEqual(expectedWeights);
    expect(state.stallCounts).toEqual({ 'bench-press': 2 });
    expect(state.liftWeights['power-clean']).toBeUndefined();
    expect(state.dismissedReentryForSessionId).toBe('session-2');
    expect(screen.queryByTestId('reentry-card')).toBeNull();
    expect(screen.getByTestId('reentry-ack')).toBeTruthy();
    expect(screen.getByTestId('reentry-ack-message')).toHaveTextContent(
      REENTRY_ACK_COPY.easeMessage
    );
    expect(screen.queryByTestId('reentry-ack-undo')).toBeNull();
    expect(screen.queryByTestId('reentry-ease-button')).toBeNull();
    expect(screen.queryByTestId('reentry-keep-button')).toBeNull();

    // Homepage first-set preview + sleeve refresh immediately.
    expect(screen.getByText(formatRepsWeight(5, 25))).toBeTruthy();
    expect(
      screen.getByText(
        formatFirstSetCardTitle(LIFT_NAMES.squat, FIRST_SET_LABELS.firstWarmup)
      )
    ).toBeTruthy();
    expect(
      textContent(
        within(screen.getByTestId('launch-barbell-sleeve')).getByTestId(
          'plate-label-keep-0'
        )
      )
    ).toBe(formatWeightKg(2.5));
    expect(screen.queryByTestId('delta-add-arrow')).toBeNull();
    expect(screen.queryByText(/Keep the .* on the bar/i)).toBeNull();

    await flushProgressionPersistence();
    await flushReentryDismissalPersistence();
    expect(await loadProgressionState()).toEqual({
      version: 1,
      liftWeights: expectedWeights,
      stallCounts: { 'bench-press': 2 },
      pendingDeloads: [],
    });
    expect(await loadReentryDismissal()).toBe('session-2');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      REENTRY_DISMISSAL_STORAGE_KEY,
      JSON.stringify({ dismissedReentryForSessionId: 'session-2' })
    );

    await finishAckCollapse();
    expect(screen.queryByTestId('reentry-ack')).toBeNull();
    expect(screen.queryByTestId('reentry-card')).toBeNull();

    // Reloading after the confirmation keeps the dismissal and never applies
    // a second reduction.
    await screen.unmount();
    await act(async () => {
      resetLaunch({
        sessionsBanked: 1,
        lastSession: makeLastSession(21, 'session-2'),
        sessionHistory: [makeLastSession(21, 'session-2')],
        dismissedReentryForSessionId: null,
        liftWeights: {},
      });
      await hydrateReentryDismissalFromStorage();
    });
    const reloaded = await renderLaunch();
    expect(reloaded.queryByTestId('reentry-card')).toBeNull();
    expect(reloaded.queryByTestId('reentry-ack')).toBeNull();
  });

  it('Ease back in uses the active program actual lifts for Starting Strength', async () => {
    seedReentry({
      days: 21,
      id: 'session-4',
      programId: 'starting-strength',
    });
    const screen = await renderLaunch();
    startAckTimers();
    await fireEvent.press(screen.getByTestId('reentry-ease-button'));

    const expectedWeights = expectedAdjustments(
      'starting-strength',
      {},
      0.1
    );
    expect(expectedWeights).toEqual({
      squat: 62.5,
      'bench-press': 20,
      deadlift: 52.5,
      'overhead-press': 20,
      'power-clean': 35,
    });
    const state = useSessionStore.getState();
    expect(state.liftWeights).toEqual(expectedWeights);
    expect(state.liftWeights['barbell-row']).toBeUndefined();
    expect(screen.queryByTestId('reentry-card')).toBeNull();
    expect(screen.getByTestId('reentry-ack-message')).toHaveTextContent(
      REENTRY_ACK_COPY.easeMessage
    );
    await finishAckCollapse();
    expect(screen.queryByTestId('reentry-ack')).toBeNull();
  });

  it('Keep current weights leaves weights untouched, shows confirmation with Undo, and stays dismissed across a simulated reload', async () => {
    seedReentry({ days: 21, id: 'session-2' });
    const screen = await renderLaunch();

    startAckTimers();
    await fireEvent.press(screen.getByTestId('reentry-keep-button'));

    expect(screen.queryByTestId('reentry-card')).toBeNull();
    expect(screen.getByTestId('reentry-ack')).toBeTruthy();
    expect(screen.getByTestId('reentry-ack-message')).toHaveTextContent(
      REENTRY_ACK_COPY.keepMessage
    );
    expect(screen.getByTestId('reentry-ack-undo')).toBeTruthy();
    expect(screen.queryByTestId('reentry-ease-button')).toBeNull();
    expect(useSessionStore.getState().liftWeights).toEqual({});
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-2'
    );
    await flushReentryDismissalPersistence();
    expect(await loadReentryDismissal()).toBe('session-2');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      REENTRY_DISMISSAL_STORAGE_KEY,
      JSON.stringify({ dismissedReentryForSessionId: 'session-2' })
    );

    await finishAckCollapse();
    expect(screen.queryByTestId('reentry-ack')).toBeNull();
    expect(screen.queryByTestId('reentry-card')).toBeNull();

    await screen.unmount();
    await act(async () => {
      resetLaunch({
        sessionsBanked: 1,
        lastSession: makeLastSession(21, 'session-2'),
        sessionHistory: [makeLastSession(21, 'session-2')],
        dismissedReentryForSessionId: null,
        liftWeights: {},
      });
      await hydrateReentryDismissalFromStorage();
    });
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-2'
    );
    expect(useSessionStore.getState().liftWeights).toEqual({});

    const reloaded = await renderLaunch();
    expect(reloaded.queryByTestId('reentry-card')).toBeNull();
  });

  it('Undo restores the full re-entry card and clears the persisted dismissal', async () => {
    seedReentry({ days: 21, id: 'session-2' });
    const screen = await renderLaunch();

    startAckTimers();
    await fireEvent.press(screen.getByTestId('reentry-keep-button'));
    expect(screen.getByTestId('reentry-ack-undo')).toBeTruthy();
    await flushReentryDismissalPersistence();
    expect(await loadReentryDismissal()).toBe('session-2');

    await fireEvent.press(screen.getByTestId('reentry-ack-undo'));
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBeNull();
    expect(screen.queryByTestId('reentry-ack')).toBeNull();
    expect(screen.getByTestId('reentry-card')).toBeTruthy();
    expect(screen.getByTestId('reentry-keep-button')).toBeTruthy();

    await flushReentryDismissalPersistence();
    expect(await loadReentryDismissal()).toBeNull();

    // The cancelled collapse timer must not hide the restored card.
    await finishAckCollapse();
    expect(screen.getByTestId('reentry-card')).toBeTruthy();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'renders the in-place keep confirmation in %s at %spx',
    async (theme, width) => {
      seedReentry({ days: 21, id: 'session-2' });
      const screen = await renderLaunch(theme, width);
      const palette = theme === 'light' ? lightPalette : darkPalette;

      startAckTimers();
      await fireEvent.press(screen.getByTestId('reentry-keep-button'));
      const ackCard = screen.getByTestId('reentry-ack-card');
      expect(flattenedStyle(ackCard)).toMatchObject({
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
      });
      expect(flattenedStyle(ackCard).borderColor).not.toBe(
        palette.accentPrimary
      );
      expect(screen.getByTestId('reentry-ack-message')).toHaveTextContent(
        REENTRY_ACK_COPY.keepMessage
      );
      expect(
        flattenedStyle(screen.getByTestId('reentry-ack-message'))
      ).toMatchObject({ fontSize: 13, lineHeight: 18 });
      const undo = screen.getByTestId('reentry-ack-undo');
      expect(undo.props.hitSlop).toEqual({
        top: 13,
        bottom: 13,
        left: 8,
        right: 8,
      });
      expect(flattenedStyle(undo)).toMatchObject({
        minHeight: 0,
        paddingVertical: 0,
        paddingHorizontal: 0,
        borderWidth: 0,
        backgroundColor: 'transparent',
      });
      expect(
        flattenedStyle(within(undo).getByText(REENTRY_ACK_COPY.undoLabel))
      ).toMatchObject({
        color: REENTRY_ACK_COLORS[theme].undoInk,
        fontSize: 13,
      });
      expect(screen.queryByText('✓')).toBeNull();
      await finishAckCollapse();
      expect(screen.queryByTestId('reentry-ack')).toBeNull();
    }
  );

  it('dismisses with the derived fallback key when the last session id is blank', async () => {
    const legacySession = {
      ...makeLastSession(21, ''),
      id: '   ',
      completedAt: new Date(NOW - 21 * DAY_MS).toISOString(),
    } as BankedSessionLog & { completedAt: string };
    seedReentry({
      lastSession: legacySession,
      sessionsBanked: 1,
    });
    const screen = await renderLaunch();
    const fallbackKey = legacySession.completedAt;

    startAckTimers();
    await fireEvent.press(screen.getByTestId('reentry-keep-button'));

    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      fallbackKey
    );
    expect(screen.queryByTestId('reentry-card')).toBeNull();
    expect(screen.getByTestId('reentry-ack')).toBeTruthy();
    await flushReentryDismissalPersistence();
    expect(await loadReentryDismissal()).toBe(fallbackKey);
    await finishAckCollapse();
    expect(screen.queryByTestId('reentry-ack')).toBeNull();
  });

  it('shows the card again for a new session after the prior session was dismissed', async () => {
    seedReentry({ days: 21, id: 'session-2', dismissed: 'session-2' });
    const screen = await renderLaunch();
    expect(screen.queryByTestId('reentry-card')).toBeNull();

    await act(async () => {
      useSessionStore.setState({
        sessionsBanked: 2,
        lastSession: makeLastSession(21, 'session-3'),
        sessionHistory: [
          makeLastSession(21, 'session-2'),
          makeLastSession(21, 'session-3'),
        ],
      });
    });

    expect(screen.getByTestId('reentry-card')).toBeTruthy();
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBe(
      'session-2'
    );
  });

  it('Pick my own weight opens the multi-lift sheet; close paths keep the card and weights', async () => {
    seedReentry({
      days: 21,
      id: 'session-2',
      liftWeights: { squat: 70 },
    });
    const screen = await renderLaunch();

    const openSheet = async () => {
      await fireEvent.press(screen.getByTestId('reentry-pick-own-button'));
      expect(screen.getByTestId('weight-adjust-sheet')).toBeTruthy();
    };

    await openSheet();
    expect(screen.getByTestId('weight-adjust-title')).toHaveTextContent(
      WEIGHT_ADJUST_COPY.multiTitle
    );
    expect(screen.getByTestId('weight-adjust-subtitle')).toHaveTextContent(
      WEIGHT_ADJUST_COPY.multiSubtitle
    );

    const groupA = within(screen.getByTestId('weight-adjust-group-A'));
    const groupB = within(screen.getByTestId('weight-adjust-group-B'));
    expect(groupA.getByTestId('weight-adjust-row-squat')).toBeTruthy();
    expect(groupA.getByTestId('weight-adjust-row-bench-press')).toBeTruthy();
    expect(groupA.getByTestId('weight-adjust-row-barbell-row')).toBeTruthy();
    expect(groupB.getByTestId('weight-adjust-row-overhead-press')).toBeTruthy();
    expect(groupB.getByTestId('weight-adjust-row-deadlift')).toBeTruthy();
    expect(screen.getAllByTestId('weight-adjust-row-squat')).toHaveLength(1);
    expect(screen.queryByTestId('weight-adjust-row-power-clean')).toBeNull();

    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(62.5)
    );
    expect(screen.getByTestId('weight-adjust-value-deadlift')).toHaveTextContent(
      formatWeightValueKg(35)
    );
    expect(screen.getByTestId('weight-adjust-value-bench-press')).toHaveTextContent(
      formatWeightValueKg(20)
    );
    expect(screen.getByTestId('weight-adjust-was-squat')).toHaveTextContent(
      formatWasWeightLabel(70)
    );
    expect(screen.queryByTestId('weight-adjust-was-bench-press')).toBeNull();

    // Cancel.
    const config = deriveEquipmentConfig(cloneDefaultSettings().equipment);
    const adjustSteps = getWeightAdjustStepsKg({
      ...config,
      currentWeightKg: 62.5,
    });
    const lowerSquatStep =
      adjustSteps[adjustSteps.indexOf(62.5) - 1];
    await fireEvent.press(screen.getByTestId('weight-adjust-minus-squat'));
    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(lowerSquatStep)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-cancel-button'));
    expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
    expect(screen.getByTestId('reentry-card')).toBeTruthy();
    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 70 });

    // Backdrop.
    await openSheet();
    await fireEvent.press(
      screen.getByTestId('weight-adjust-backdrop', {
        includeHiddenElements: true,
      })
    );
    expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
    expect(screen.getByTestId('reentry-card')).toBeTruthy();
    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 70 });

    // × close icon.
    await openSheet();
    await fireEvent.press(screen.getByTestId('weight-adjust-close-button'));
    expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
    expect(screen.getByTestId('reentry-card')).toBeTruthy();
    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 70 });

    // Escape / hardware back via Modal requestClose.
    await openSheet();
    await fireEvent(screen.getByTestId('weight-adjust-modal'), 'requestClose');
    expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
    expect(screen.getByTestId('reentry-card')).toBeTruthy();
    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 70 });
    expect(useSessionStore.getState().dismissedReentryForSessionId).toBeNull();
  });

  it('Save weights steps with 0.5 kg micro-plates, updates baselines, records dismissal, and refreshes preview', async () => {
    seedReentry({
      days: 21,
      id: 'session-2',
      dismissed: 'session-old',
      liftWeights: { squat: 70 },
    });
    const defaults = cloneDefaultSettings();
    await act(async () => {
      setEquipment({
        ...defaults.equipment,
        environment: 'commercial',
        commercialPlates: [...DEFAULT_COMMERCIAL_PLATES, 0.5],
      });
    });
    const screen = await renderLaunch();
    expect(screen.getByText(formatRepsWeight(5, 30))).toBeTruthy();

    await fireEvent.press(screen.getByTestId('reentry-pick-own-button'));
    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(63)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-plus-squat'));
    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(63.5)
    );
    expect(screen.getByTestId('weight-adjust-was-squat')).toHaveTextContent(
      formatWasWeightLabel(70)
    );

    startAckTimers();
    await fireEvent.press(screen.getByTestId('weight-adjust-save-button'));

    expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
    expect(screen.queryByTestId('reentry-card')).toBeNull();
    expect(screen.getByTestId('reentry-ack')).toBeTruthy();
    expect(screen.getByTestId('reentry-ack-message')).toHaveTextContent(
      REENTRY_ACK_COPY.saveMessage
    );
    expect(screen.queryByTestId('reentry-ack-undo')).toBeNull();
    expect(screen.queryByTestId('reentry-pick-own-button')).toBeNull();
    const expectedWeights = {
      squat: 63.5,
      'bench-press': 20,
      'barbell-row': 27,
      'overhead-press': 20,
      deadlift: 36,
    };
    const state = useSessionStore.getState();
    expect(state.liftWeights).toEqual(expectedWeights);
    expect(state.dismissedReentryForSessionId).toBe('session-2');
    expect(screen.getByText(formatRepsWeight(5, 25))).toBeTruthy();
    expect(
      textContent(
        within(screen.getByTestId('launch-barbell-sleeve')).getByTestId(
          'plate-label-keep-0'
        )
      )
    ).toBe(formatWeightKg(2.5));

    await flushProgressionPersistence();
    await flushReentryDismissalPersistence();
    expect(await loadProgressionState()).toMatchObject({
      version: 1,
      liftWeights: expectedWeights,
    });
    expect(await loadReentryDismissal()).toBe('session-2');

    await finishAckCollapse();
    expect(screen.queryByTestId('reentry-ack')).toBeNull();
    expect(screen.queryByTestId('reentry-card')).toBeNull();
  });

  it('uses the sheet trigger accessibility copy for the step buttons', async () => {
    seedReentry({ days: 21 });
    const screen = await renderLaunch();
    await fireEvent.press(screen.getByTestId('reentry-pick-own-button'));
    expect(
      screen.getByTestId('weight-adjust-close-button').props
        .accessibilityLabel
    ).toBe(WEIGHT_ADJUST_COPY.closeAccessibilityLabel);
    expect(
      screen.getByTestId('weight-adjust-minus-squat').props
        .accessibilityLabel
    ).toBe(
      formatDecreaseWeightAccessibilityLabel(
        sentenceCaseLiftName('squat')
      )
    );
    expect(
      screen.getByTestId('weight-adjust-plus-squat').props
        .accessibilityLabel
    ).toBe(
      formatIncreaseWeightAccessibilityLabel(
        sentenceCaseLiftName('squat')
      )
    );
  });
});
