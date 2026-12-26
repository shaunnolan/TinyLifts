import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { processColor, StyleSheet, Vibration } from 'react-native';
import * as ExpoAudio from 'expo-audio';
import {
  act,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  BREATHER_CTA_LABEL,
  BREATHER_DURATION_MS,
  formatBreatherTime,
  getBreatherProgress,
  getBreatherRemainingMs,
  isBreatherComplete,
} from '../breather/breatherTimer';
import { DELTA_ARROW_ADD_COLOR } from '../components/BarbellSleeve';
import { STATUS_PILL_COLORS } from '../components/ui';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatBreatherStatusLabel,
  formatBreatherTargetLine,
  formatDeltaInstruction,
  formatKeepCurrentWeightInstruction,
  formatSetPrescription,
  NEXT_CHANGE_PREFIX,
} from '../copy/format';
import {
  BREATHER_COPY,
  BREATHER_SKIP_LABEL,
  CUE_MODE_META,
  DELTA_PREVIEW_CAPTION,
  REST_EXTEND_LABEL,
  REST_SKIP_LABEL,
} from '../copy/restCopy';
import { formatWeightKg } from '../copy/weight';
import {
  expandPlanSets,
  generateSessionPlan,
} from '../program/programEngine';
import type { WorkingWeightsKg } from '../program/liftWeights';
import { REST_MISSED_REP_HEADLINE } from '../program/progression';
import { buildBreatherDeltaPreview } from '../rest/deltaPreview';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_COMMERCIAL_PLATES,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  hydratePreworkBreatherPreference,
  usePreferencesStore,
} from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { BREATHER_PREFERENCE_STORAGE_KEY } from '../storage/breatherPreferenceStorage';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
} from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;

async function renderScreen(
  theme: 'light' | 'dark' = 'light',
  width = 390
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
    battery: 'low',
    targetWeightKg: 20,
    // Explicit 70 kg Squat fixture for the 60→70 kg breather ramp scenario.
    liftWeights: { squat: 70 },
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    completedSets: [],
    lastSetFeedback: null,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: 0,
    restCuePlayed: false,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

function completedLowSquatWarmups(
  liftWeights: WorkingWeightsKg = { squat: 70 }
) {
  const plan = generateSessionPlan(
    'stronglifts-5x5',
    'A',
    'low',
    undefined,
    liftWeights
  );
  return expandPlanSets(plan, liftWeights)
    .filter((set) => set.role === 'warmup')
    .map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
      targetReps: set.reps,
      targetWeightKg: set.weightKg,
    }));
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never);
}

function resolvedColor(value: unknown): unknown {
  if (typeof value === 'object' && value !== null && 'payload' in value) {
    return (value as { payload: unknown }).payload;
  }
  return value;
}

function childTestID(children: ReadonlyArray<unknown>, index: number) {
  const child = children[index];
  if (!child || typeof child === 'string') {
    return undefined;
  }
  return (child as { props?: { testID?: string } }).props?.testID;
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

const workSetOne = {
  role: 'work' as const,
  ordinal: 1,
  totalInRole: 1,
};

const workSetOneOfThree = {
  role: 'work' as const,
  ordinal: 1,
  totalInRole: 3,
};

const workSetTwoOfThree = {
  role: 'work' as const,
  ordinal: 2,
  totalInRole: 3,
};

function expectSettledWorkSetSleeve(
  screen: Pick<Awaited<ReturnType<typeof render>>, 'getByTestId'>,
  expectedPlatesPerSideKg: readonly number[]
) {
  const sleeve = screen.getByTestId('active-barbell-sleeve');
  const sleeveQueries = within(sleeve);
  expect(sleeveQueries.queryByTestId('sleeve-instruction')).toBeNull();
  expect(
    sleeveQueries.getByTestId('plate-change-none')
  ).toHaveTextContent(PLATE_CHANGE_COPY.noChange);
  expect(sleeveQueries.queryByTestId('plate-change-remove')).toBeNull();
  expect(sleeveQueries.queryByTestId('plate-change-add')).toBeNull();
  expect(sleeveQueries.queryByTestId('delta-add-arrow')).toBeNull();
  expect(sleeveQueries.queryByTestId('delta-remove-arrow')).toBeNull();
  expect(sleeveQueries.queryByTestId('delta-add-span')).toBeNull();
  expect(sleeveQueries.queryAllByTestId(/^plate-group-add-/)).toHaveLength(0);
  expect(sleeveQueries.queryAllByTestId(/^plate-group-remove-/)).toHaveLength(0);
  expectedPlatesPerSideKg.forEach((plateKg, index) => {
    expect(
      sleeveQueries.getByTestId(`plate-group-keep-${index}`)
    ).toBeTruthy();
    expect(
      textContent(sleeveQueries.getByTestId(`plate-label-keep-${index}`))
    ).toBe(formatWeightKg(plateKg));
    expect(
      Number(sleeveQueries.getByTestId(`plate-rect-keep-${index}`).props.opacity)
    ).toBe(1);
  });
}

describe('Pre-work set breather', () => {
  let vibrateSpy: jest.SpyInstance;

  beforeEach(() => {
    resetStore();
    usePreferencesStore.setState({ preworkBreatherEnabled: true });
    jest.clearAllMocks();
    vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('uses a 60-second zero-padded countdown and progress helpers', () => {
    expect(BREATHER_DURATION_MS).toBe(60_000);
    expect(formatBreatherTime(60_000)).toBe('01:00');
    expect(formatBreatherTime(59_000)).toBe('00:59');
    expect(formatBreatherTime(30_000)).toBe('00:30');
    expect(formatBreatherTime(0)).toBe('00:00');
    expect(getBreatherRemainingMs(60_000, 15_000)).toBe(45_000);
    expect(getBreatherProgress(60_000, 60_000)).toBe(1);
    expect(getBreatherProgress(30_000, 60_000)).toBe(0.5);
    expect(getBreatherProgress(0, 60_000)).toBe(0);
    expect(getBreatherProgress(70_000, 60_000)).toBe(1);
    expect(getBreatherProgress(-5_000, 60_000)).toBe(0);
    expect(isBreatherComplete(0)).toBe(true);
  });

  it.each(['light', 'dark'] as const)(
    'renders a calm neutral card, primary-ink timer, and shrinking progress bar in %s theme',
    async (theme) => {
      jest.useFakeTimers();
      jest.setSystemTime(baseTime);
      resetStore({
        phase: 'breather',
        completedSets: completedLowSquatWarmups(),
        loadedPlatesPerSideKg: [5, 5, 5, 5],
        breatherEndsAt: baseTime + BREATHER_DURATION_MS,
      });

      const palette = theme === 'light' ? lightPalette : darkPalette;
      const screen = await renderScreen(theme);
      const { getByTestId, getByText, queryByTestId } = screen;

      const cardStyle = flattenedStyle(getByTestId('breather-card'));
      expect(cardStyle.backgroundColor).toBe(palette.card);
      expect(cardStyle.borderColor).toBe(palette.border);
      expect(cardStyle.borderWidth).toBe(1);
      expect(cardStyle.borderRadius).toBe(12);
      expect(cardStyle.backgroundColor).not.toBe(palette.warningTint);
      expect(cardStyle.borderColor).not.toBe(palette.warningBorder);

      const countdown = getByTestId('breather-countdown');
      expect(countdown.props.children).toBe('01:00');
      const countdownStyle = flattenedStyle(countdown);
      expect(countdownStyle.color).toBe(palette.inkPrimary);
      expect(countdownStyle.color).not.toBe(palette.warningInk);
      expect(countdownStyle.fontFamily).toBe(fontFamilies.bold);
      expect(countdownStyle.fontSize).toBe(44);
      expect(countdownStyle.fontVariant).toEqual(['tabular-nums']);

      const bodyChildren = getByTestId('breather-card-body').children;
      expect(childTestID(bodyChildren, 0)).toBe('breather-countdown');
      expect(childTestID(bodyChildren, 1)).toBe('breather-progress-track');

      const trackStyle = flattenedStyle(
        getByTestId('breather-progress-track')
      );
      expect(trackStyle.height).toBe(8);
      expect(trackStyle.borderRadius).toBe(4);
      expect(trackStyle.backgroundColor).toBe(palette.border);
      const fillStyle = flattenedStyle(getByTestId('breather-progress-bar'));
      expect(fillStyle.height).toBe('100%');
      expect(fillStyle.borderRadius).toBe(4);
      expect(fillStyle.backgroundColor).toBe(palette.accentPrimary);
      expect(fillStyle.width).toBe('100%');

      await act(async () => {
        jest.advanceTimersByTime(1_000);
      });
      expect(getByTestId('breather-countdown').props.children).toBe('00:59');
      expect(
        flattenedStyle(getByTestId('breather-progress-bar')).width
      ).toBe(`${Math.round((59_000 / BREATHER_DURATION_MS) * 100)}%`);

      const pillStyle = flattenedStyle(getByTestId('breather-context-pill'));
      expect(pillStyle.backgroundColor).toBe(
        STATUS_PILL_COLORS[theme].passive.backgroundColor
      );
      expect(pillStyle.borderWidth).toBe(0);
      expect(getByText(formatBreatherStatusLabel('Squat'))).toBeTruthy();
      const topRow = getByTestId('breather-top-row');
      expect(flattenedStyle(topRow)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
      });
      expect(topRow.children).toHaveLength(1);
      expect(queryByTestId('cue-mode-toggle')).toBeNull();
      expect(queryByTestId('feedback-mute-toggle')).toBeNull();

      screen.unmount();
    }
  );

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'keeps the breather status pill flush-left with no inline audio/mute toggle in %s at %spx',
    async (theme, width) => {
      jest.useFakeTimers();
      jest.setSystemTime(baseTime);
      resetStore({
        phase: 'breather',
        completedSets: completedLowSquatWarmups(),
        loadedPlatesPerSideKg: [5, 5, 5, 5],
        breatherEndsAt: baseTime + BREATHER_DURATION_MS,
      });

      const screen = await renderScreen(theme, width);
      const row = screen.getByTestId('breather-top-row');
      expect(flattenedStyle(row)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
      });
      expect(row.children).toHaveLength(1);
      expect(within(row).getByTestId('breather-context-pill')).toBeTruthy();
      expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
      for (const meta of Object.values(CUE_MODE_META)) {
        expect(screen.queryByLabelText(meta.accessibilityLabel)).toBeNull();
      }
      screen.unmount();
    }
  );

  it('loads up with a live 60 → 70 kg barbell delta and hands Work set 1 over as a settled bar', async () => {
    const screen = await renderScreen();
    const {
      getByTestId,
      getByText,
      queryByTestId,
      queryByText,
    } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    const fixtureWeights = { squat: 70 };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'low',
      undefined,
      fixtureWeights
    );
    const warmupCount = expandPlanSets(plan, fixtureWeights).filter(
      (set) => set.liftId === 'squat' && set.role === 'warmup'
    ).length;
    for (let index = 0; index < warmupCount; index += 1) {
      await fireEvent.press(getByTestId('done-reps-button'));
      if (index < warmupCount - 1) {
        expect(useSessionStore.getState().phase).toBe('active');
      }
    }

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([
      5, 5, 5, 5,
    ]);
    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(getByTestId('breather-countdown').props.children).toBe(
      formatBreatherTime(BREATHER_DURATION_MS)
    );
    expect(getByText(BREATHER_COPY)).toBeTruthy();
    expect(getByText(formatBreatherTargetLine(5, 70))).toBeTruthy();
    expect(queryByText(DELTA_PREVIEW_CAPTION)).toBeNull();
    expect(queryByText(new RegExp(NEXT_CHANGE_PREFIX.trim()))).toBeNull();
    expect(queryByTestId('breather-delta-instruction')).toBeNull();
    expect(queryByText(BREATHER_SKIP_LABEL)).toBeNull();
    expect(
      within(getByTestId('breather-card-body')).queryAllByRole('button')
    ).toHaveLength(0);

    const deltaPreview = within(getByTestId('breather-delta-preview'));
    const sleeve = deltaPreview.getByTestId('breather-barbell-sleeve');
    const sleeveQueries = within(sleeve);
    expect(sleeveQueries.queryByTestId('plate-group-keep-0')).toBeNull();
    expect(sleeveQueries.getByTestId('plate-group-add-0')).toBeTruthy();
    expect(textContent(sleeveQueries.getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(25)
    );
    expect(sleeveQueries.queryByTestId('plate-group-remove-0')).toBeNull();
    expect(
      sleeveQueries.getByTestId('plate-change-each-side')
    ).toHaveTextContent(PLATE_CHANGE_COPY.eachSide);
    expect(
      sleeveQueries.getByTestId('plate-change-clear-bar')
    ).toHaveTextContent(PLATE_CHANGE_COPY.clearBar);
    expect(sleeveQueries.queryByTestId('plate-change-remove')).toBeNull();
    expect(
      sleeveQueries.queryAllByTestId(/^plate-change-remove-token-/)
    ).toHaveLength(0);
    const addStrip = within(sleeveQueries.getByTestId('plate-change-add'));
    expect(
      within(addStrip.getByTestId('plate-change-add-token-0')).getByText(
        formatWeightKg(25)
      )
    ).toBeTruthy();
    expect(sleeveQueries.queryByTestId('delta-badge-add')).toBeNull();
    expect(sleeveQueries.queryByTestId('delta-badge-remove')).toBeNull();
    expect(sleeveQueries.getByTestId('delta-add-span')).toBeTruthy();
    const arrowShaft = sleeveQueries.getByTestId('delta-add-arrow-shaft');
    expect(resolvedColor(arrowShaft.props.stroke)).toBe(
      processColor(DELTA_ARROW_ADD_COLOR)
    );
    expect(sleeveQueries.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(sleeveQueries.queryByTestId('sleeve-instruction')).toBeNull();
    expect(sleeveQueries.queryByTestId('sleeve-note')).toBeNull();

    const scroll = within(getByTestId('breather-screen-scroll'));
    expect(scroll.queryByTestId('breather-skip-button')).toBeNull();
    const cta = getByTestId('breather-skip-button');
    expect(getByText(BREATHER_CTA_LABEL)).toBeTruthy();
    const ctaStyle = flattenedStyle(cta);
    expect(ctaStyle.backgroundColor).toBe(lightPalette.accentPrimary);
    expect(ctaStyle.borderRadius).toBe(8);
    expect(ctaStyle.minHeight).toBe(52);
    const ctaLabelStyle = flattenedStyle(getByText(BREATHER_CTA_LABEL));
    expect(ctaLabelStyle.fontFamily).toBe(fontFamilies.semibold);
    expect(ctaLabelStyle.fontSize).toBe(16);
    expect(ctaLabelStyle.color).toBe(lightPalette.inkOnAccent);

    await fireEvent.press(cta);

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().breatherEndsAt).toBeNull();
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(getByText(formatActiveSetPill('Squat', workSetOne))).toBeTruthy();
    expect(getByText(formatSetPrescription(5, 70))).toBeTruthy();

    expectSettledWorkSetSleeve(screen, [25]);

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByTestId('battery-choice-screen')).toBeTruthy();
    await fireEvent.press(getByTestId('battery-choice-finish-button'));
    expect(getByTestId('banked-screen')).toBeTruthy();
  });

  it('renders Work set 1 after the breather as a settled bar matching Work set 2 of 3', async () => {
    resetStore({ battery: 'half' });
    const screen = await renderScreen();
    const { getByTestId, getByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    const fixtureWeights = { squat: 70 };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'half',
      undefined,
      fixtureWeights
    );
    const warmupCount = expandPlanSets(plan, fixtureWeights).filter(
      (set) => set.liftId === 'squat' && set.role === 'warmup'
    ).length;
    for (let index = 0; index < warmupCount; index += 1) {
      await fireEvent.press(getByTestId('done-reps-button'));
    }

    expect(useSessionStore.getState().phase).toBe('breather');
    await fireEvent.press(getByTestId('breather-skip-button'));

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(
      getByText(formatActiveSetPill('Squat', workSetOneOfThree))
    ).toBeTruthy();
    expectSettledWorkSetSleeve(screen, [25]);

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('rest');
    await act(async () => {
      useSessionStore.getState().finishRest();
    });

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(
      getByText(formatActiveSetPill('Squat', workSetTwoOfThree))
    ).toBeTruthy();
    expectSettledWorkSetSleeve(screen, [25]);
  });

  it('computes the target plate plan from the loaded stack for the breather', () => {
    const preview = buildBreatherDeltaPreview({
      upcomingSet: {
        liftName: 'Squat',
        role: 'work',
        ordinal: 1,
        totalInRole: 1,
        reps: 5,
      },
      setNumber: 5,
      currentWeightKg: 60,
      nextWeightKg: 70,
      barWeightKg: 20,
      availablePlatesKg: DEFAULT_COMMERCIAL_PLATES,
      currentPlatesPerSideKg: [20],
    });
    expect(preview.targetPlan.currentPlatesPerSideKg).toEqual([20]);
    expect(preview.targetPlan.targetPlatesPerSideKg).toEqual([25]);
    expect(preview.targetPlan.addPerSideKg).toBe(25);
    expect(preview.targetPlan.removePerSideKg).toBe(20);
    expect(preview.change).toBe('swap');
  });

  it('never falls back to Keep current weight in a breather delta preview', () => {
    const preview = buildBreatherDeltaPreview({
      upcomingSet: {
        liftName: 'Squat',
        role: 'work',
        ordinal: 1,
        totalInRole: 1,
        reps: 5,
      },
      setNumber: 5,
      currentWeightKg: 70,
      nextWeightKg: 70,
      currentPlatesPerSideKg: [20, 5],
    });
    expect(preview.change).toBe('increase');
    expect(preview.instruction).toBe(
      formatDeltaInstruction({ change: 'increase', addPerSideKg: 0 })
    );
    expect(preview.instruction).not.toBe(formatKeepCurrentWeightInstruction(5));
  });

  it('expires silently into Work set 1 with the committed stack and no cue, extras, or missed-rep banner', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore({
      phase: 'breather',
      completedSets: completedLowSquatWarmups(),
      loadedPlatesPerSideKg: [5, 5, 5, 5],
      breatherEndsAt: baseTime + BREATHER_DURATION_MS,
      lastSetFeedback: {
        liftId: 'squat',
        liftName: 'Squat',
        role: 'work',
        actualReps: 3,
        targetReps: 5,
        message: REST_MISSED_REP_HEADLINE,
      },
    });

    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId, queryByText } = screen;

    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(queryByText(REST_EXTEND_LABEL)).toBeNull();
    expect(queryByText(REST_SKIP_LABEL)).toBeNull();
    expect(queryByTestId('rest-snack-card')).toBeNull();
    expect(queryByTestId('rest-snack')).toBeNull();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(queryByTestId('single-cue-alert')).toBeNull();

    // Cross the suppressed T-minus 30s mark: no cue, alert, or vibration.
    await act(async () => {
      jest.advanceTimersByTime(30_250);
    });
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(queryByTestId('single-cue-alert')).toBeNull();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();

    // Expire the timer: silently land on Work set 1 with its stack committed.
    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().breatherEndsAt).toBeNull();
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(getByText(formatActiveSetPill('Squat', workSetOne))).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(queryByTestId('single-cue-alert')).toBeNull();
    expectSettledWorkSetSleeve(screen, [25]);
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();

    screen.unmount();
  });

  it('goes straight to an empty unchanged Work set 1 when working weight equals the bar weight', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 20 } });
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([]);
    expect(queryByTestId('breather-screen')).toBeNull();
    expect(getByText(formatActiveSetPill('Squat', workSetOne))).toBeTruthy();
    expect(getByText(formatSetPrescription(5, 20))).toBeTruthy();
    expect(queryByTestId('active-barbell-sleeve')).toBeNull();
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(getByTestId('plate-change-none')).toHaveTextContent(
      PLATE_CHANGE_COPY.noChange
    );
    expect(queryByTestId('plate-change-remove')).toBeNull();
    expect(queryByTestId('plate-change-add')).toBeNull();
    expect(queryByTestId('delta-add-arrow')).toBeNull();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('delta-add-span')).toBeNull();

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByTestId('battery-choice-screen')).toBeTruthy();
    await fireEvent.press(getByTestId('battery-choice-finish-button'));
    expect(getByTestId('banked-screen')).toBeTruthy();
  });

  it('always runs the 60-second breather after warm-ups despite a legacy saved false flag', async () => {
    await AsyncStorage.setItem(
      BREATHER_PREFERENCE_STORAGE_KEY,
      'false'
    );
    await hydratePreworkBreatherPreference();
    expect(usePreferencesStore.getState().preworkBreatherEnabled).toBe(true);
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    const screen = await renderScreen();
    const fixtureWeights = { squat: 70 };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'low',
      undefined,
      fixtureWeights
    );
    const warmupCount = expandPlanSets(plan, fixtureWeights).filter(
      (set) => set.role === 'warmup'
    ).length;

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    for (let index = 0; index < warmupCount; index += 1) {
      await fireEvent.press(screen.getByTestId('done-reps-button'));
    }
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(screen.getByTestId('breather-screen')).toBeTruthy();
    expect(screen.queryByTestId('rest-timer-screen')).toBeNull();
    expect(screen.getByTestId('breather-countdown').props.children).toBe(
      formatBreatherTime(BREATHER_DURATION_MS)
    );
    expect(screen.getByText(BREATHER_COPY)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('breather-skip-button'));
    expect(
      screen.getByText(formatActiveSetPill('Squat', workSetOne))
    ).toBeTruthy();
  });
});
