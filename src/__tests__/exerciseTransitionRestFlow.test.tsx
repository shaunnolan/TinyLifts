import React from 'react';
import { StyleSheet, Vibration } from 'react-native';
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
  formatActiveSetPill,
  formatEmptyBarSleeveAccessibilityLabel,
  formatOptionalEmptyBarPrimerCue,
  formatRepsWeight,
  formatRestStatusLabel,
  formatStationStatusLine,
  sentenceCaseLiftName,
} from '../copy/format';
import { formatBreatherTime } from '../breather/breatherTimer';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import { STATION_SHIFT_COPY } from '../copy/stationShiftCopy';
import {
  CUE_MODE_META,
  EXERCISE_TRANSITION_COPY,
  formatExerciseTransitionCtaLabel,
  formatExerciseTransitionTargetLine,
  formatExerciseTransitionTimerAccessibilityLabel,
  REST_EXTEND_LABEL,
  REST_SKIP_LABEL,
} from '../copy/restCopy';
import {
  BatteryLevel,
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  LIFT_NAMES,
  LiftId,
  PlanEquipmentOptions,
  WorkoutId,
} from '../program/programEngine';
import { WorkingWeightsKg } from '../program/liftWeights';
import { REST_DURATION_MS } from '../rest/restTimer';
import { describePlatesPerSide } from '../program/stationShift';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
  EquipmentConfig,
} from '../settings/settings';
import { solvePlateLoading } from '../solver/plateSolver';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { lightPalette } from '../theme/tokens';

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

function equipmentConfig(): EquipmentConfig {
  return deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment);
}

function planOptions(config: EquipmentConfig): PlanEquipmentOptions {
  return {
    barWeightKg: config.barWeightKg,
    availablePlatesKg: config.availablePlatesKg,
    platePairLimits: config.platePairLimits,
    maxLoadKg: config.maxLoadKg,
  };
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
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    equipmentConfig: equipmentConfig(),
    ...overrides,
  });
}

function seededSets(
  sets: ReturnType<typeof expandPlanSets>
): CompletedSetRecord[] {
  return sets.map((set) => ({
    liftId: set.liftId,
    role: set.role,
    ordinal: set.ordinal,
    reps: set.reps,
    targetReps: set.reps,
    targetWeightKg: set.weightKg,
  }));
}

function seedStationShift(input: {
  workoutId?: WorkoutId;
  battery?: BatteryLevel;
  liftWeights: WorkingWeightsKg;
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromWeightKg: number;
  toWeightKg: number;
  equipmentConfig?: EquipmentConfig;
}) {
  const config = input.equipmentConfig ?? equipmentConfig();
  const workoutId = input.workoutId ?? 'A';
  const battery = input.battery ?? 'full';
  const plan = generateSessionPlan(
    'stronglifts-5x5',
    workoutId,
    battery,
    planOptions(config),
    input.liftWeights
  );
  const sets = expandPlanSets(plan, input.liftWeights);
  const nextLiftIndex = sets.findIndex(
    (set) => set.liftId === input.toLiftId
  );
  const nextFirstSet = sets[nextLiftIndex];
  const completedSets = seededSets(sets.slice(0, nextLiftIndex));
  const loadedPlatesPerSideKg = solvePlateLoading({
    targetWeightKg: input.fromWeightKg,
    barWeightKg: config.barWeightKg,
    availablePlatesKg: config.availablePlatesKg,
    platePairLimits: config.platePairLimits,
    mode: 'workset',
  }).targetPlatesPerSideKg;
  resetStore({
    phase: 'stationShift',
    workoutId,
    battery,
    liftWeights: input.liftWeights,
    completedSets,
    loadedPlatesPerSideKg,
    equipmentConfig: config,
    pendingStationShift: {
      fromLiftId: input.fromLiftId,
      toLiftId: input.toLiftId,
      fromWeightKg: input.fromWeightKg,
      toWeightKg: nextFirstSet?.weightKg ?? input.toWeightKg,
      nextReps: nextFirstSet?.reps ?? 5,
      nextSetRole: nextFirstSet?.role,
      nextSetOrdinal: nextFirstSet?.ordinal,
      nextSetTotalInRole: nextFirstSet?.totalInRole,
    },
  });
  return { config, plan, sets, completedSets, loadedPlatesPerSideKg };
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

async function continueFromStationShift(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  await fireEvent.press(screen.getByTestId('continue-station-shift-button'));
}

describe('Exercise-to-exercise transition rest card', () => {
  let vibrateSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    resetStore();
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: true,
    });
    jest.clearAllMocks();
    vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('uses the normal 3:00 rest duration, transition copy, warm-up target line, and clearBar reload preview', async () => {
    const setup = seedStationShift({
      liftWeights: { squat: 200, 'bench-press': 70 },
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 200,
      toWeightKg: 70,
    });
    expect(setup.loadedPlatesPerSideKg.length).toBeGreaterThanOrEqual(4);
    const screen = await renderScreen();

    // T4A: Station Shift targets the same actual first set (Warm-up 1 @ 30 kg)
    // that the Exercise Transition Rest Card opens on Continue.
    expect(screen.getByTestId('station-shift-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: sentenceCaseLiftName('bench-press'),
          reps: 5,
          weightKg: 30,
          isEmptyBar: false,
          role: 'warmup',
          ordinal: 1,
        })
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        STATION_SHIFT_COPY.steps.addPerSide(
          describePlatesPerSide([5]),
          30,
          'bench press'
        )
      )
    ).toBeTruthy();

    await continueFromStationShift(screen);

    const state = useSessionStore.getState();
    expect(state.phase).toBe('breather');
    expect(state.pendingStationShift).toBeNull();
    expect(state.breatherEndsAt).toBe(baseTime + REST_DURATION_MS);
    expect(state.restEndsAt).toBeNull();
    expect(state.loadedPlatesPerSideKg).toEqual(setup.loadedPlatesPerSideKg);
    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(screen.queryByTestId('breather-screen')).toBeNull();

    expect(
      screen.getByText(formatRestStatusLabel(LIFT_NAMES['bench-press']))
    ).toBeTruthy();
    expect(screen.getByText(EXERCISE_TRANSITION_COPY)).toBeTruthy();
    expect(
      screen.getByText(
        formatExerciseTransitionTargetLine({
          role: 'warmup',
          ordinal: 1,
          reps: 5,
          weightKg: 30,
        })
      )
    ).toBeTruthy();
    expect(
      screen.getByText(formatExerciseTransitionCtaLabel(LIFT_NAMES['bench-press']))
    ).toBeTruthy();

    // Normal work-set rest duration (03:00), not the 60-second breather.
    const countdown = screen.getByTestId('breather-countdown');
    expect(countdown.props.children).toBe(formatBreatherTime(REST_DURATION_MS));
    expect(countdown.props.accessibilityLabel).toBe(
      formatExerciseTransitionTimerAccessibilityLabel(
        formatBreatherTime(REST_DURATION_MS)
      )
    );
    expect(flattenedStyle(screen.getByTestId('breather-progress-bar')).width).toBe(
      '100%'
    );
    await act(async () => {
      jest.advanceTimersByTime(1_000);
    });
    expect(screen.getByTestId('breather-countdown').props.children).toBe(
      formatBreatherTime(REST_DURATION_MS - 1_000)
    );
    expect(
      flattenedStyle(screen.getByTestId('breather-progress-bar')).width
    ).toBe(
      `${Math.round(((REST_DURATION_MS - 1_000) / REST_DURATION_MS) * 100)}%`
    );

    // RestTimerScreen controls stay untouched; the transition card uses the
    // breather CTA/expiry affordance and suppresses the rest cue.
    expect(screen.queryByTestId('rest-timer-screen')).toBeNull();
    expect(screen.queryByTestId('rest-extend-button')).toBeNull();
    expect(screen.queryByTestId('rest-skip-button')).toBeNull();
    expect(screen.queryByText(REST_EXTEND_LABEL)).toBeNull();
    expect(screen.queryByText(REST_SKIP_LABEL)).toBeNull();
    expect(screen.queryByTestId('rest-snack-card')).toBeNull();
    expect(screen.queryByTestId('single-cue-alert')).toBeNull();
    const cardStyle = flattenedStyle(screen.getByTestId('breather-card'));
    expect(cardStyle.backgroundColor).toBe(lightPalette.card);
    expect(cardStyle.borderColor).toBe(lightPalette.border);

    // Heavy bar -> bench warm-up: quiet Clear bar + Each side + Add, with the
    // sleeve still showing the added plate arrow and emerald span.
    const preview = within(screen.getByTestId('breather-delta-preview'));
    const clearBar = preview.getByTestId('plate-change-clear-bar');
    expect(clearBar).toHaveTextContent(PLATE_CHANGE_COPY.clearBar);
    expect(flattenedStyle(clearBar)).toMatchObject({
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
    });
    expect(preview.queryByTestId('plate-change-remove')).toBeNull();
    expect(
      preview.getByTestId('plate-change-each-side')
    ).toHaveTextContent(PLATE_CHANGE_COPY.eachSide);
    const addStrip = within(preview.getByTestId('plate-change-add'));
    expect(addStrip.getByTestId('plate-change-add-token-0')).toBeTruthy();
    expect(flattenedStyle(preview.getByTestId('plate-change-add'))).toMatchObject(
      { width: '100%' }
    );
    expect(preview.getByTestId('breather-barbell-sleeve')).toBeTruthy();
    expect(preview.getByTestId('delta-add-arrow')).toBeTruthy();
    expect(preview.getByTestId('delta-add-span')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(screen.queryByTestId('single-cue-alert')).toBeNull();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('breather-skip-button'));

    const activeState = useSessionStore.getState();
    expect(activeState.phase).toBe('active');
    expect(activeState.breatherEndsAt).toBeNull();
    expect(activeState.restEndsAt).toBeNull();
    expect(activeState.loadedPlatesPerSideKg).toEqual(
      setup.loadedPlatesPerSideKg
    );
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['bench-press'], {
          role: 'warmup',
          ordinal: 1,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(screen.getByTestId('empty-bar-primer-cue')).toHaveTextContent(
      formatOptionalEmptyBarPrimerCue(20)
    );
    const activeSleeve = within(screen.getByTestId('active-barbell-sleeve'));
    expect(activeSleeve.getByTestId('plate-change-clear-bar')).toHaveTextContent(
      PLATE_CHANGE_COPY.clearBar
    );
    expect(activeSleeve.queryByTestId('plate-change-remove')).toBeNull();
    expect(activeSleeve.getByTestId('plate-change-add-token-0')).toBeTruthy();
    expect(activeSleeve.getByTestId('delta-add-arrow')).toBeTruthy();
    expect(activeSleeve.getByTestId('delta-add-span')).toBeTruthy();

    // Completing the first warm-up commits its actual plates for the next set.
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    const afterFirstSet = useSessionStore.getState();
    expect(afterFirstSet.phase).toBe('active');
    const expectedWarmupPlates = solvePlateLoading({
      targetWeightKg: 30,
      barWeightKg: setup.config.barWeightKg,
      availablePlatesKg: setup.config.availablePlatesKg,
      platePairLimits: setup.config.platePairLimits,
      currentPlatesPerSideKg: setup.loadedPlatesPerSideKg,
      mode: 'warmup',
    }).targetPlatesPerSideKg;
    expect(afterFirstSet.loadedPlatesPerSideKg).toEqual(expectedWarmupPlates);
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['bench-press'], {
          role: 'warmup',
          ordinal: 2,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'keeps transition rest and active top rows pill-only with no inline audio toggles in %s at %spx',
    async (theme, width) => {
      seedStationShift({
        liftWeights: { squat: 200, 'bench-press': 70 },
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 200,
        toWeightKg: 70,
      });
      const screen = await renderScreen(theme, width);
      await continueFromStationShift(screen);

      const transitionRow = screen.getByTestId('breather-top-row');
      expect(flattenedStyle(transitionRow)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
      });
      expect(transitionRow.children).toHaveLength(1);
      expect(
        within(transitionRow).getByTestId('breather-context-pill')
      ).toBeTruthy();
      expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
      for (const meta of Object.values(CUE_MODE_META)) {
        expect(screen.queryByLabelText(meta.accessibilityLabel)).toBeNull();
      }

      await fireEvent.press(screen.getByTestId('breather-skip-button'));
      expect(screen.getByTestId('active-set-screen')).toBeTruthy();
      const activeRow = screen.getByTestId('active-set-top-row');
      expect(flattenedStyle(activeRow)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
      });
      expect(activeRow.children).toHaveLength(1);
      expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
      screen.unmount();
    }
  );

  it('uses the normal delta preview for removals and 0-warm-up work-set fallback', async () => {
    const setup = seedStationShift({
      liftWeights: { 'bench-press': 40, 'barbell-row': 20 },
      fromLiftId: 'bench-press',
      toLiftId: 'barbell-row',
      fromWeightKg: 40,
      toWeightKg: 20,
    });
    const screen = await renderScreen();

    await continueFromStationShift(screen);

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(
      screen.getByText(formatRestStatusLabel(LIFT_NAMES['barbell-row']))
    ).toBeTruthy();
    expect(
      screen.getByText(
        formatExerciseTransitionTargetLine({
          role: 'work',
          ordinal: 1,
          reps: 5,
          weightKg: 20,
        })
      )
    ).toBeTruthy();
    expect(
      screen.getByText(formatExerciseTransitionCtaLabel(LIFT_NAMES['barbell-row']))
    ).toBeTruthy();

    // 40 kg Bench -> empty-bar Row: only one plate per side was loaded, so this
    // stays a normal LIFO removal rather than the 4+ plate Clear bar collapse.
    const preview = within(screen.getByTestId('breather-delta-preview'));
    expect(preview.queryByTestId('plate-change-clear-bar')).toBeNull();
    expect(preview.queryByTestId('plate-change-add')).toBeNull();
    expect(preview.getByTestId('plate-change-each-side')).toHaveTextContent(
      PLATE_CHANGE_COPY.eachSide
    );
    expect(preview.getByTestId('plate-change-remove')).toBeTruthy();
    expect(preview.getByTestId('plate-change-remove-token-0')).toBeTruthy();
    expect(preview.getByTestId('breather-barbell-sleeve')).toBeTruthy();
    expect(preview.getByTestId('delta-remove-arrow')).toBeTruthy();
    expect(preview.queryByTestId('delta-add-arrow')).toBeNull();

    await fireEvent.press(screen.getByTestId('breather-skip-button'));
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual(
      setup.loadedPlatesPerSideKg
    );
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['barbell-row'], {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(screen.queryByTestId('warmup-set-cue')).toBeNull();
    const activeSleeve = within(screen.getByTestId('active-barbell-sleeve'));
    expect(activeSleeve.queryByTestId('plate-change-clear-bar')).toBeNull();
    expect(activeSleeve.getByTestId('plate-change-remove-token-0')).toBeTruthy();
    expect(activeSleeve.getByTestId('delta-remove-arrow')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([]);
  });

  it('renders only a Clear bar strip and bare empty sleeve for a heavy bar to empty-bar target', async () => {
    const setup = seedStationShift({
      liftWeights: { squat: 200, 'bench-press': 20 },
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 200,
      toWeightKg: 20,
    });
    expect(setup.loadedPlatesPerSideKg.length).toBeGreaterThanOrEqual(4);
    const screen = await renderScreen();

    await continueFromStationShift(screen);

    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatExerciseTransitionTargetLine({
          role: 'work',
          ordinal: 1,
          reps: 5,
          weightKg: 20,
        })
      )
    ).toBeTruthy();
    const preview = within(screen.getByTestId('breather-delta-preview'));
    expect(preview.getByTestId('plate-change-clear-bar')).toHaveTextContent(
      PLATE_CHANGE_COPY.clearBar
    );
    expect(preview.queryByTestId('plate-change-each-side')).toBeNull();
    expect(preview.queryByTestId('plate-change-add')).toBeNull();
    expect(preview.queryByTestId('plate-change-remove')).toBeNull();
    expect(preview.queryByTestId('breather-barbell-sleeve')).toBeNull();
    expect(preview.queryByTestId('delta-add-arrow')).toBeNull();
    expect(preview.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(preview.queryByTestId('delta-add-span')).toBeNull();
    expect(
      preview.getByTestId('barbell-svg').props.accessibilityLabel
    ).toBe(formatEmptyBarSleeveAccessibilityLabel(20));
    const emptySleeve = preview.getByTestId('empty-bar-sleeve');
    expect(flattenedStyle(emptySleeve)).toMatchObject({
      width: '100%',
      gap: 6,
    });
    expect(flattenedStyle(emptySleeve).paddingVertical).toBeUndefined();
    expect(flattenedStyle(preview.getByTestId('plate-change-clear-bar'))).toMatchObject(
      {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
      }
    );

    await fireEvent.press(screen.getByTestId('breather-skip-button'));

    const activeState = useSessionStore.getState();
    expect(activeState.phase).toBe('active');
    expect(activeState.loadedPlatesPerSideKg).toEqual(
      setup.loadedPlatesPerSideKg
    );
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['bench-press'], {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(screen.queryByTestId('warmup-set-cue')).toBeNull();
    expect(screen.queryByTestId('empty-bar-primer-cue')).toBeNull();
    expect(screen.queryByTestId('active-barbell-sleeve')).toBeNull();
    expect(screen.getByTestId('barbell-svg').props.accessibilityLabel).toBe(
      formatEmptyBarSleeveAccessibilityLabel(20)
    );
    expect(screen.getByTestId('plate-change-clear-bar')).toHaveTextContent(
      PLATE_CHANGE_COPY.clearBar
    );
    expect(screen.queryByTestId('plate-change-each-side')).toBeNull();
    expect(screen.queryByTestId('plate-change-add')).toBeNull();
    expect(screen.queryByTestId('plate-change-remove')).toBeNull();
    expect(screen.queryByTestId('delta-add-arrow')).toBeNull();
    expect(screen.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(screen.queryByTestId('delta-add-span')).toBeNull();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([]);
  });

  it('shows Work set 1 and a bare empty sleeve when the next lift is at the 7 kg bar', async () => {
    const config7 = deriveEquipmentConfig({
      ...DEFAULT_APP_SETTINGS.equipment,
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    const setup = seedStationShift({
      equipmentConfig: config7,
      liftWeights: { squat: 150, 'bench-press': 7 },
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 150,
      toWeightKg: 7,
    });
    expect(setup.loadedPlatesPerSideKg.length).toBeGreaterThanOrEqual(4);
    const screen = await renderScreen();

    await continueFromStationShift(screen);

    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatExerciseTransitionTargetLine({
          role: 'work',
          ordinal: 1,
          reps: 5,
          weightKg: 7,
        })
      )
    ).toBeTruthy();
    expect(
      screen.queryByText(
        formatExerciseTransitionTargetLine({
          role: 'warmup',
          ordinal: 1,
          reps: 5,
          weightKg: 7,
        })
      )
    ).toBeNull();
    const preview = within(screen.getByTestId('breather-delta-preview'));
    expect(preview.getByTestId('plate-change-clear-bar')).toHaveTextContent(
      PLATE_CHANGE_COPY.clearBar
    );
    expect(preview.getByTestId('empty-bar-sleeve')).toBeTruthy();
    expect(preview.queryByTestId('breather-barbell-sleeve')).toBeNull();
    expect(preview.queryByTestId('delta-add-arrow')).toBeNull();
    expect(preview.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(preview.queryByTestId('delta-add-span')).toBeNull();
    expect(
      preview.getByTestId('barbell-svg').props.accessibilityLabel
    ).toBe(formatEmptyBarSleeveAccessibilityLabel(7));
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'keeps Clear bar + Add strips full-width on rest and active cards in %s at %spx',
    async (theme, width) => {
      seedStationShift({
        liftWeights: { squat: 200, 'bench-press': 70 },
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 200,
        toWeightKg: 70,
      });
      const screen = await renderScreen(theme, width);
      await continueFromStationShift(screen);

      const preview = within(screen.getByTestId('breather-delta-preview'));
      expect(
        flattenedStyle(preview.getByTestId('plate-change-clear-bar'))
      ).toMatchObject({ width: '100%' });
      expect(
        flattenedStyle(preview.getByTestId('plate-change-add'))
      ).toMatchObject({ width: '100%' });

      await fireEvent.press(screen.getByTestId('breather-skip-button'));
      const activeCard = within(screen.getByTestId('active-set-card'));
      expect(
        flattenedStyle(activeCard.getByTestId('plate-change-clear-bar'))
      ).toMatchObject({ width: '100%' });
      expect(
        flattenedStyle(activeCard.getByTestId('plate-change-add'))
      ).toMatchObject({ width: '100%' });
    }
  );

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'keeps the bare empty sleeve full-width on rest and active cards in %s at %spx',
    async (theme, width) => {
      seedStationShift({
        liftWeights: { squat: 200, 'bench-press': 20 },
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 200,
        toWeightKg: 20,
      });
      const screen = await renderScreen(theme, width);
      await continueFromStationShift(screen);

      const preview = within(screen.getByTestId('breather-delta-preview'));
      expect(
        flattenedStyle(preview.getByTestId('empty-bar-sleeve'))
      ).toMatchObject({ width: '100%', gap: 6 });
      expect(
        flattenedStyle(preview.getByTestId('plate-change-clear-bar'))
      ).toMatchObject({ width: '100%' });
      expect(preview.queryByTestId('plate-change-each-side')).toBeNull();

      await fireEvent.press(screen.getByTestId('breather-skip-button'));
      const activeCard = within(screen.getByTestId('active-set-card'));
      expect(
        flattenedStyle(activeCard.getByTestId('empty-bar-sleeve'))
      ).toMatchObject({ width: '100%', gap: 6 });
      expect(
        flattenedStyle(activeCard.getByTestId('plate-change-clear-bar'))
      ).toMatchObject({ width: '100%' });
    }
  );

  it('always shows the transition rest card regardless of the breather preference and expires silently at 0:00', async () => {
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    const setup = seedStationShift({
      liftWeights: { squat: 200, 'bench-press': 70 },
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 200,
      toWeightKg: 70,
    });
    const screen = await renderScreen();

    await continueFromStationShift(screen);

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(screen.getByTestId('breather-countdown').props.children).toBe(
      formatBreatherTime(REST_DURATION_MS)
    );

    await act(async () => {
      jest.advanceTimersByTime(REST_DURATION_MS - 31_000);
    });
    expect(screen.queryByTestId('single-cue-alert')).toBeNull();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(31_000);
    });

    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.breatherEndsAt).toBeNull();
    expect(state.restEndsAt).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(state.loadedPlatesPerSideKg).toEqual(setup.loadedPlatesPerSideKg);
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['bench-press'], {
          role: 'warmup',
          ordinal: 1,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();
    expect(screen.queryByTestId('single-cue-alert')).toBeNull();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
  });

  it('does not fabricate an increase for no-change empty-bar transitions', async () => {
    seedStationShift({
      liftWeights: { squat: 20, 'bench-press': 20 },
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 20,
      toWeightKg: 20,
    });
    const screen = await renderScreen();

    await continueFromStationShift(screen);

    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatExerciseTransitionTargetLine({
          role: 'work',
          ordinal: 1,
          reps: 5,
          weightKg: 20,
        })
      )
    ).toBeTruthy();
    const preview = within(screen.getByTestId('breather-delta-preview'));
    expect(preview.getByTestId('plate-change-none')).toHaveTextContent(
      PLATE_CHANGE_COPY.noChange
    );
    expect(preview.queryByTestId('plate-change-clear-bar')).toBeNull();
    expect(preview.queryByTestId('plate-change-add')).toBeNull();
    expect(preview.queryByTestId('plate-change-remove')).toBeNull();
    expect(preview.queryByTestId('delta-add-arrow')).toBeNull();
    expect(preview.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(preview.queryByTestId('breather-barbell-sleeve')).toBeNull();
    expect(
      preview.getByTestId('barbell-svg').props.accessibilityLabel
    ).toBe(formatEmptyBarSleeveAccessibilityLabel(20));

    await fireEvent.press(screen.getByTestId('breather-skip-button'));
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['bench-press'], {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(screen.getByTestId('plate-change-none')).toHaveTextContent(
      PLATE_CHANGE_COPY.noChange
    );
  });
});
