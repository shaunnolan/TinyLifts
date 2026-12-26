import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { STATUS_PILL_COLORS } from '../components/ui';
import {
  formatActiveSetPill,
  formatEmptyBarReadySubtext,
  formatRepsWeight,
  formatRoundedWeightNote,
  formatRestStatusLabel,
  formatStationContextPill,
  formatStationCtaLabel,
  formatStationShiftHeader,
  formatStationStatusLine,
  sentenceCaseLiftName,
} from '../copy/format';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import {
  CUE_MODE_META,
  EXERCISE_TRANSITION_COPY,
  formatExerciseTransitionCtaLabel,
  formatExerciseTransitionTargetLine,
  REST_EXTEND_LABEL,
  REST_SKIP_LABEL,
} from '../copy/restCopy';
import { CHECKMARK } from '../copy/launchCopy';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  STATION_SHIFT_COPY,
  STATION_SHIFT_POLICY,
} from '../copy/stationShiftCopy';
import {
  describePlatesForUnload,
  describePlatesPerSide,
} from '../program/stationShift';
import {
  expandPlanSets,
  generateSessionPlan,
  LIFT_NAMES,
} from '../program/programEngine';
import { STATION_ENVIRONMENT_STORAGE_KEY } from '../storage/stationPreferenceStorage';
import {
  hydrateStationEnvironment,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { darkPalette, fontFamilies, lightPalette } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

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
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 0,
    completedSets: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    restEndsAt: null,
    restCuePlayed: false,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    restCueScheduledFor: null,
    lastSetUndo: null,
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

const squatLabel = sentenceCaseLiftName('squat');
const benchPressLabel = sentenceCaseLiftName('bench-press');
const overheadPressLabel = sentenceCaseLiftName('overhead-press');
const barbellRowLabel = sentenceCaseLiftName('barbell-row');

const bannedStepPhrasePattern = new RegExp(
  STATION_SHIFT_POLICY.bannedStepPhrases.join('|'),
  'i'
);
const legacyPhrasePattern = new RegExp(
  STATION_SHIFT_POLICY.legacyPhrases.join('|'),
  'i'
);
const benchMentionPattern = new RegExp(
  STATION_SHIFT_POLICY.benchMentionTerm,
  'i'
);
const separateStationBannedPattern =
  STATION_SHIFT_POLICY.bannedSeparateStationPattern;

describe('Station Shift flow', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    resetStore();
  });

  it('shows Station Shift after finishing a lift, updates with environment toggle, persists preference, and syncs the next stack', async () => {
    const liftWeights = { squat: 70 };
    const plan = generateSessionPlan(
      'stronglifts-5x5',
      'A',
      'half',
      undefined,
      liftWeights
    );
    const squatSets = expandPlanSets(plan, liftWeights).filter(
      (set) => set.liftId === 'squat'
    );
    const completedBeforeShift = squatSets.slice(0, -1).map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
    }));

    resetStore({
      phase: 'active',
      battery: 'half',
      liftWeights,
      completedSets: completedBeforeShift,
      loadedPlatesPerSideKg: [25],
    });

    const screen = await renderScreen();
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'work',
          ordinal: 3,
          totalInRole: 3,
        })
      )
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));

    expect(useSessionStore.getState().phase).toBe('stationShift');
    expect(screen.getByTestId('station-shift-screen')).toBeTruthy();

    // Neutral context pill, title, and sentence case copy.
    const pill = screen.getByTestId('station-context-pill');
    expect(
      screen.getByText(formatStationContextPill(squatLabel, benchPressLabel))
    ).toBeTruthy();
    expect(flattenedStyle(pill).borderWidth).toBe(0);
    expect(flattenedStyle(pill).backgroundColor).toBe(
      STATUS_PILL_COLORS.light.passive.backgroundColor
    );
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
    const topRow = screen.getByTestId('station-top-row');
    expect(flattenedStyle(topRow)).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-start',
    });
    expect(topRow.children).toHaveLength(1);
    expect(pill.parent).toBe(topRow);
    expect(
      screen.getByText(formatStationShiftHeader(squatLabel, benchPressLabel))
    ).toBeTruthy();

    // Environment toggle stays neutral when unselected; selected uses Option A
    // mint fill, 1px emerald border, bold dark emerald text, and no tick.
    const sameRack = screen.getByTestId('station-env-same-rack');
    const separateStation = screen.getByTestId(
      'station-env-separate-station'
    );
    expect(sameRack.props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(separateStation.props.accessibilityState).toMatchObject({
      selected: false,
    });
    expect(flattenedStyle(sameRack)).toMatchObject({
      backgroundColor: lightPalette.selectionFill,
      borderColor: lightPalette.selectionBorder,
      borderWidth: 1,
    });
    const sameRackLabel = within(sameRack).getByText(
      STATION_SHIFT_COPY.environment.sameRack
    );
    expect(flattenedStyle(sameRackLabel)).toMatchObject({
      color: lightPalette.selectionInk,
      fontFamily: fontFamilies.bold,
    });
    expect(within(sameRack).queryByText(CHECKMARK)).toBeNull();
    expect(screen.queryByText(CHECKMARK)).toBeNull();
    expect(flattenedStyle(separateStation)).toMatchObject({
      backgroundColor: lightPalette.card,
      borderColor: lightPalette.border,
      borderWidth: 1,
    });

    // Transition plan banner is quiet/neutral, not emerald.
    const banner = screen.getByTestId('transition-plan-banner');
    expect(flattenedStyle(banner).backgroundColor).toBe(lightPalette.card);
    expect(flattenedStyle(banner).borderColor).toBe(lightPalette.border);

    // Uniform neutral step badges and monochrome step-type labels. Pins
    // adjustment steps are no longer part of the station shift plan.
    for (const stepNumber of [1, 2]) {
      const badge = screen.getByTestId(
        `station-step-number-${stepNumber}`
      );
      expect(flattenedStyle(badge).backgroundColor).toBe(lightPalette.canvas);
      expect(flattenedStyle(badge).borderColor).toBe(lightPalette.border);
      expect(flattenedStyle(badge).borderWidth).toBe(1);
      const numeral = within(badge).getByText(String(stepNumber));
      expect(flattenedStyle(numeral).color).toBe(lightPalette.inkPrimary);
      expect(flattenedStyle(numeral).fontVariant).toContain('tabular-nums');
    }
    expect(screen.getByTestId('station-step-type-1').props.children).toBe(
      STATION_SHIFT_COPY.stepKindLabels.unload
    );
    expect(screen.getByTestId('station-step-type-2').props.children).toBe(
      STATION_SHIFT_COPY.stepKindLabels.setup
    );
    expect(screen.queryByTestId('station-step-3')).toBeNull();
    expect(screen.queryByText(/J-cup|safeties/i)).toBeNull();
    expect(
      screen.queryByText(STATION_SHIFT_COPY.stepKindLabels.load)
    ).toBeNull();

    expect(
      screen.getByText(STATION_SHIFT_COPY.setup.rollBenchIntoRack)
    ).toBeTruthy();
    expect(
      screen.getByText(
        STATION_SHIFT_COPY.steps.removeAllToTree(
          describePlatesForUnload([25])
        )
      )
    ).toBeTruthy();
    expect(screen.queryByText(bannedStepPhrasePattern)).toBeNull();
    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: benchPressLabel,
          reps: 5,
          weightKg: 20,
          isEmptyBar: true,
          role: 'work',
          ordinal: 1,
        })
      )
    ).toBeTruthy();
    expect(screen.getByTestId('station-next-subtext')).toHaveTextContent(
      formatEmptyBarReadySubtext(20)
    );
    expect(screen.queryByText(legacyPhrasePattern)).toBeNull();
    expect(
      screen.getByTestId('continue-station-shift-button')
    ).toBeTruthy();
    expect(
      screen.getByText(formatStationCtaLabel(benchPressLabel))
    ).toBeTruthy();
    expect(
      flattenedStyle(screen.getByTestId('continue-station-shift-button'))
        .backgroundColor
    ).toBe(lightPalette.accentPrimary);

    // Toggle preference updates instructions immediately and persists.
    await fireEvent.press(screen.getByTestId('station-env-separate-station'));
    expect(
      screen.getByTestId('station-env-separate-station').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('station-env-same-rack').props.accessibilityState
    ).toMatchObject({ selected: false });
    const selectedSeparate = screen.getByTestId(
      'station-env-separate-station'
    );
    expect(flattenedStyle(selectedSeparate)).toMatchObject({
      backgroundColor: lightPalette.selectionFill,
      borderColor: lightPalette.selectionBorder,
      borderWidth: 1,
    });
    const selectedSeparateLabel = within(selectedSeparate).getByText(
      STATION_SHIFT_COPY.environment.separateStation
    );
    expect(flattenedStyle(selectedSeparateLabel)).toMatchObject({
      color: lightPalette.selectionInk,
      fontFamily: fontFamilies.bold,
    });
    expect(within(selectedSeparate).queryByText(CHECKMARK)).toBeNull();
    expect(
      flattenedStyle(screen.getByTestId('station-env-same-rack')).backgroundColor
    ).toBe(lightPalette.card);
    expect(
      screen.getByText(STATION_SHIFT_COPY.setup.moveToBenchStation)
    ).toBeTruthy();
    expect(
      screen.queryByText(STATION_SHIFT_COPY.setup.rollBenchIntoRack)
    ).toBeNull();
    expect(
      screen.getByText(
        STATION_SHIFT_COPY.directives.separateStation.moveToStationForEmptyTarget(
          STATION_SHIFT_COPY.stations.bench
        )
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        STATION_SHIFT_COPY.steps.unloadSourceBar(
          'squat bar',
          describePlatesForUnload([25])
        )
      )
    ).toBeTruthy();
    expect(screen.queryByText(separateStationBannedPattern)).toBeNull();
    expect(useSessionStore.getState().stationEnvironment).toBe(
      'separate-station'
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      STATION_ENVIRONMENT_STORAGE_KEY,
      'separate-station'
    );

    // Continuing opens the exercise transition rest card before Bench Press.
    await fireEvent.press(
      screen.getByTestId('continue-station-shift-button')
    );
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(useSessionStore.getState().pendingStationShift).toBeNull();
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(
      screen.getByText(formatRestStatusLabel(LIFT_NAMES['bench-press']))
    ).toBeTruthy();
    expect(screen.getByText(EXERCISE_TRANSITION_COPY)).toBeTruthy();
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
      screen.getByText(
        formatExerciseTransitionCtaLabel(LIFT_NAMES['bench-press'])
      )
    ).toBeTruthy();
    expect(screen.getByTestId('breather-skip-button')).toBeTruthy();
    expect(screen.queryByText(REST_EXTEND_LABEL)).toBeNull();
    expect(screen.queryByText(REST_SKIP_LABEL)).toBeNull();

    await fireEvent.press(screen.getByTestId('breather-skip-button'));
    expect(useSessionStore.getState().phase).toBe('active');
    // The transition rest card does not pre-commit the next target stack.
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['bench-press'], {
          role: 'work',
          ordinal: 1,
          totalInRole: 3,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
    const benchSleeve = within(screen.getByTestId('active-barbell-sleeve'));
    expect(benchSleeve.getByTestId('plate-change-each-side')).toHaveTextContent(
      PLATE_CHANGE_COPY.eachSide
    );
    expect(
      benchSleeve.getByTestId('plate-change-remove-token-0')
    ).toBeTruthy();
    expect(benchSleeve.queryByTestId('plate-change-add')).toBeNull();
    expect(benchSleeve.queryByTestId('plate-change-clear-bar')).toBeNull();
  });

  it('restores the persisted environment preference across restarts', async () => {
    const screen = await renderScreen();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();

    await AsyncStorage.setItem(
      STATION_ENVIRONMENT_STORAGE_KEY,
      'separate-station'
    );
    resetStore();
    expect(useSessionStore.getState().stationEnvironment).toBe('same-rack');

    await hydrateStationEnvironment();
    expect(useSessionStore.getState().stationEnvironment).toBe(
      'separate-station'
    );
  });

  it('does not pre-commit next target plates when continuing to the next lift', async () => {
    const plan = generateSessionPlan('stronglifts-5x5', 'A', 'full');
    const allSets = expandPlanSets(plan);
    const rowIndex = allSets.findIndex((set) => set.liftId === 'barbell-row');
    const completedBeforeRow = allSets.slice(0, rowIndex).map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
    }));

    resetStore({
      phase: 'stationShift',
      completedSets: completedBeforeRow,
      liftWeights: { 'barbell-row': 40 },
      stationEnvironment: 'separate-station',
      loadedPlatesPerSideKg: [10],
      pendingStationShift: {
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 40,
        toWeightKg: 40,
        nextReps: 5,
      },
    });

    const screen = await renderScreen();
    expect(screen.getByTestId('station-shift-screen')).toBeTruthy();
    expect(
      screen.getByText(STATION_SHIFT_COPY.directives.floorPlatform)
    ).toBeTruthy();
    expect(
      screen.getByText(
        STATION_SHIFT_COPY.steps.unloadSourceBarCompletely(
          'bench bar',
          describePlatesForUnload([10])
        )
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        STATION_SHIFT_COPY.steps.platformSeparate('barbell row')
      )
    ).toBeTruthy();
    expect(
      screen.queryByText(STATION_SHIFT_COPY.setup.clearBenchFromRack)
    ).toBeNull();
    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: barbellRowLabel,
          reps: 5,
          weightKg: 20,
          isEmptyBar: true,
          role: 'warmup',
          ordinal: 1,
        })
      )
    ).toBeTruthy();
    expect(screen.getByTestId('station-next-subtext')).toHaveTextContent(
      formatEmptyBarReadySubtext(20)
    );
    expect(screen.queryByText(legacyPhrasePattern)).toBeNull();
    expect(screen.queryByText(separateStationBannedPattern)).toBeNull();
    expect(
      screen.getByText(formatStationCtaLabel(barbellRowLabel))
    ).toBeTruthy();
    expect(screen.getByTestId('station-step-type-1').props.children).toBe(
      STATION_SHIFT_COPY.stepKindLabels.unload
    );
    expect(screen.getByTestId('station-step-type-2').props.children).toBe(
      STATION_SHIFT_COPY.stepKindLabels.setup
    );
    expect(screen.queryByTestId('station-step-3')).toBeNull();
    expect(screen.queryByText(/J-cup|safeties/i)).toBeNull();

    await fireEvent.press(
      screen.getByTestId('continue-station-shift-button')
    );

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([10]);
    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(
      screen.getByText(formatRestStatusLabel(LIFT_NAMES['barbell-row']))
    ).toBeTruthy();
    expect(
      screen.getByText(
        formatExerciseTransitionTargetLine({
          role: 'warmup',
          ordinal: 1,
          reps: 5,
          weightKg: 20,
        })
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        formatExerciseTransitionCtaLabel(LIFT_NAMES['barbell-row'])
      )
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('breather-skip-button'));
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.loadedPlatesPerSideKg).toEqual([10]);
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES['barbell-row'], {
          role: 'warmup',
          ordinal: 1,
          totalInRole: 3,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(screen.getByTestId('active-barbell-sleeve')).toBeTruthy();
    expect(
      within(screen.getByTestId('active-barbell-sleeve')).getByTestId(
        'plate-change-remove-token-0'
      )
    ).toBeTruthy();

    // The active sleeve after a station shift reuses the right-facing base
    // with the plate stack seated on the sleeve and no collar clamp.
    const shaft = screen.getByTestId('barbell-shaft');
    const flange = screen.getByTestId('barbell-flange');
    const sleeve = screen.getByTestId('barbell-sleeve');
    const plate = screen.getByTestId('plate-rect-remove-0');
    expect(Number(shaft.props.x)).toBeLessThan(Number(flange.props.x));
    expect(Number(flange.props.x)).toBeLessThan(Number(sleeve.props.x));
    expect(Number(plate.props.x)).toBeGreaterThanOrEqual(
      Number(sleeve.props.x)
    );
    expect(screen.queryByTestId('barbell-collar')).toBeNull();
  });

  it('never mentions a bench for Squat to Overhead Press transitions', async () => {
    resetStore({
      phase: 'stationShift',
      loadedPlatesPerSideKg: [20, 5],
      pendingStationShift: {
        fromLiftId: 'squat',
        toLiftId: 'overhead-press',
        fromWeightKg: 70,
        toWeightKg: 20,
        nextReps: 5,
      },
    });

    const screen = await renderScreen();
    expect(
      screen.getByText(
        formatStationContextPill(squatLabel, overheadPressLabel)
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        formatStationShiftHeader(squatLabel, overheadPressLabel)
      )
    ).toBeTruthy();
    expect(
      screen.getByText(STATION_SHIFT_COPY.setup.clearStandingSpace)
    ).toBeTruthy();
    expect(screen.queryByText(benchMentionPattern)).toBeNull();
    expect(
      screen.queryByText(STATION_SHIFT_COPY.setup.rollBenchIntoRack)
    ).toBeNull();
    expect(
      screen.queryByText(STATION_SHIFT_COPY.setup.clearBenchFromRack)
    ).toBeNull();
    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: overheadPressLabel,
          reps: 5,
          weightKg: 20,
          isEmptyBar: true,
        })
      )
    ).toBeTruthy();
    expect(screen.getByTestId('station-next-subtext')).toHaveTextContent(
      formatEmptyBarReadySubtext(20)
    );
    expect(
      screen.getByText(formatStationCtaLabel(overheadPressLabel))
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('station-env-separate-station'));
    expect(
      screen.getByText(STATION_SHIFT_COPY.setup.moveToPressStation)
    ).toBeTruthy();
    expect(screen.queryByText(benchMentionPattern)).toBeNull();
    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: overheadPressLabel,
          reps: 5,
          weightKg: 20,
          isEmptyBar: true,
        })
      )
    ).toBeTruthy();
  });

  it('uses neutral badges, pill, and banner in dark theme while reserving emerald for CTA and selected toggle', async () => {
    resetStore({
      phase: 'stationShift',
      loadedPlatesPerSideKg: [20, 5],
      pendingStationShift: {
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        toWeightKg: 20,
        nextReps: 5,
      },
    });

    const screen = await renderScreen('dark');

    expect(
      flattenedStyle(screen.getByTestId('station-context-pill')).borderWidth
    ).toBe(0);
    expect(
      flattenedStyle(screen.getByTestId('station-context-pill'))
        .backgroundColor
    ).toBe(STATUS_PILL_COLORS.dark.passive.backgroundColor);
    expect(
      flattenedStyle(screen.getByTestId('transition-plan-banner')).borderColor
    ).toBe(darkPalette.border);
    expect(
      flattenedStyle(screen.getByTestId('transition-plan-banner')).backgroundColor
    ).toBe(darkPalette.card);

    for (const stepNumber of [1, 2]) {
      const badge = screen.getByTestId(`station-step-number-${stepNumber}`);
      expect(flattenedStyle(badge).backgroundColor).toBe(darkPalette.canvas);
      expect(flattenedStyle(badge).borderColor).toBe(darkPalette.border);
      const numeral = within(badge).getByText(String(stepNumber));
      expect(flattenedStyle(numeral).color).toBe(darkPalette.inkPrimary);
    }
    expect(flattenedStyle(screen.getByTestId('station-step-type-1')).color).toBe(
      darkPalette.inkSecondary
    );

    const selectedEnv = screen.getByTestId('station-env-same-rack');
    const unselectedEnv = screen.getByTestId('station-env-separate-station');
    expect(flattenedStyle(selectedEnv)).toMatchObject({
      backgroundColor: darkPalette.selectionFill,
      borderColor: darkPalette.selectionBorder,
      borderWidth: 1,
    });
    const selectedEnvLabel = within(selectedEnv).getByText(
      STATION_SHIFT_COPY.environment.sameRack
    );
    expect(flattenedStyle(selectedEnvLabel)).toMatchObject({
      color: darkPalette.selectionInk,
      fontFamily: fontFamilies.bold,
    });
    expect(within(selectedEnv).queryByText(CHECKMARK)).toBeNull();
    expect(screen.queryByText(CHECKMARK)).toBeNull();
    expect(flattenedStyle(unselectedEnv)).toMatchObject({
      backgroundColor: darkPalette.card,
      borderColor: darkPalette.border,
      borderWidth: 1,
    });
    expect(
      flattenedStyle(screen.getByTestId('continue-station-shift-button'))
        .backgroundColor
    ).toBe(darkPalette.accentPrimary);
  });

  it('renders a custom 7 kg bar with nearest-available achieved weight everywhere and no hardcoded 20 kg', async () => {
    const config7 = deriveEquipmentConfig({
      ...DEFAULT_APP_SETTINGS.equipment,
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    resetStore({
      phase: 'stationShift',
      equipmentConfig: config7,
      loadedPlatesPerSideKg: [],
      // Workout A has no deadlift, so this seeded pending target is used as-is.
      pendingStationShift: {
        fromLiftId: 'squat',
        toLiftId: 'deadlift',
        fromWeightKg: 7,
        toWeightKg: 26,
        nextReps: 5,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
      },
    });

    const screen = await renderScreen();
    const deadliftLabel = sentenceCaseLiftName('deadlift');

    expect(screen.getByTestId('station-shift-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: deadliftLabel,
          reps: 5,
          weightKg: 27,
          isEmptyBar: false,
          role: 'warmup',
          ordinal: 1,
        })
      )
    ).toBeTruthy();
    expect(screen.getByTestId('station-next-rounded-note')).toHaveTextContent(
      formatRoundedWeightNote(27, 26)
    );
    expect(
      screen.getByText(STATION_SHIFT_COPY.steps.rackBarAlreadyEmpty(7))
    ).toBeTruthy();
    expect(
      screen.getByText(
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          describePlatesPerSide([10]),
          27,
          'deadlift'
        )
      )
    ).toBeTruthy();
    expect(screen.queryByText(/20 kg/)).toBeNull();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'keeps the Station shift status pill flush-left with no inline audio/mute toggle in %s at %spx',
    async (theme, width) => {
      resetStore({
        phase: 'stationShift',
        loadedPlatesPerSideKg: [20, 5],
        pendingStationShift: {
          fromLiftId: 'squat',
          toLiftId: 'bench-press',
          fromWeightKg: 70,
          toWeightKg: 20,
          nextReps: 5,
        },
      });

      const screen = await renderScreen(theme, width);
      const topRow = screen.getByTestId('station-top-row');
      expect(flattenedStyle(topRow)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
      });
      expect(topRow.children).toHaveLength(1);
      expect(
        within(topRow).getByTestId('station-context-pill')
      ).toBeTruthy();
      expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
      for (const meta of Object.values(CUE_MODE_META)) {
        expect(screen.queryByLabelText(meta.accessibilityLabel)).toBeNull();
      }
      screen.unmount();
    }
  );
});
