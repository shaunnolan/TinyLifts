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
import { WEIGHT_ADJUST_SHEET_COLORS } from '../components/WeightAdjustSheet';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import {
  ADJUST_TRIGGER_COPY,
  WEIGHT_ADJUST_COPY,
  formatWasWeightLabel,
  formatWeightValueKg,
} from '../copy/weightAdjustCopy';
import {
  formatRepsWeight,
  formatVolumeDeltaKg,
  sentenceCaseLiftName,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
import { computeBankedKg } from '../ledger/ledgerMath';
import {
  expandPlanSets,
  generateSessionPlan,
  type BatteryLevel,
  type CompletedSetRecord,
  type LiftId,
  type SessionPlan,
  type WorkoutId,
} from '../program/programEngine';
import { getWeightAdjustStepsKg } from '../program/reentry';
import type { WorkingWeightsKg } from '../program/liftWeights';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import {
  getPlateChange,
  solvePlateLoading,
} from '../solver/plateSolver';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
} from '../storage/progressionStorage';
import {
  clearReentryDismissalStorage,
  flushReentryDismissalPersistence,
} from '../storage/reentryDismissalStorage';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
} from '../theme/tokens';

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

function applyEquipment(
  overrides: Partial<EquipmentSettings> = {}
): EquipmentConfig {
  const equipment: EquipmentSettings = {
    ...cloneDefaultSettings().equipment,
    ...overrides,
  };
  const config = deriveEquipmentConfig(equipment);
  useSettingsStore.setState({
    theme: DEFAULT_APP_SETTINGS.theme,
    feedback: DEFAULT_APP_SETTINGS.feedback,
    equipment,
    hydrated: true,
  });
  useSessionStore.setState({ equipmentConfig: config });
  return config;
}

function resetStore(overrides: Record<string, unknown> = {}) {
  const defaults = cloneDefaultSettings();
  applyEquipment();
  usePreferencesStore.setState({
    cueMode: 'sound-and-haptics',
    preworkBreatherEnabled: false,
  });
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

async function renderScreen(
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

function buildPlan(
  workoutId: WorkoutId,
  battery: BatteryLevel,
  liftWeights: WorkingWeightsKg,
  config: EquipmentConfig
): SessionPlan {
  return generateSessionPlan(
    'stronglifts-5x5',
    workoutId,
    battery,
    {
      barWeightKg: config.barWeightKg,
      availablePlatesKg: config.availablePlatesKg,
      platePairLimits: config.platePairLimits,
      maxLoadKg: config.maxLoadKg,
    },
    liftWeights
  );
}

function completedSetsForLifts(
  plan: SessionPlan,
  liftWeights: WorkingWeightsKg,
  liftIds: readonly LiftId[]
): CompletedSetRecord[] {
  return expandPlanSets(plan, liftWeights)
    .filter((set) => liftIds.includes(set.liftId))
    .map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
      targetReps: set.reps,
      targetWeightKg: set.weightKg,
    }));
}

function completedWarmupsForLift(
  plan: SessionPlan,
  liftWeights: WorkingWeightsKg,
  liftId: LiftId
): CompletedSetRecord[] {
  return completedSetsForLifts(plan, liftWeights, [liftId]).filter(
    (set) => set.role === 'warmup'
  );
}

function platesForLastCompleted(
  completedSets: readonly CompletedSetRecord[],
  config: EquipmentConfig
): number[] {
  const last = completedSets[completedSets.length - 1];
  if (!last) {
    return [];
  }
  return solvePlateLoading({
    targetWeightKg: last.targetWeightKg ?? config.barWeightKg,
    barWeightKg: config.barWeightKg,
    availablePlatesKg: config.availablePlatesKg,
    platePairLimits: config.platePairLimits,
    mode: last.role === 'warmup' ? 'warmup' : 'workset',
  }).targetPlatesPerSideKg;
}

function seedActiveAtFirstWorkSet(options: {
  liftWeights?: WorkingWeightsKg;
  config?: EquipmentConfig;
  loadedPlatesPerSideKg?: number[];
  dismissedReentryForSessionId?: string | null;
} = {}) {
  resetStore();
  const config = options.config ?? applyEquipment();
  const liftWeights = options.liftWeights ?? {};
  const plan = buildPlan('A', 'full', liftWeights, config);
  const completedSets = completedWarmupsForLift(plan, liftWeights, 'squat');
  const loadedPlatesPerSideKg =
    options.loadedPlatesPerSideKg ??
    platesForLastCompleted(completedSets, config);
  useSessionStore.setState({
    phase: 'active',
    workoutId: 'A',
    battery: 'full',
    liftWeights,
    completedSets,
    loadedPlatesPerSideKg,
    equipmentConfig: config,
    dismissedReentryForSessionId:
      options.dismissedReentryForSessionId ?? null,
  });
  return { config, liftWeights, completedSets, loadedPlatesPerSideKg };
}

describe('Active work-set Adjust trigger and single-lift sheet flow', () => {
  beforeEach(async () => {
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    await flushReentryDismissalPersistence();
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    await clearReentryDismissalStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'shows the quiet Adjust trigger only on work sets and opens the single-lift sheet in %s at %spx',
    async (theme, width) => {
      resetStore({ liftWeights: { squat: 70 } });
      usePreferencesStore.setState({ preworkBreatherEnabled: true });
      const screen = await renderScreen(theme, width);
      const palette = theme === 'light' ? lightPalette : darkPalette;

      await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
      // Warm-up card: no Adjust.
      expect(screen.getByTestId('active-set-screen')).toBeTruthy();
      expect(screen.queryByTestId('adjust-weight-button')).toBeNull();

      for (let index = 0; index < 4; index += 1) {
        await fireEvent.press(screen.getByTestId('done-reps-button'));
      }
      // Pre-work breather: no Adjust.
      expect(useSessionStore.getState().phase).toBe('breather');
      expect(screen.getByTestId('breather-screen')).toBeTruthy();
      expect(screen.queryByTestId('adjust-weight-button')).toBeNull();
      await fireEvent.press(screen.getByTestId('breather-skip-button'));

      // Work set 1: Adjust sits on the heading row.
      expect(screen.getByTestId('active-set-screen')).toBeTruthy();
      const trigger = screen.getByTestId('adjust-weight-button');
      expect(trigger.props.accessibilityLabel).toBe(
        ADJUST_TRIGGER_COPY.accessibilityLabel
      );
      expect(trigger.props.accessibilityRole).toBe('button');
      expect(within(trigger).getByTestId('adjust-weight-pencil-icon')).toBeTruthy();
      const triggerLabel = within(trigger).getByText(
        ADJUST_TRIGGER_COPY.label
      );
      expect(flattenedStyle(trigger)).toMatchObject({
        backgroundColor: 'transparent',
        borderWidth: 0,
        minHeight: 44,
        minWidth: 44,
      });
      expect(flattenedStyle(trigger).minHeight).toBeGreaterThanOrEqual(44);
      expect(flattenedStyle(triggerLabel)).toMatchObject({
        color: palette.inkSecondary,
        fontSize: 13,
        fontFamily: fontFamilies.medium,
      });
      expect(flattenedStyle(triggerLabel).color).not.toBe(
        palette.accentPrimary
      );
      expect(
        within(screen.getByTestId('active-set-card')).getByText('Squat')
      ).toBeTruthy();
      expect(screen.queryByText(/Keep the .* on the bar/i)).toBeNull();

      await fireEvent.press(trigger);
      expect(screen.getByTestId('weight-adjust-title')).toHaveTextContent(
        sentenceCaseLiftName('squat')
      );
      expect(screen.getByTestId('weight-adjust-subtitle')).toHaveTextContent(
        WEIGHT_ADJUST_COPY.singleSubtitle
      );
      expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
        formatWeightValueKg(70)
      );
      expect(screen.getByTestId('weight-adjust-was')).toHaveTextContent(
        formatWasWeightLabel(70)
      );
      expect(screen.queryByTestId('weight-adjust-reset')).toBeNull();
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-sheet'))
          .backgroundColor
      ).toBe(WEIGHT_ADJUST_SHEET_COLORS[theme].surface);

      await fireEvent.press(screen.getByTestId('weight-adjust-cancel-button'));
      expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
      expect(useSessionStore.getState().liftWeights).toEqual({ squat: 70 });
      expect(screen.getByText(formatRepsWeight(5, 70))).toBeTruthy();

      // Rest screen: no Adjust.
      await fireEvent.press(screen.getByTestId('done-reps-button'));
      expect(useSessionStore.getState().phase).toBe('rest');
      expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
      expect(screen.queryByTestId('adjust-weight-button')).toBeNull();
    }
  );

  it('omits Adjust on Lift 2 and Lift 3 warm-up cards and on station shift', async () => {
    resetStore();
    const config = applyEquipment();
    const liftWeights = {
      'bench-press': 70,
      'barbell-row': 60,
    };
    const plan = buildPlan('A', 'full', liftWeights, config);

    const lift2Sets = completedSetsForLifts(plan, liftWeights, ['squat']);
    useSessionStore.setState({
      phase: 'active',
      liftWeights,
      completedSets: lift2Sets,
      loadedPlatesPerSideKg: platesForLastCompleted(lift2Sets, config),
    });
    const lift2 = await renderScreen();
    expect(lift2.getByTestId('active-set-screen')).toBeTruthy();
    expect(lift2.getByTestId('warmup-set-cue')).toBeTruthy();
    expect(lift2.queryByTestId('adjust-weight-button')).toBeNull();
    await lift2.unmount();

    resetStore();
    const config2 = applyEquipment();
    const lift3Weights = {
      'bench-press': 70,
      'barbell-row': 60,
    };
    const plan3 = buildPlan('A', 'full', lift3Weights, config2);
    const lift3Sets = completedSetsForLifts(plan3, lift3Weights, [
      'squat',
      'bench-press',
    ]);
    useSessionStore.setState({
      phase: 'active',
      liftWeights: lift3Weights,
      completedSets: lift3Sets,
      loadedPlatesPerSideKg: platesForLastCompleted(lift3Sets, config2),
    });
    const lift3 = await renderScreen();
    expect(lift3.getByTestId('active-set-screen')).toBeTruthy();
    expect(lift3.getByTestId('warmup-set-cue')).toBeTruthy();
    expect(lift3.queryByTestId('adjust-weight-button')).toBeNull();
    await lift3.unmount();

    resetStore({
      phase: 'stationShift',
      loadedPlatesPerSideKg: [25],
      pendingStationShift: {
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        toWeightKg: 20,
        nextReps: 5,
      },
    });
    const shift = await renderScreen();
    expect(shift.getByTestId('station-shift-screen')).toBeTruthy();
    expect(shift.queryByTestId('adjust-weight-button')).toBeNull();
  });

  it('applies weight to the current and remaining uncompleted sets, updates sleeve/plates/diff live, and preserves completed sets and Screen 5 math', async () => {
    const { config } = seedActiveAtFirstWorkSet({
      liftWeights: { squat: 70 },
      dismissedReentryForSessionId: 'session-keep',
    });
    const screen = await renderScreen();

    // Complete Work set 1 at 70 kg, then return from rest to Work set 2.
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('rest');
    await act(async () => {
      useSessionStore.getState().finishRest();
    });
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 70))).toBeTruthy();

    const loadedAfterWork1 = useSessionStore.getState().loadedPlatesPerSideKg;
    expect(loadedAfterWork1).toEqual([25]);
    const completedBeforeApply = JSON.parse(
      JSON.stringify(useSessionStore.getState().completedSets)
    ) as CompletedSetRecord[];
    const work1Before = completedBeforeApply.find(
      (set) => set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1
    );
    expect(work1Before?.targetWeightKg).toBe(70);

    const steps = getWeightAdjustStepsKg({
      ...config,
      currentWeightKg: 70,
    });
    const startIndex = steps.indexOf(70);
    const targetIndex = steps.indexOf(62.5);
    expect(startIndex).toBeGreaterThan(targetIndex);
    expect(targetIndex).toBeGreaterThanOrEqual(0);
    const targetWeightKg = steps[targetIndex];
    const presses = startIndex - targetIndex;

    await fireEvent.press(screen.getByTestId('adjust-weight-button'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(70)
    );
    expect(screen.getByTestId('weight-adjust-was')).toHaveTextContent(
      formatWasWeightLabel(70)
    );

    for (let index = 0; index < presses; index += 1) {
      await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    }
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(targetWeightKg)
    );
    expect(screen.getByTestId('weight-adjust-was')).toHaveTextContent(
      formatWasWeightLabel(70)
    );
    const reset = screen.getByTestId('weight-adjust-reset');
    await fireEvent.press(reset);
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(70)
    );
    expect(screen.queryByTestId('weight-adjust-reset')).toBeNull();
    for (let index = 0; index < presses; index += 1) {
      await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    }

    await fireEvent.press(screen.getByTestId('weight-adjust-apply-button'));

    // Sheet closes with no toast/confirmation modal.
    expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
    expect(screen.queryByTestId('weight-adjust-modal')).toBeNull();

    const state = useSessionStore.getState();
    expect(state.liftWeights).toEqual({ squat: targetWeightKg });
    expect(state.dismissedReentryForSessionId).toBe('session-keep');
    expect(state.completedSets).toEqual(completedBeforeApply);
    expect(
      state.completedSets.find(
        (set) =>
          set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1
      )?.targetWeightKg
    ).toBe(70);
    expect(state.loadedPlatesPerSideKg).toEqual(loadedAfterWork1);

    // Current + remaining uncompleted work sets for this exercise follow the new weight.
    const updatedPlan = buildPlan('A', 'full', state.liftWeights, config);
    const remainingWorkSets = expandPlanSets(updatedPlan, state.liftWeights)
      .filter((set) => set.liftId === 'squat' && set.role === 'work')
      .filter((set) => set.ordinal >= 2);
    expect(remainingWorkSets).toHaveLength(4);
    expect(
      remainingWorkSets.every((set) => set.weightKg === targetWeightKg)
    ).toBe(true);
    expect(screen.getByText(formatRepsWeight(5, targetWeightKg))).toBeTruthy();

    // Active card recomputes sleeve, target plates, and PlateChangeStrip diff
    // against the actual previous completed stack (25 kg per side).
    const expectedPlan = solvePlateLoading({
      targetWeightKg,
      barWeightKg: config.barWeightKg,
      availablePlatesKg: config.availablePlatesKg,
      platePairLimits: config.platePairLimits,
      currentPlatesPerSideKg: loadedAfterWork1,
      mode: 'workset',
    });
    const expectedTargetPlates = expectedPlan.targetPlatesPerSideKg;
    const expectedChange = getPlateChange(
      loadedAfterWork1,
      expectedTargetPlates
    );
    expect(expectedChange.add.length).toBeGreaterThan(0);
    expect(expectedChange.remove.length).toBeGreaterThan(0);

    const sleeve = within(screen.getByTestId('active-barbell-sleeve'));
    expect(sleeve.getByTestId('delta-add-span')).toBeTruthy();
    expect(sleeve.getByTestId('delta-add-arrow')).toBeTruthy();
    expectedTargetPlates.forEach((plateKg, index) => {
      const kind = index < expectedChange.unchangedCount ? 'keep' : 'add';
      expect(
        textContent(sleeve.getByTestId(`plate-label-${kind}-${index}`))
      ).toBe(formatWeightKg(plateKg));
    });
    expect(sleeve.queryByTestId('plate-change-none')).toBeNull();
    expect(sleeve.getByTestId('plate-change-add')).toBeTruthy();
    expect(sleeve.getByTestId('plate-change-remove')).toBeTruthy();
    expect(sleeve.getByTestId('plate-change-each-side')).toHaveTextContent(
      PLATE_CHANGE_COPY.eachSide
    );
    expectedChange.remove.forEach((plateKg, index) => {
      expect(
        within(
          sleeve.getByTestId(`plate-change-remove-token-${index}`)
        ).getByText(formatWeightKg(plateKg))
      ).toBeTruthy();
    });
    expectedChange.add.forEach((plateKg, index) => {
      expect(
        within(sleeve.getByTestId(`plate-change-add-token-${index}`)).getByText(
          formatWeightKg(plateKg)
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Keep the .* on the bar/i)).toBeNull();

    // Reopening initializes from the updated baseline with no Reset.
    await fireEvent.press(screen.getByTestId('adjust-weight-button'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(targetWeightKg)
    );
    expect(screen.getByTestId('weight-adjust-was')).toHaveTextContent(
      formatWasWeightLabel(targetWeightKg)
    );
    expect(screen.queryByTestId('weight-adjust-reset')).toBeNull();
    await fireEvent.press(screen.getByTestId('weight-adjust-cancel-button'));

    // Finish work sets 2–5 and bank the session for Screen 5 verification.
    for (let ordinal = 2; ordinal <= 5; ordinal += 1) {
      expect(screen.getByText(formatRepsWeight(5, targetWeightKg))).toBeTruthy();
      await fireEvent.press(screen.getByTestId('done-reps-button'));
      const afterDone = useSessionStore.getState();
      if (ordinal < 5) {
        expect(afterDone.phase).toBe('rest');
        await act(async () => {
          useSessionStore.getState().finishRest();
        });
      } else {
        expect(afterDone.phase).toBe('stationShift');
      }
    }
    await act(async () => {
      useSessionStore.getState().continueStationShift();
      useSessionStore.getState().finishBreather();
      useSessionStore.getState().bankSession();
    });
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    expect(screen.getByTestId('banked-screen')).toBeTruthy();

    const bankedState = useSessionStore.getState();
    const workSets = bankedState.completedSets.filter(
      (set) => set.liftId === 'squat' && set.role === 'work'
    );
    expect(workSets.map((set) => set.targetWeightKg)).toEqual([
      70,
      targetWeightKg,
      targetWeightKg,
      targetWeightKg,
      targetWeightKg,
    ]);
    expect(
      workSets.every(
        (set) => set.achievedWeightKg === set.targetWeightKg
      )
    ).toBe(true);
    expect(
      workSets.reduce(
        (sum, set) =>
          sum + set.reps * (set.achievedWeightKg ?? set.targetWeightKg ?? 0),
        0
      )
    ).toBe(5 * 70 + 4 * 5 * targetWeightKg);
    const expectedVolume = computeBankedKg(
      bankedState.completedSets,
      bankedState.targetWeightKg
    );
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(expectedVolume)
    );
    expect(
      textContent(screen.getByTestId('top-lift-medallion-weight'))
    ).toBe(formatWeightKg(70));
  });

  it('drops to the empty bar with Empty bar caption, Remove strip only, and no loading arrow', async () => {
    const { config, completedSets } = seedActiveAtFirstWorkSet({
      liftWeights: { squat: 30 },
    });
    const screen = await renderScreen();
    expect(completedSets.length).toBeGreaterThan(0);
    expect(screen.getByText(formatRepsWeight(5, 30))).toBeTruthy();

    const steps = getWeightAdjustStepsKg({
      ...config,
      currentWeightKg: 30,
    });
    const startIndex = steps.indexOf(30);
    const barIndex = steps.indexOf(config.barWeightKg);
    expect(barIndex).toBe(0);
    const presses = startIndex - barIndex;

    await fireEvent.press(screen.getByTestId('adjust-weight-button'));
    for (let index = 0; index < presses; index += 1) {
      await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    }
    const preview = screen.getByTestId('weight-adjust-sleeve-preview');
    expect(
      screen.getByTestId('weight-adjust-sleeve-caption')
    ).toHaveTextContent(WEIGHT_ADJUST_COPY.emptyBar);
    expect(within(preview).queryByTestId('weight-adjust-sleeve')).toBeNull();
    expect(within(preview).getByTestId('barbell-svg')).toBeTruthy();
    expect(within(preview).queryByTestId('delta-add-arrow')).toBeNull();
    expect(within(preview).queryByTestId('delta-add-span')).toBeNull();

    await fireEvent.press(screen.getByTestId('weight-adjust-apply-button'));

    expect(useSessionStore.getState().liftWeights).toEqual({ squat: 20 });
    expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
    const sleeve = within(screen.getByTestId('active-barbell-sleeve'));
    expect(sleeve.getByTestId('plate-change-remove')).toBeTruthy();
    expect(sleeve.queryByTestId('plate-change-add')).toBeNull();
    expect(sleeve.queryByTestId('plate-change-clear-bar')).toBeNull();
    expect(sleeve.queryByTestId('plate-change-none')).toBeNull();
    expect(sleeve.queryByTestId('delta-add-arrow')).toBeNull();
    expect(sleeve.queryByTestId('delta-add-cue')).toBeNull();
    expect(sleeve.queryByTestId('delta-add-span')).toBeNull();
    expect(sleeve.getByTestId('delta-remove-arrow')).toBeTruthy();
    expect(screen.queryByText(/Keep the .* on the bar/i)).toBeNull();
  });

  it('uses the bare empty sleeve and Clear bar collapse when the previous stack had four-plus plates', async () => {
    seedActiveAtFirstWorkSet({
      liftWeights: { squat: 30 },
      loadedPlatesPerSideKg: [25, 20, 15, 10],
    });
    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('adjust-weight-button'));
    for (let index = 0; index < 4; index += 1) {
      await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    }
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(20)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-apply-button'));

    expect(screen.queryByTestId('active-barbell-sleeve')).toBeNull();
    expect(screen.getByTestId('barbell-svg')).toBeTruthy();
    const emptySleeve = screen.getByTestId('empty-bar-sleeve');
    expect(flattenedStyle(emptySleeve)).toMatchObject({
      width: '100%',
      gap: 6,
    });
    expect(flattenedStyle(emptySleeve).paddingVertical).toBeUndefined();
    const clearBar = screen.getByTestId('plate-change-clear-bar');
    expect(clearBar).toHaveTextContent(PLATE_CHANGE_COPY.clearBar);
    expect(flattenedStyle(clearBar)).toMatchObject({
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
    });
    expect(screen.queryByTestId('plate-change-each-side')).toBeNull();
    expect(screen.queryByTestId('plate-change-add')).toBeNull();
    expect(screen.queryByTestId('plate-change-remove')).toBeNull();
    expect(screen.queryByTestId('delta-add-arrow')).toBeNull();
    expect(screen.queryByTestId('delta-add-span')).toBeNull();
    expect(screen.queryByTestId('delta-remove-arrow')).toBeNull();
  });

  it('keeps weights unchanged via Cancel, backdrop, ×, and requestClose', async () => {
    seedActiveAtFirstWorkSet();
    const screen = await renderScreen();
    const openSheet = async () => {
      await fireEvent.press(screen.getByTestId('adjust-weight-button'));
      expect(screen.getByTestId('weight-adjust-sheet')).toBeTruthy();
    };
    const expectUnchanged = () => {
      expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
      expect(useSessionStore.getState().liftWeights).toEqual({});
      expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
    };

    await openSheet();
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    await fireEvent.press(screen.getByTestId('weight-adjust-cancel-button'));
    expectUnchanged();

    await openSheet();
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    await fireEvent.press(
      screen.getByTestId('weight-adjust-backdrop', {
        includeHiddenElements: true,
      })
    );
    expectUnchanged();

    await openSheet();
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    await fireEvent.press(screen.getByTestId('weight-adjust-close-button'));
    expectUnchanged();

    await openSheet();
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    await fireEvent(screen.getByTestId('weight-adjust-modal'), 'requestClose');
    expectUnchanged();
  });

  it('resets the stall count only when single-lift Adjust actually changes the target weight', async () => {
    seedActiveAtFirstWorkSet({
      liftWeights: { squat: 70, 'bench-press': 40 },
    });
    useSessionStore.setState({
      stallCounts: { squat: 2, 'bench-press': 1, deadlift: 2 },
    });
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('adjust-weight-button'));
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    await fireEvent.press(screen.getByTestId('weight-adjust-apply-button'));

    expect(useSessionStore.getState().liftWeights.squat).toBe(67.5);
    expect(useSessionStore.getState().stallCounts).toEqual({
      'bench-press': 1,
      deadlift: 2,
    });

    // Re-applying the same weight is a no-op save that preserves the streak.
    await fireEvent.press(screen.getByTestId('adjust-weight-button'));
    await fireEvent.press(screen.getByTestId('weight-adjust-apply-button'));
    expect(useSessionStore.getState().liftWeights.squat).toBe(67.5);
    expect(useSessionStore.getState().stallCounts).toEqual({
      'bench-press': 1,
      deadlift: 2,
    });
  });
});
