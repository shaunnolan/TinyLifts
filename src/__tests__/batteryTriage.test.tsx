import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';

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
    sessionsBanked: 0,
    completedSets: [],
    restEndsAt: null,
    restCuePlayed: false,
    ...overrides,
  });
}

describe('Battery Level triage', () => {
  beforeEach(() => resetStore());

  it('renders the 3-column selector, selected state, detail strip, and Empty Bar card on Launch', async () => {
    const { getByTestId, getByText } = await renderScreen();

    const low = getByTestId('battery-option-low');
    const half = getByTestId('battery-option-half');
    const full = getByTestId('battery-option-full');

    expect(low.props.accessibilityLabel).toContain('1 of 4 segments');
    expect(half.props.accessibilityLabel).toContain('2 of 4 segments');
    expect(full.props.accessibilityLabel).toContain('4 of 4 segments');

    expect(low.props.accessibilityState).toMatchObject({ selected: false });
    expect(half.props.accessibilityState).toMatchObject({ selected: false });
    expect(full.props.accessibilityState).toMatchObject({ selected: true });

    expect(getByTestId('battery-check-full')).toBeTruthy();
    expect(() => getByTestId('battery-check-low')).toThrow();
    expect(() => getByTestId('battery-check-half')).toThrow();

    expect(getByTestId('battery-detail-strip')).toBeTruthy();
    expect(
      getByText('Full Battery: Full program across planned lifts.')
    ).toBeTruthy();

    // Empty Bar contract card stays present alongside the battery selector.
    expect(getByText('Squat — Empty bar')).toBeTruthy();
    expect(getByText('5 reps × 20 kg')).toBeTruthy();
    expect(
      getByText(/Warm up and hit just this first set/)
    ).toBeTruthy();
    expect(getByTestId('start-empty-bar-button')).toBeTruthy();
  });

  it('updates selected state and active detail strip when choosing another battery level', async () => {
    const { getByTestId, getByText } = await renderScreen();

    await fireEvent.press(getByTestId('battery-option-low'));

    expect(
      getByTestId('battery-option-low').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      getByTestId('battery-option-full').props.accessibilityState
    ).toMatchObject({ selected: false });
    expect(getByTestId('battery-check-low')).toBeTruthy();
    expect(getByText('Low Battery: 1 top work set. Go home guilt-free.')).toBeTruthy();
    expect(useSessionStore.getState().battery).toBe('low');

    await fireEvent.press(getByTestId('battery-option-half'));
    expect(getByText(/Half Battery: Reduced volume/)).toBeTruthy();
    expect(getByTestId('battery-check-half')).toBeTruthy();
    expect(useSessionStore.getState().battery).toBe('half');
  });

  it('keeps the Active Set screen free of energy check-ins and ignores mid-session battery changes', async () => {
    resetStore({ battery: 'full' });
    const { getByTestId, getByText, queryByTestId, queryByText } =
      await renderScreen();

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(getByTestId('active-set-screen')).toBeTruthy();

    // No battery selector or energy prompt on Screen 2.
    expect(queryByTestId('battery-option-low')).toBeNull();
    expect(queryByTestId('battery-option-half')).toBeNull();
    expect(queryByTestId('battery-option-full')).toBeNull();
    expect(queryByTestId('battery-detail-strip')).toBeNull();
    expect(queryByText(/battery level/i)).toBeNull();

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByTestId('rest-timer-screen')).toBeTruthy();
    await act(async () => {
      useSessionStore.getState().finishRest();
    });
    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();

    // Even a programmatic battery change mid-session is ignored.
    act(() => {
      useSessionStore.getState().setBattery('low');
    });
    expect(useSessionStore.getState().battery).toBe('full');
    expect(useSessionStore.getState().completedSets).toHaveLength(1);
    expect(getByText('Squat • Work set 1 of 5')).toBeTruthy();

    // Stopping early uses the Screen 2 escape hatch and preserves progress.
    await fireEvent.press(getByTestId('bank-today-button'));
    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().completedSets).toHaveLength(1);
  });
});
