import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { BREATHER_COPY } from '../breather/breatherTimer';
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
    battery: 'low',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 0,
    completedSets: [],
    restEndsAt: null,
    restDurationMs: 0,
    restCuePlayed: false,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    ...overrides,
  });
}

async function skipBreather() {
  await act(async () => {
    useSessionStore.getState().skipBreather();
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

describe('Low Battery warm-up flow', () => {
  beforeEach(() => {
    resetStore();
    jest.clearAllMocks();
  });

  it('steps through the full warm-up ramp with accurate counters, reps, and add-only plate deltas', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId, queryByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    // Set 1: empty bar contract, no loaded-bar instruction subline.
    expect(getByText('Squat • Warm-up • Set 1 of 4')).toBeTruthy();
    expect(getByText('5 reps × 20 kg')).toBeTruthy();
    expect(getByText('Empty bar • Target: 5 clean reps')).toBeTruthy();
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 2: intermediate warm-ups advance straight to the next warm-up.
    expect(getByText('Squat • Warm-up • Set 2 of 4')).toBeTruthy();
    expect(getByText('5 reps × 35 kg')).toBeTruthy();
    expect(getByText('Target: 5 clean reps')).toBeTruthy();
    expect(queryByText(/^Warm-up • Target:/)).toBeNull();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      '+ 7.5 kg per side'
    );
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryByTestId('plate-halo-add-0')).toBeNull();
    expect(getByTestId('plate-label-add-0')).toBeTruthy();
    expect(textContent(getByTestId('plate-label-add-0'))).toBe('5');
    expect(textContent(getByTestId('plate-label-add-1'))).toBe('2.5');
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-shaft')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-head')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 3: heavier ramp step with fewer programmed reps.
    expect(getByText('Squat • Warm-up • Set 3 of 4')).toBeTruthy();
    expect(getByText('3 reps × 50 kg')).toBeTruthy();
    expect(getByText('Target: 3 clean reps')).toBeTruthy();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      '+ 7.5 kg per side'
    );
    expect(getByTestId('sleeve-instruction')).toHaveTextContent(/^Keep the /);
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 4: final ramp step, still add-only on the warm-up ramp.
    expect(getByText('Squat • Warm-up • Set 4 of 4')).toBeTruthy();
    expect(getByText('2 reps × 60 kg')).toBeTruthy();
    expect(getByText('Target: 2 clean reps')).toBeTruthy();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      '+ 5 kg per side'
    );
    expect(getByTestId('sleeve-instruction')).toHaveTextContent(
      'Keep the 5 + 2.5 + 5 + 2.5 kg on the bar'
    );
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([
      5,
      2.5,
      5,
      2.5,
    ]);
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe('5');
    expect(textContent(getByTestId('plate-label-keep-1'))).toBe('2.5');
    expect(textContent(getByTestId('plate-label-keep-2'))).toBe('5');
    expect(textContent(getByTestId('plate-label-keep-3'))).toBe('2.5');
    expect(textContent(getByTestId('plate-label-add-4'))).toBe('5');
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // The final warm-up flows into the 60-second Pre-work set breather.
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(getByTestId('breather-countdown').props.children).toBe('1:00');
    expect(getByText(BREATHER_COPY)).toBeTruthy();
    expect(getByTestId('breather-delta-instruction').props.children).toMatch(
      /^Next change: /
    );
    expect(getByTestId('breather-delta-instruction').props.children).not.toMatch(
      /Keep current weight/
    );
    await skipBreather();

    // Then the single Low Battery top work set.
    expect(getByText('Squat • Work set 1 of 1')).toBeTruthy();
    expect(getByText('5 reps × 70 kg')).toBeTruthy();
    expect(getByText('Target: 5 clean reps')).toBeTruthy();
    expect(queryByText(/^Work set • Target:/)).toBeNull();
    expect(queryByText(/Empty bar • Target/)).toBeNull();
  });

  it('keeps Bank today available after every warm-up set', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByText('Squat • Warm-up • Set 2 of 4')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByText('Squat • Warm-up • Set 3 of 4')).toBeTruthy();

    expect(getByTestId('bank-today-button')).toBeTruthy();
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().completedSets).toHaveLength(2);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
  });
});
