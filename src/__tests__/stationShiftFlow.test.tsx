import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, within } from '@testing-library/react-native';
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
    ...overrides,
  });
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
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

    // Neutral context pill, title, and sentence case copy.
    const pill = screen.getByTestId('station-context-pill');
    expect(screen.getByText('Station shift • Squat → Bench press')).toBeTruthy();
    expect(flattenedStyle(pill).borderColor).toBe(lightPalette.border);
    expect(flattenedStyle(pill).backgroundColor).toBe(lightPalette.card);
    expect(screen.getByTestId('cue-mode-toggle')).toBeTruthy();
    expect(screen.getByText('Moving from Squat to Bench press')).toBeTruthy();

    // Environment toggle stays neutral when unselected; selected uses subtle
    // emerald tint/border/check.
    expect(screen.getByText('Same rack')).toBeTruthy();
    expect(screen.getByText('Separate station')).toBeTruthy();
    expect(
      screen.getByTestId('station-env-same-rack').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      flattenedStyle(screen.getByTestId('station-env-same-rack')).backgroundColor
    ).toBe(lightPalette.selectedTint);
    expect(
      flattenedStyle(screen.getByTestId('station-env-same-rack')).borderColor
    ).toBe(lightPalette.selectedBorder);

    // Transition plan banner is quiet/neutral, not emerald.
    expect(screen.getByText('Transition plan')).toBeTruthy();
    const banner = screen.getByTestId('transition-plan-banner');
    expect(flattenedStyle(banner).backgroundColor).toBe(lightPalette.card);
    expect(flattenedStyle(banner).borderColor).toBe(lightPalette.border);

    // Uniform neutral step badges and monochrome step-type labels.
    for (const stepNumber of [1, 2, 3]) {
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
      '− Unload'
    );
    expect(screen.getByTestId('station-step-type-2').props.children).toBe(
      '↕ Adjust'
    );
    expect(screen.getByTestId('station-step-type-3').props.children).toBe(
      'Setup'
    );
    expect(screen.queryByTestId('station-step-4')).toBeNull();
    expect(screen.queryByText('+ Load')).toBeNull();

    expect(screen.getByText('Roll flat bench into rack')).toBeTruthy();
    expect(
      screen.getByText('Remove all plates: slide off the 20 kg and 5 kg plates per side · return heavy plates to tree')
    ).toBeTruthy();
    expect(screen.queryByText(/pairs per side/i)).toBeNull();
    expect(screen.getByTestId('station-next-status').props.children).toBe(
      'Next: Bench press — Empty bar (5 reps × 20 kg)'
    );
    expect(screen.queryByTestId('station-next-subtext')).toBeNull();
    expect(screen.queryByText('Bar is empty (20 kg) and ready.')).toBeNull();
    expect(screen.queryByText(/Bar stack synced/i)).toBeNull();
    expect(
      screen.getByTestId('continue-station-shift-button')
    ).toBeTruthy();
    expect(screen.getByText('Continue to Bench press')).toBeTruthy();
    expect(
      flattenedStyle(screen.getByTestId('continue-station-shift-button'))
        .backgroundColor
    ).toBe(lightPalette.accentPrimary);

    // Toggle preference updates instructions immediately and persists.
    await fireEvent.press(screen.getByTestId('station-env-separate-station'));
    expect(
      screen.getByTestId('station-env-separate-station').props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(screen.getByText('Move to bench station')).toBeTruthy();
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
    expect(screen.getByText('Move to barbell row station')).toBeTruthy();
    expect(screen.getByText('Next: Barbell row — 5 reps × 40 kg')).toBeTruthy();
    expect(screen.queryByTestId('station-next-subtext')).toBeNull();
    expect(screen.queryByText(/Keep current plates on/)).toBeNull();
    expect(screen.queryByText(/Bar stack synced/i)).toBeNull();
    expect(screen.getByText('Continue to Barbell row')).toBeTruthy();
    expect(screen.getByText('↕ Adjust')).toBeTruthy();
    expect(screen.getByText('Setup')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('continue-station-shift-button')
    );

    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.loadedPlatesPerSideKg).toEqual([10]);
    expect(screen.getByText('Barbell Row • Work set 1 of 5')).toBeTruthy();
    expect(screen.getByText('5 reps × 40 kg')).toBeTruthy();
    expect(screen.getByTestId('active-barbell-sleeve')).toBeTruthy();

    // The active sleeve after a station shift reuses the right-facing base
    // with the plate stack on the right and one outer-end collar lock.
    const shaft = screen.getByTestId('barbell-shaft');
    const flange = screen.getByTestId('barbell-flange');
    const sleeve = screen.getByTestId('barbell-sleeve');
    const plate = screen.getByTestId('plate-rect-keep-0');
    const collar = screen.getByTestId('barbell-collar');
    expect(Number(shaft.props.x)).toBeLessThan(Number(flange.props.x));
    expect(Number(flange.props.x)).toBeLessThan(Number(sleeve.props.x));
    expect(Number(plate.props.x)).toBeGreaterThan(Number(sleeve.props.x));
    const collarX =
      typeof collar.props.x === 'number'
        ? collar.props.x
        : (collar.props.x.__getValue() as number);
    expect(collarX).toBeGreaterThan(
      Number(plate.props.x) + Number(plate.props.width)
    );
    expect(screen.getAllByTestId('barbell-collar')).toHaveLength(1);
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
      screen.getByText('Station shift • Squat → Overhead press')
    ).toBeTruthy();
    expect(screen.getByText('Moving from Squat to Overhead press')).toBeTruthy();
    expect(screen.getByText('Clear standing space inside rack')).toBeTruthy();
    expect(screen.queryByText(/bench/i)).toBeNull();
    expect(screen.queryByText(/Roll flat bench/i)).toBeNull();
    expect(screen.queryByText(/Clear flat bench/i)).toBeNull();
    expect(screen.getByTestId('station-next-status').props.children).toBe(
      'Next: Overhead press — Empty bar (5 reps × 20 kg)'
    );
    expect(screen.queryByTestId('station-next-subtext')).toBeNull();
    expect(screen.queryByText('Bar is empty (20 kg) and ready.')).toBeNull();
    expect(screen.getByText('Continue to Overhead press')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('station-env-separate-station'));
    expect(screen.getByText('Move to press station')).toBeTruthy();
    expect(screen.queryByText(/bench/i)).toBeNull();
    expect(screen.getByText('Next: Overhead press — Empty bar (5 reps × 20 kg)')).toBeTruthy();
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

    expect(flattenedStyle(screen.getByTestId('station-context-pill')).borderColor).toBe(
      darkPalette.border
    );
    expect(flattenedStyle(screen.getByTestId('station-context-pill')).backgroundColor).toBe(
      darkPalette.card
    );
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

    expect(
      flattenedStyle(screen.getByTestId('station-env-same-rack')).backgroundColor
    ).toBe(darkPalette.selectedTint);
    expect(
      flattenedStyle(screen.getByTestId('station-env-same-rack')).borderColor
    ).toBe(darkPalette.selectedBorder);
    expect(
      flattenedStyle(screen.getByTestId('station-env-separate-station'))
        .borderColor
    ).toBe(darkPalette.border);
    expect(
      flattenedStyle(screen.getByTestId('continue-station-shift-button'))
        .backgroundColor
    ).toBe(darkPalette.accentPrimary);
  });
});
