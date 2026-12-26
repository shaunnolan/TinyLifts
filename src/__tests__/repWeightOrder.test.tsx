import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  formatRepsWeight,
  formatStationStatusLine,
  sentenceCaseLiftName,
} from '../copy/format';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  expandPlanSets,
  generateSessionPlan,
} from '../program/programEngine';
import { useSessionStore } from '../store/sessionStore';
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
    restCueScheduledFor: null,
    lastSetUndo: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

describe('Rep × weight ordering', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetStore();
  });

  it('uses reps × weight on the launch card and active set display', async () => {
    resetStore({ liftWeights: { squat: 70 } });
    const screen = await renderScreen();

    expect(screen.getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(screen.queryByText(/30 kg × 5/)).toBeNull();

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));

    expect(screen.getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(screen.queryByText(/30 kg × 5/)).toBeNull();
  });

  it('uses reps × weight on the station shift next-target summary', async () => {
    resetStore({
      phase: 'stationShift',
      loadedPlatesPerSideKg: [20, 5],
      pendingStationShift: {
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        toWeightKg: 20,
        nextReps: 5,
        nextSetRole: 'work',
        nextSetOrdinal: 1,
      },
    });

    const screen = await renderScreen();

    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: sentenceCaseLiftName('bench-press'),
          reps: 5,
          weightKg: 20,
          isEmptyBar: true,
          role: 'work',
          ordinal: 1,
        })
      )
    ).toBeTruthy();
    expect(screen.queryByText(/20 kg × 5/)).toBeNull();
  });

  it('uses reps × weight for weighted station shift summaries', async () => {
    const plan = generateSessionPlan('stronglifts-5x5', 'B', 'full');
    const sets = expandPlanSets(plan);
    const deadliftIndex = sets.findIndex(
      (set) => set.liftId === 'deadlift'
    );
    const completedSets = sets.slice(0, deadliftIndex).map((set) => ({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
      targetReps: set.reps,
      targetWeightKg: set.weightKg,
    }));
    const deadliftFirstSet = sets[deadliftIndex];
    resetStore({
      phase: 'stationShift',
      workoutId: 'B',
      completedSets,
      loadedPlatesPerSideKg: [],
      pendingStationShift: {
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 20,
        toWeightKg: deadliftFirstSet.weightKg,
        nextReps: deadliftFirstSet.reps,
        nextSetRole: deadliftFirstSet.role,
        nextSetOrdinal: deadliftFirstSet.ordinal,
        nextSetTotalInRole: deadliftFirstSet.totalInRole,
      },
    });

    const screen = await renderScreen();

    expect(deadliftFirstSet.role).toBe('warmup');
    expect(deadliftFirstSet.ordinal).toBe(1);
    expect(deadliftFirstSet.weightKg).toBe(20);
    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: sentenceCaseLiftName('deadlift'),
          reps: deadliftFirstSet.reps,
          weightKg: deadliftFirstSet.weightKg,
          isEmptyBar: true,
          role: deadliftFirstSet.role,
          ordinal: deadliftFirstSet.ordinal,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText('Next: Deadlift — Empty bar (5 reps × 20 kg)')).toBeTruthy();
    expect(screen.queryByText(/20 kg × 5/)).toBeNull();
  });
});
