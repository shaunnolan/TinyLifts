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
        })
      )
    ).toBeTruthy();
    expect(screen.queryByText(/20 kg × 5/)).toBeNull();
  });

  it('uses reps × weight for weighted station shift summaries', async () => {
    resetStore({
      phase: 'stationShift',
      loadedPlatesPerSideKg: [20, 5],
      pendingStationShift: {
        fromLiftId: 'squat',
        toLiftId: 'deadlift',
        fromWeightKg: 70,
        toWeightKg: 60,
        nextReps: 5,
      },
    });

    const screen = await renderScreen();

    expect(
      screen.getByText(
        formatStationStatusLine({
          liftName: sentenceCaseLiftName('deadlift'),
          reps: 5,
          weightKg: 60,
          isEmptyBar: false,
        })
      )
    ).toBeTruthy();
    expect(screen.queryByText(/60 kg × 5/)).toBeNull();
  });
});
