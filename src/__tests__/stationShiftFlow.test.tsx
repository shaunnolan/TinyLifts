import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  expandPlanSets,
  generateSessionPlan,
} from '../program/programEngine';
import { STATION_ENVIRONMENT_STORAGE_KEY } from '../storage/stationPreferenceStorage';
import {
  hydrateStationEnvironment,
  useSessionStore,
} from '../store/sessionStore';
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
    ...overrides,
  });
}

describe('Station Shift flow', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    resetStore();
  });

  it('shows Station Shift after finishing a lift, updates with environment toggle, persists preference, and syncs the next stack', async () => {
    const plan = generateSessionPlan('stronglifts-5x5', 'A', 'half');
    const squatSets = expandPlanSets(plan).filter(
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
      completedSets: completedBeforeShift,
      loadedPlatesPerSideKg: [20, 5],
    });

    const screen = await renderScreen();
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.getByText('Squat • Work set 3 of 3')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));

    expect(useSessionStore.getState().phase).toBe('stationShift');
    expect(screen.getByTestId('station-shift-screen')).toBeTruthy();
    expect(screen.getByText('Station Shift: Moving from Squat to Bench Press')).toBeTruthy();
    expect(
      screen.getByTestId('station-env-same-rack').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(screen.getByText('Roll flat bench into rack')).toBeTruthy();
    expect(screen.getByText('Next: Bench Press — Empty Bar (20 kg × 5)')).toBeTruthy();
    expect(
      screen.getByTestId('continue-station-shift-button')
    ).toBeTruthy();
    expect(screen.getByText('Continue to Bench Press')).toBeTruthy();

    // Toggle preference updates instructions immediately and persists.
    await fireEvent.press(screen.getByTestId('station-env-separate-station'));
    expect(
      screen.getByTestId('station-env-separate-station').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(screen.getByText('Move to Flat Bench station')).toBeTruthy();
    expect(screen.queryByText('Roll flat bench into rack')).toBeNull();
    expect(useSessionStore.getState().stationEnvironment).toBe(
      'separate-station'
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      STATION_ENVIRONMENT_STORAGE_KEY,
      'separate-station'
    );

    // Continuing advances to Bench Press with an empty-bar stack synced.
    await fireEvent.press(
      screen.getByTestId('continue-station-shift-button')
    );
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([]);
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.getByText('Bench Press • Work set 1 of 3')).toBeTruthy();
    expect(screen.getByText('5 reps × 20 kg')).toBeTruthy();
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

  it('keeps direct-transfer plates in sync when continuing to the next lift', async () => {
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
      screen.getByText('Keep plates loaded (weight matches next target).')
    ).toBeTruthy();
    expect(screen.getByText('Move to Barbell Row station')).toBeTruthy();
    expect(screen.getByText(/10 kg per side/)).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('continue-station-shift-button')
    );

    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.loadedPlatesPerSideKg).toEqual([10]);
    expect(screen.getByText('Barbell Row • Work set 1 of 5')).toBeTruthy();
    expect(screen.getByText('5 reps × 40 kg')).toBeTruthy();
    expect(screen.getByTestId('active-barbell-sleeve')).toBeTruthy();
  });
});
