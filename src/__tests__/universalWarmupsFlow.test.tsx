import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { STATUS_PILL_COLORS } from '../components/ui';
import {
  ACTIVE_SET_COPY,
  FIRST_SET_LABELS,
  PLATE_CHANGE_COPY,
} from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatBreatherStatusLabel,
  formatBreatherTargetLine,
  formatDoneButtonLabel,
  formatFirstSetCardTitle,
  formatOptionalEmptyBarPrimerCue,
  formatRepsWeight,
  formatSetRoleLabel,
} from '../copy/format';
import { BREATHER_COPY } from '../copy/restCopy';
import {
  BatteryLevel,
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  LIFT_NAMES,
  PlanEquipmentOptions,
  ProgramId,
  SessionPlan,
  WorkoutId,
} from '../program/programEngine';
import { WorkingWeightsKg } from '../program/liftWeights';
import { generateWarmupRamp } from '../program/warmup';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
  EquipmentConfig,
} from '../settings/settings';
import { solvePlateLoading } from '../solver/plateSolver';
import {
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';
import { usePreferencesStore } from '../store/preferencesStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { darkPalette, lightPalette } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderScreen(theme: 'light' | 'dark' = 'light') {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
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
    restDurationMs: 0,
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

function buildPlan(
  programId: ProgramId,
  workoutId: WorkoutId,
  battery: BatteryLevel,
  liftWeights: WorkingWeightsKg,
  config: EquipmentConfig
): SessionPlan {
  return generateSessionPlan(
    programId,
    workoutId,
    battery,
    planOptions(config),
    liftWeights
  );
}

function completedSetsForLifts(
  plan: SessionPlan,
  liftWeights: WorkingWeightsKg,
  liftIds: readonly string[]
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

function lastCompletedPlates(
  completedSets: readonly CompletedSetRecord[],
  config: EquipmentConfig
): number[] {
  const last = completedSets[completedSets.length - 1];
  return solvePlateLoading({
    targetWeightKg: last.targetWeightKg ?? config.barWeightKg,
    barWeightKg: config.barWeightKg,
    availablePlatesKg: config.availablePlatesKg,
    platePairLimits: config.platePairLimits,
    mode: last.role === 'warmup' ? 'warmup' : 'workset',
  }).targetPlatesPerSideKg;
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

describe('Universal warm-ups for every exercise', () => {
  beforeEach(() => {
    resetStore();
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: true,
    });
    jest.clearAllMocks();
  });

  it('derives per-lift warm-up counts and counters from actual working weights', () => {
    const config = equipmentConfig();
    const liftWeights = { squat: 70, 'bench-press': 70, 'barbell-row': 60 };
    const plan = selectSessionPlan({
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      equipmentConfig: config,
      liftWeights,
    });
    expect(plan.exercises.map((exercise) => exercise.warmUpSets)).toEqual([
      4, 4, 4,
    ]);
    const withoutOverrides = selectSessionPlan({
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      equipmentConfig: config,
    });
    expect(
      withoutOverrides.exercises.map((exercise) => exercise.warmUpSets)
    ).toEqual([0, 0, 2]);

    const sets = expandPlanSets(plan, liftWeights);
    const benchWarmups = sets.filter(
      (set) => set.liftId === 'bench-press' && set.role === 'warmup'
    );
    expect(
      benchWarmups.map((set) => [set.key, set.ordinal, set.totalInRole])
    ).toEqual([
      ['bench-press:warmup:1', 1, 4],
      ['bench-press:warmup:2', 2, 4],
      ['bench-press:warmup:3', 3, 4],
      ['bench-press:warmup:4', 4, 4],
    ]);
    expect(benchWarmups.map((set) => [set.reps, set.weightKg])).toEqual([
      [5, 30],
      [5, 40],
      [3, 50],
      [2, 60],
    ]);
  });

  it.each(['light', 'dark'] as const)(
    'renders Lift 2 warm-ups with reset per-lift counters, primer cue, and identical warm-up card in %s theme',
    async (theme) => {
      const config = equipmentConfig();
      const liftWeights = { 'bench-press': 70 };
      const plan = buildPlan('stronglifts-5x5', 'A', 'full', liftWeights, config);
      const squatSets = completedSetsForLifts(plan, liftWeights, ['squat']);
      resetStore({
        phase: 'active',
        liftWeights,
        completedSets: squatSets,
        loadedPlatesPerSideKg: lastCompletedPlates(squatSets, config),
      });

      const screen = await renderScreen(theme);
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const benchWarmups = generateWarmupRamp(70, {
        barWeightKg: config.barWeightKg,
        availablePlatesKg: config.availablePlatesKg,
        platePairLimits: config.platePairLimits,
      });
      expect(benchWarmups).toHaveLength(4);

      expect(
        screen.getByText(
          formatActiveSetPill(LIFT_NAMES['bench-press'], {
            role: 'warmup',
            ordinal: 1,
            totalInRole: benchWarmups.length,
          })
        )
      ).toBeTruthy();
      expect(screen.getByText(LIFT_NAMES['bench-press'])).toBeTruthy();
      const pill = screen.getByTestId('active-set-status-pill');
      expect(flattenedStyle(pill)).toMatchObject({
        backgroundColor: STATUS_PILL_COLORS[theme].passive.backgroundColor,
        borderWidth: 0,
      });
      expect(screen.getByTestId('warmup-set-cue')).toHaveTextContent(
        ACTIVE_SET_COPY.warmupCue
      );
      expect(screen.getByTestId('empty-bar-primer-cue')).toHaveTextContent(
        formatOptionalEmptyBarPrimerCue(config.barWeightKg)
      );
      expect(
        flattenedStyle(screen.getByTestId('empty-bar-primer-cue')).color
      ).toBe(
        theme === 'light'
          ? lightPalette.inkSecondary
          : darkPalette.inkSecondary
      );
      const firstSteps = benchWarmups[0];
      expect(
        screen.getByText(formatRepsWeight(firstSteps.reps, firstSteps.weightKg))
      ).toBeTruthy();
      expect(screen.getByTestId('done-reps-button')).toHaveTextContent(
        formatDoneButtonLabel(firstSteps.reps, true)
      );
      expect(screen.queryByTestId('hit-fewer-reps-button')).toBeNull();
      expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();
      expect(screen.getByTestId('bank-today-button')).toBeTruthy();
      expect(flattenedStyle(screen.getByTestId('active-set-card')).backgroundColor).toBe(
        palette.card
      );

      await fireEvent.press(screen.getByTestId('done-reps-button'));
      expect(
        screen.getByText(
          formatActiveSetPill(LIFT_NAMES['bench-press'], {
            role: 'warmup',
            ordinal: 2,
            totalInRole: benchWarmups.length,
          })
        )
      ).toBeTruthy();
      expect(screen.queryByTestId('empty-bar-primer-cue')).toBeNull();
      expect(screen.getByTestId('warmup-set-cue')).toHaveTextContent(
        ACTIVE_SET_COPY.warmupCue
      );
      expect(screen.queryByTestId('hit-fewer-reps-button')).toBeNull();

      // Finishing the lift's ramp opens the intra-lift breather before Work
      // set 1, with Clear bar + Add because the warm-up stack is now >= 4 plates.
      for (let index = 1; index < benchWarmups.length; index += 1) {
        await fireEvent.press(screen.getByTestId('done-reps-button'));
      }
      expect(useSessionStore.getState().phase).toBe('breather');
      expect(screen.getByTestId('breather-screen')).toBeTruthy();
      expect(
        screen.getByText(formatBreatherStatusLabel(LIFT_NAMES['bench-press']))
      ).toBeTruthy();
      expect(screen.getByText(BREATHER_COPY)).toBeTruthy();
      expect(
        screen.getByText(formatBreatherTargetLine(5, 70))
      ).toBeTruthy();
      expect(
        screen.getByTestId('plate-change-clear-bar')
      ).toHaveTextContent(PLATE_CHANGE_COPY.clearBar);
      expect(screen.getByTestId('plate-change-add')).toBeTruthy();
      expect(screen.queryByTestId('plate-change-remove')).toBeNull();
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
      expect(screen.queryByTestId('warmup-set-cue')).toBeNull();
      expect(screen.getByTestId('hit-fewer-reps-button')).toBeTruthy();
    }
  );

  it('shows the primer cue on Lift 2 overhead press and hides it on deadlift warm-ups', async () => {
    const config = equipmentConfig();
    const liftWeights = { 'overhead-press': 70, deadlift: 100 };
    const plan = buildPlan('stronglifts-5x5', 'B', 'full', liftWeights, config);
    const squatSets = completedSetsForLifts(plan, liftWeights, ['squat']);
    resetStore({
      phase: 'active',
      workoutId: 'B',
      liftWeights,
      completedSets: squatSets,
      loadedPlatesPerSideKg: lastCompletedPlates(squatSets, config),
    });

    const first = await renderScreen();
    expect(
      first.getByText(
        formatActiveSetPill(LIFT_NAMES['overhead-press'], {
          role: 'warmup',
          ordinal: 1,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();
    expect(first.getByTestId('empty-bar-primer-cue')).toHaveTextContent(
      formatOptionalEmptyBarPrimerCue(config.barWeightKg)
    );
    await first.unmount();

    resetStore({
      phase: 'active',
      workoutId: 'B',
      liftWeights,
      completedSets: completedSetsForLifts(plan, liftWeights, [
        'squat',
        'overhead-press',
      ]),
      loadedPlatesPerSideKg: lastCompletedPlates(
        completedSetsForLifts(plan, liftWeights, ['squat', 'overhead-press']),
        config
      ),
    });
    const deadliftWarmups = expandPlanSets(plan, liftWeights).filter(
      (set) => set.liftId === 'deadlift' && set.role === 'warmup'
    );
    expect(deadliftWarmups).toHaveLength(4);
    const second = await renderScreen();
    expect(
      second.getByText(
        formatActiveSetPill(LIFT_NAMES.deadlift, {
          role: 'warmup',
          ordinal: 1,
          totalInRole: deadliftWarmups.length,
        })
      )
    ).toBeTruthy();
    expect(second.getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
    expect(second.queryByTestId('empty-bar-primer-cue')).toBeNull();
  });

  it('opens secondary lifts directly on Work set 1 when they generate 0 warm-ups', async () => {
    const config = equipmentConfig();
    const liftWeights = { 'bench-press': 20, 'barbell-row': 20 };
    const plan = buildPlan('stronglifts-5x5', 'A', 'full', liftWeights, config);
    const priorSets = completedSetsForLifts(plan, liftWeights, [
      'squat',
      'bench-press',
    ]);
    resetStore({
      phase: 'active',
      liftWeights,
      completedSets: priorSets,
      loadedPlatesPerSideKg: lastCompletedPlates(priorSets, config),
    });

    const screen = await renderScreen();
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
    expect(screen.queryByTestId('empty-bar-primer-cue')).toBeNull();
    expect(screen.getByTestId('done-reps-button')).toHaveTextContent(
      formatDoneButtonLabel(5, false)
    );
    expect(screen.getByTestId('hit-fewer-reps-button')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
  });

  it('keeps the homepage preview on Lift 1 even when Lift 2 uses heavier working weights', async () => {
    resetStore({
      phase: 'launch',
      liftWeights: { 'bench-press': 70, 'barbell-row': 60 },
    });
    const screen = await renderScreen();
    expect(
      screen.getByText(
        formatFirstSetCardTitle(
          LIFT_NAMES.squat,
          FIRST_SET_LABELS.emptyBar
        )
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 20))).toBeTruthy();
  });

  it('applies the same scaled ramp to Lift 2 and Lift 3 sets in sequence', () => {
    const config = equipmentConfig();
    const liftWeights = {
      'bench-press': 70,
      'barbell-row': 60,
    };
    const plan = buildPlan(
      'stronglifts-5x5',
      'A',
      'half',
      liftWeights,
      config
    );
    const sets = expandPlanSets(plan, liftWeights);
    const rowWarmups = sets.filter(
      (set) => set.liftId === 'barbell-row' && set.role === 'warmup'
    );
    expect(rowWarmups).toHaveLength(4);
    expect(rowWarmups.map((set) => set.totalInRole)).toEqual([4, 4, 4, 4]);
    expect(rowWarmups.map((set) => set.ordinal)).toEqual([1, 2, 3, 4]);
    expect(rowWarmups.map((set) => set.key)).toEqual([
      'barbell-row:warmup:1',
      'barbell-row:warmup:2',
      'barbell-row:warmup:3',
      'barbell-row:warmup:4',
    ]);
    expect(
      formatSetRoleLabel({
        role: rowWarmups[0].role,
        ordinal: rowWarmups[0].ordinal,
        totalInRole: rowWarmups[0].totalInRole,
      })
    ).toBe('Warm-up • Set 1 of 4');
  });
});
