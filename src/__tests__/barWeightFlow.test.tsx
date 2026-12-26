import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet } from 'react-native';
import {
  act,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  ACTIVE_SET_COPY,
  FIRST_SET_LABELS,
  PLATE_CHANGE_COPY,
} from '../copy/activeSetCopy';
import {
  COMPACT_PLATE_HEIGHT,
  COMPACT_PLATE_WIDTH,
} from '../components/BarbellSleeve';
import {
  formatActiveSetPill,
  formatBreatherTargetLine,
  formatEmptyBarSleeveAccessibilityLabel,
  formatFirstSetCardTitle,
  formatNextUpLabel,
  formatRepsWeight,
  formatRoundedWeightNote,
} from '../copy/format';
import { CUE_MODE_META } from '../copy/restCopy';
import { formatWeightKg } from '../copy/weight';
import { SETTINGS_OPEN_ACCESSIBILITY_LABEL } from '../copy/settingsCopy';
import { buildNextUp, DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  generateWarmupRamp,
  getCurrentPlannedSet,
  LIFT_NAMES,
} from '../program/programEngine';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_COMMERCIAL_PLATES,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import {
  getPlateChange,
  solvePlateLoading,
} from '../solver/plateSolver';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  selectSessionPlan,
  selectSetWeightKg,
  useSessionStore,
} from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';
import {
  clearLifetimeLedgerStorage,
} from '../storage/ledgerStorage';
import { clearProgressionStorage } from '../storage/progressionStorage';
import { ThemeProvider } from '../theme/ThemeProvider';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference="light">
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function applyEquipment(
  overrides: Partial<EquipmentSettings> = {}
): EquipmentConfig {
  const equipment: EquipmentSettings = {
    ...cloneDefaultSettings().equipment,
    ...overrides,
  };
  const equipmentConfig = deriveEquipmentConfig(equipment);
  useSettingsStore.setState({
    theme: DEFAULT_APP_SETTINGS.theme,
    feedback: DEFAULT_APP_SETTINGS.feedback,
    equipment,
    hydrated: true,
  });
  useSessionStore.setState({ equipmentConfig });
  return equipmentConfig;
}

function resetStore(overrides: Record<string, unknown> = {}) {
  applyEquipment();
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'low',
    targetWeightKg: 20,
    // Explicit 70 kg Squat fixture keeps the 7 kg bar ramp / 70 kg work
    // stack scenarios loaded; StrongLifts day-one defaults are bar-relative.
    liftWeights: { squat: 70 },
    stallCounts: {},
    sessionExtended: false,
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
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    ...overrides,
  });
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

function currentSessionPlan() {
  const state = useSessionStore.getState();
  return selectSessionPlan({
    programId: state.programId,
    workoutId: state.workoutId,
    battery: state.battery,
    equipmentConfig: state.equipmentConfig,
    liftWeights: state.liftWeights,
  });
}

async function completeWarmups(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  for (let guard = 0; guard < 12; guard += 1) {
    const state = useSessionStore.getState();
    if (state.phase !== 'active') {
      break;
    }
    const currentSet = getCurrentPlannedSet(
      currentSessionPlan(),
      state.completedSets,
      state.liftWeights
    );
    if (!currentSet || currentSet.role !== 'warmup') {
      break;
    }
    await fireEvent.press(screen.getByTestId('done-reps-button'));
  }
  if (useSessionStore.getState().phase === 'breather') {
    await fireEvent.press(screen.getByTestId('breather-skip-button'));
  }
  expect(useSessionStore.getState().phase).toBe('active');
}

describe('Bar weight and plate profile flow', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: true,
    });
    resetStore();
    jest.clearAllMocks();
  });

  it.each(['commercial', 'home'] as const)(
    'uses the 7 kg bar warm-up ramp with every set below the work weight in %s mode',
    (environment) => {
      const equipmentConfig = applyEquipment({
        environment,
        barWeightKg: 7,
        barWeightPreset: 'custom',
        customBarWeightKg: 7,
      });
      expect(equipmentConfig.barWeightKg).toBe(7);

      const state = useSessionStore.getState();
      const plan = selectSessionPlan({
        programId: state.programId,
        workoutId: state.workoutId,
        battery: state.battery,
        equipmentConfig,
      });
      const sets = expandPlanSets(plan, state.liftWeights);
      const warmups = sets.filter((set) => set.role === 'warmup');
      const workSets = sets.filter((set) => set.role === 'work');

      expect(warmups.map((set) => set.weightKg)).toEqual([27, 37, 47, 62]);
      expect(warmups.every((set) => set.weightKg < 70)).toBe(true);
      expect(warmups.map((set) => set.weightKg)).toEqual(
        [...warmups.map((set) => set.weightKg)].sort((a, b) => a - b)
      );

      for (const warmup of warmups) {
        expect(
          selectSetWeightKg(
            { liftWeights: state.liftWeights, equipmentConfig },
            warmup
          )
        ).toBe(warmup.weightKg);
      }
      for (const workSet of workSets) {
        expect(
          selectSetWeightKg(
            { liftWeights: state.liftWeights, equipmentConfig },
            workSet
          )
        ).toBe(70);
      }
    }
  );

  it('generates 7 kg bar warm-ups for Lift 2 and Lift 3 from their working weights', () => {
    const equipmentConfig = applyEquipment({
      environment: 'commercial',
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    const liftWeights = {
      squat: 70,
      'bench-press': 50,
      'barbell-row': 40,
    };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'full',
      {
        barWeightKg: equipmentConfig.barWeightKg,
        availablePlatesKg: equipmentConfig.availablePlatesKg,
        platePairLimits: equipmentConfig.platePairLimits,
        maxLoadKg: equipmentConfig.maxLoadKg,
      },
      liftWeights
    );
    const sets = expandPlanSets(plan, liftWeights);
    for (const liftId of ['squat', 'bench-press', 'barbell-row'] as const) {
      const warmups = sets.filter(
        (set) => set.liftId === liftId && set.role === 'warmup'
      );
      const expectedRamp = generateWarmupRamp(liftWeights[liftId], {
        barWeightKg: equipmentConfig.barWeightKg,
        availablePlatesKg: equipmentConfig.availablePlatesKg,
        platePairLimits: equipmentConfig.platePairLimits,
      });
      expect(warmups.length).toBeGreaterThan(0);
      expect(warmups.map((set) => set.weightKg)).toEqual(
        expectedRamp.map((step) => step.weightKg)
      );
      expect(
        warmups.every(
          (set) =>
            set.weightKg >= equipmentConfig.barWeightKg &&
            set.weightKg < liftWeights[liftId]
        )
      ).toBe(true);
      expect(
        warmups.every((set) => set.totalInRole === warmups.length)
      ).toBe(true);
    }
  });

  it('shows the 7 kg bar on Launch and Active, loads 7 kg bar plates, and banks a 7 kg next-up bookmark', async () => {
    resetStore({ battery: 'low' });
    const equipmentConfig = applyEquipment({
      environment: 'commercial',
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    expect(equipmentConfig.availablePlatesKg).toEqual(
      DEFAULT_COMMERCIAL_PLATES
    );

    const initial = useSessionStore.getState();
    const plan = selectSessionPlan({
      programId: initial.programId,
      workoutId: initial.workoutId,
      battery: initial.battery,
      equipmentConfig,
    });
    const sets = expandPlanSets(plan, initial.liftWeights);
    const warmups = sets.filter((set) => set.role === 'warmup');
    const workSet = sets.find((set) => set.role === 'work');
    expect(workSet).toBeDefined();
    expect(warmups.map((set) => set.weightKg)).toEqual([27, 37, 47, 62]);
    expect(warmups.every((set) => set.weightKg < workSet!.weightKg)).toBe(
      true
    );

    const screen = await renderScreen();
    const { getByTestId, getByText, getByLabelText, queryByTestId } = screen;

    expect(getByTestId('launch-screen')).toBeTruthy();
    expect(
      getByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeTruthy();
    expect(queryByTestId('cue-mode-toggle')).toBeNull();
    expect(queryByTestId('feedback-mute-toggle')).toBeNull();
    expect(
      getByText(
        formatFirstSetCardTitle(LIFT_NAMES.squat, FIRST_SET_LABELS.firstWarmup)
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 27))).toBeTruthy();
    expect(getByText(ACTIVE_SET_COPY.startFirstSet)).toBeTruthy();
    expect(
      textContent(
        within(getByTestId('launch-barbell-sleeve')).getByTestId(
          'plate-label-keep-0'
        )
      )
    ).toBe(formatWeightKg(10));

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();

    for (let index = 0; index < warmups.length; index += 1) {
      const warmup = warmups[index];
      const expectedWeightKg = selectSetWeightKg(
        { liftWeights: initial.liftWeights, equipmentConfig },
        warmup
      );
      expect(
        getByText(formatRepsWeight(warmup.reps, expectedWeightKg))
      ).toBeTruthy();
      expect(getByText(ACTIVE_SET_COPY.warmupCue)).toBeTruthy();
      const loaded = useSessionStore.getState().loadedPlatesPerSideKg;
      const expectedPlatePlan = solvePlateLoading({
        targetWeightKg: expectedWeightKg,
        barWeightKg: 7,
        availablePlatesKg: equipmentConfig.availablePlatesKg,
        platePairLimits: equipmentConfig.platePairLimits,
        currentPlatesPerSideKg: loaded,
        mode: 'warmup',
      });
      const sleeve = within(getByTestId('active-barbell-sleeve'));
      expectedPlatePlan.targetPlatesPerSideKg.forEach((plateKg, plateIndex) => {
        const kind =
          plateIndex < expectedPlatePlan.sharedPrefix.length
            ? 'keep'
            : 'add';
        expect(
          textContent(
            sleeve.getByTestId(`plate-label-${kind}-${plateIndex}`)
          )
        ).toBe(formatWeightKg(plateKg));
      });
      const change = getPlateChange(
        loaded,
        expectedPlatePlan.targetPlatesPerSideKg
      );
      if (change.remove.length > 0) {
        const removeStrip = within(sleeve.getByTestId('plate-change-remove'));
        change.remove.forEach((plateKg, tokenIndex) => {
          expect(
            within(
              removeStrip.getByTestId(
                `plate-change-remove-token-${tokenIndex}`
              )
            ).getByText(formatWeightKg(plateKg))
          ).toBeTruthy();
        });
      } else {
        expect(sleeve.queryByTestId('plate-change-remove')).toBeNull();
      }
      if (change.add.length > 0) {
        const addStrip = within(sleeve.getByTestId('plate-change-add'));
        change.add.forEach((plateKg, tokenIndex) => {
          expect(
            within(
              addStrip.getByTestId(`plate-change-add-token-${tokenIndex}`)
            ).getByText(formatWeightKg(plateKg))
          ).toBeTruthy();
        });
        expect(sleeve.getByTestId('delta-add-span')).toBeTruthy();
      } else {
        expect(sleeve.queryByTestId('plate-change-add')).toBeNull();
        expect(sleeve.queryByTestId('delta-add-span')).toBeNull();
      }

      await fireEvent.press(getByTestId('done-reps-button'));
    }

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();
    expect(
      getByText(formatBreatherTargetLine(workSet!.reps, 70))
    ).toBeTruthy();
    await fireEvent.press(getByTestId('breather-skip-button'));
    expect(useSessionStore.getState().phase).toBe('active');

    const loadedForWork = useSessionStore.getState().loadedPlatesPerSideKg;
    expect(loadedForWork).toEqual([25, 5, 1.25]);
    const expectedWorkPlan = solvePlateLoading({
      targetWeightKg: 70,
      barWeightKg: 7,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      currentPlatesPerSideKg: loadedForWork,
      mode: 'workset',
    });
    expect(expectedWorkPlan.targetPlatesPerSideKg).toEqual([25, 5, 1.25]);
    expect(expectedWorkPlan.achievedWeightKg).toBe(69.5);
    expect(expectedWorkPlan.note).toBe(formatRoundedWeightNote(69.5, 70));

    expect(getByText(formatRepsWeight(workSet!.reps, 70))).toBeTruthy();
    const workSleeve = within(getByTestId('active-barbell-sleeve'));
    expectedWorkPlan.targetPlatesPerSideKg.forEach((plateKg, plateIndex) => {
      expect(
        textContent(workSleeve.getByTestId(`plate-label-keep-${plateIndex}`))
      ).toBe(formatWeightKg(plateKg));
    });
    expect(getByTestId('active-set-rounded-note')).toHaveTextContent(
      expectedWorkPlan.note!
    );
    expect(
      workSleeve.getByTestId('plate-change-none')
    ).toHaveTextContent(PLATE_CHANGE_COPY.noChange);
    expect(workSleeve.queryByTestId('plate-change-add')).toBeNull();
    expect(workSleeve.queryByTestId('plate-change-remove')).toBeNull();
    expect(workSleeve.queryByTestId('delta-add-span')).toBeNull();

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByTestId('battery-choice-screen')).toBeTruthy();
    await fireEvent.press(getByTestId('battery-choice-finish-button'));
    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();

    const expectedNextUp = buildNextUp(
      'stronglifts-5x5',
      'A',
      undefined,
      undefined,
      7,
      {
        equipmentConfig,
        liftWeights: useSessionStore.getState().liftWeights,
      }
    );
    expect(expectedNextUp.weightKg).toBe(27);
    expect(expectedNextUp.label).toBe(
      formatNextUpLabel({
        workoutId: expectedNextUp.workoutId,
        liftName: expectedNextUp.liftName,
        reps: expectedNextUp.reps,
        weightKg: expectedNextUp.weightKg,
        firstSetLabel: expectedNextUp.firstSetLabel,
      })
    );
    expect(expectedNextUp.label).toContain(
      `(${expectedNextUp.reps} × ${formatWeightKg(27)} kg)`
    );
    expect(getByTestId('next-up-label')).toHaveTextContent(
      expectedNextUp.label
    );
  });

  it('clamps a planned bench weight below the 25 kg bar to the bar without mutating liftWeights', async () => {
    resetStore({ battery: 'full', liftWeights: {} });
    const equipmentConfig = applyEquipment({
      environment: 'commercial',
      barWeightKg: 25,
      barWeightPreset: 'custom',
      customBarWeightKg: 25,
    });

    const state = useSessionStore.getState();
    const plan = selectSessionPlan({
      programId: state.programId,
      workoutId: state.workoutId,
      battery: state.battery,
      equipmentConfig,
    });
    const completedSets: CompletedSetRecord[] = expandPlanSets(
      plan,
      state.liftWeights
    )
      .filter((set) => set.liftId === 'squat')
      .map((set) => ({
        liftId: set.liftId,
        role: set.role,
        ordinal: set.ordinal,
        reps: set.reps,
        targetReps: set.reps,
        targetWeightKg: selectSetWeightKg(
          { liftWeights: state.liftWeights, equipmentConfig },
          set
        ),
      }));
    useSessionStore.setState({
      phase: 'active',
      completedSets,
      loadedPlatesPerSideKg: [],
    });

    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId } = screen;

    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(
      getByText(
        formatActiveSetPill(LIFT_NAMES['bench-press'], {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 25))).toBeTruthy();
    expect(
      getByTestId('barbell-svg').props.accessibilityLabel
    ).toBe(formatEmptyBarSleeveAccessibilityLabel(25));
    expect(queryByTestId('active-barbell-sleeve')).toBeNull();
    expect(queryByTestId('active-set-rounded-note')).toBeNull();

    const benchSet = getCurrentPlannedSet(
      plan,
      useSessionStore.getState().completedSets,
      state.liftWeights
    );
    expect(benchSet?.liftId).toBe('bench-press');
    expect(
      selectSetWeightKg(
        { liftWeights: {}, equipmentConfig },
        benchSet!
      )
    ).toBe(25);
    expect(useSessionStore.getState().liftWeights).toEqual({});
  });

  it('shows the nearest-achievable note and leaves history untouched when planned work exceeds the home max load', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 120 } });
    const equipmentConfig = applyEquipment({ environment: 'home' });
    expect(equipmentConfig.maxLoadKg).toBe(97.5);
    expect(equipmentConfig.barWeightKg).toBe(20);

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await completeWarmups(screen);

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
    expect(screen.getByText(formatRepsWeight(5, 120))).toBeTruthy();

    const loaded = useSessionStore.getState().loadedPlatesPerSideKg;
    expect(loaded).toEqual([20, 10, 5, 2.5, 1.25]);
    const expectedPlan = solvePlateLoading({
      targetWeightKg: 120,
      barWeightKg: equipmentConfig.barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      currentPlatesPerSideKg: loaded,
      mode: 'workset',
    });
    expect(expectedPlan.achievedWeightKg).toBe(97.5);
    expect(expectedPlan.note).toBe(
      formatRoundedWeightNote(97.5, 120)
    );
    expect(screen.getByTestId('active-set-rounded-note')).toHaveTextContent(
      expectedPlan.note!
    );

    const sleeve = within(screen.getByTestId('active-barbell-sleeve'));
    expectedPlan.targetPlatesPerSideKg.forEach((plateKg, plateIndex) => {
      expect(
        textContent(sleeve.getByTestId(`plate-label-keep-${plateIndex}`))
      ).toBe(formatWeightKg(plateKg));
    });

    const state = useSessionStore.getState();
    expect(state.liftWeights).toEqual({ squat: 120 });
    expect(state.sessionHistory).toEqual([]);
    expect(state.sessionsBanked).toBe(0);
    expect(state.lastSession).toBeNull();
  });

  it('renders the 0.5 kg plate label on the active barbell sleeve', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 71 } });
    const equipmentConfig = applyEquipment({
      environment: 'commercial',
      commercialPlates: [...DEFAULT_COMMERCIAL_PLATES, 0.5],
    });
    expect(equipmentConfig.availablePlatesKg).toEqual([
      ...DEFAULT_COMMERCIAL_PLATES,
      0.5,
    ]);

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await completeWarmups(screen);

    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 71))).toBeTruthy();
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([
      25, 0.5,
    ]);

    const sleeve = within(screen.getByTestId('active-barbell-sleeve'));
    expect(textContent(sleeve.getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(25)
    );
    const halfLabel = sleeve.getByTestId('plate-label-keep-1');
    expect(textContent(halfLabel)).toBe(formatWeightKg(0.5));
    expect(Number(halfLabel.props.font.fontSize)).toBe(9);
    const halfRect = sleeve.getByTestId('plate-rect-keep-1');
    expect(Number(halfRect.props.width)).toBe(COMPACT_PLATE_WIDTH);
    expect(Number(halfRect.props.height)).toBe(COMPACT_PLATE_HEIGHT);
    expect(sleeve.queryByTestId('sleeve-note')).toBeNull();
  });

  it('keeps Settings flush-right in the Launch header with no inline audio/mute toggle', async () => {
    resetStore({ battery: 'low' });
    const screen = await renderScreen();
    const row = screen.getByTestId('launch-header-top-row');
    const rowStyle = StyleSheet.flatten(row.props.style as never) as Record<
      string,
      any
    >;

    expect(rowStyle).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    });
    expect(row.children).toHaveLength(2);
    expect(
      (row.children[1] as { props?: { testID?: string } }).props?.testID
    ).toBe('settings-entry-button');

    const settingsButton = screen.getByTestId('settings-entry-button');
    expect(settingsButton.parent).toBe(row);
    const buttonStyle = StyleSheet.flatten(
      settingsButton.props.style as never
    ) as Record<string, any>;
    expect(buttonStyle.width).toBeGreaterThanOrEqual(44);
    expect(buttonStyle.height).toBeGreaterThanOrEqual(44);

    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
    for (const meta of Object.values(CUE_MODE_META)) {
      expect(screen.queryByLabelText(meta.accessibilityLabel)).toBeNull();
    }
  });

  it('renders the settings entry only on Launch, never on Active, Breather, or Rest', async () => {
    resetStore({ battery: 'full' });
    const equipmentConfig = applyEquipment();
    const state = useSessionStore.getState();
    const plan = selectSessionPlan({
      programId: state.programId,
      workoutId: state.workoutId,
      battery: state.battery,
      equipmentConfig,
    });
    const squatWarmupCount = expandPlanSets(plan, state.liftWeights).filter(
      (set) => set.liftId === 'squat' && set.role === 'warmup'
    ).length;

    const screen = await renderScreen();
    expect(
      screen.getByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();

    for (let index = 0; index < squatWarmupCount; index += 1) {
      await fireEvent.press(screen.getByTestId('done-reps-button'));
    }
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(screen.getByTestId('breather-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();
    expect(screen.queryByTestId('settings-entry-button')).toBeNull();
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();

    await fireEvent.press(screen.getByTestId('breather-skip-button'));
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();
    expect(screen.queryByTestId('settings-entry-button')).toBeNull();
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();

    await act(async () => {
      useSessionStore.getState().finishRest();
    });
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.queryByLabelText(SETTINGS_OPEN_ACCESSIBILITY_LABEL)
    ).toBeNull();
  });
});
