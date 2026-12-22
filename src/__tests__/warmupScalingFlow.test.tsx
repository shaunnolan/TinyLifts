import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  BREATHER_COPY,
  BREATHER_DURATION_MS,
  formatBreatherTime,
} from '../breather/breatherTimer';
import {
  NEXT_CHANGE_PREFIX,
  formatActiveSetPill,
  formatAddPerSide,
  formatKeepOnBar,
  formatRemovePill,
  formatRepsWeight,
  formatSetTargetLine,
  formatSlideOff,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
import { LIFT_NAMES } from '../program/programEngine';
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

function warmupPill(ordinal: number, totalInRole = 4) {
  return formatActiveSetPill(LIFT_NAMES.squat, {
    role: 'warmup',
    ordinal,
    totalInRole,
  });
}

function workPill(ordinal: number, totalInRole: number) {
  return formatActiveSetPill(LIFT_NAMES.squat, {
    role: 'work',
    ordinal,
    totalInRole,
  });
}

describe('Low Battery warm-up flow', () => {
  beforeEach(() => {
    resetStore();
    jest.clearAllMocks();
  });

  it('steps through the full warm-up ramp with accurate counters, reps, and add-only plate deltas', async () => {
    const screen = await renderScreen();
    const {
      getAllByTestId,
      getByTestId,
      getByText,
      queryByTestId,
      queryByText,
    } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    // Set 1: empty bar contract, no loaded-bar instruction subline.
    expect(getByText(warmupPill(1))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(getByText(formatSetTargetLine(5, true))).toBeTruthy();
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 2: intermediate warm-ups advance straight to the next warm-up.
    expect(getByText(warmupPill(2))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 35))).toBeTruthy();
    expect(getByText(formatSetTargetLine(5))).toBeTruthy();
    expect(queryByText(/^Warm-up • Target:/)).toBeNull();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(7.5)
    );
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryByTestId('plate-halo-add-0')).toBeNull();
    expect(getByTestId('plate-label-add-0')).toBeTruthy();
    expect(textContent(getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-add-1'))).toBe(
      formatWeightKg(2.5)
    );
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-shaft')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-head')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 3: add-only would need a second 5 + 2.5 kg pair, so fall back to a
    // clean 15 kg load with a real LIFO removal/swap delta.
    expect(getByText(warmupPill(3))).toBeTruthy();
    expect(getByText(formatRepsWeight(3, 50))).toBeTruthy();
    expect(getByText(formatSetTargetLine(3))).toBeTruthy();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(15)
    );
    expect(getByTestId('delta-badge-remove')).toHaveTextContent(
      formatRemovePill(7.5)
    );
    expect(
      getAllByTestId(/^delta-badge-(add|remove)$/).map(
        (badge) => badge.props.testID
      )
    ).toEqual(['delta-badge-remove', 'delta-badge-add']);
    expect(getByTestId('sleeve-instruction').props.children).toBe(
      formatSlideOff([2.5, 5])
    );
    expect(textContent(getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(15)
    );
    expect(queryByTestId('plate-rect-remove-0')).toBeNull();
    expect(queryByTestId('plate-label-remove-0')).toBeNull();
    expect(queryByTestId('plate-outline-remove-0')).toBeNull();
    expect(
      queryByTestId('delta-badge-remove')
    ).toBeTruthy();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-shaft')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-head')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 4: clean 20 kg bumper per side instead of stacking a third small pair.
    expect(getByText(warmupPill(4))).toBeTruthy();
    expect(getByText(formatRepsWeight(2, 60))).toBeTruthy();
    expect(getByText(formatSetTargetLine(2))).toBeTruthy();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(20)
    );
    expect(getByTestId('delta-badge-remove')).toHaveTextContent(
      formatRemovePill(15)
    );
    expect(
      getAllByTestId(/^delta-badge-(add|remove)$/).map(
        (badge) => badge.props.testID
      )
    ).toEqual(['delta-badge-remove', 'delta-badge-add']);
    expect(getByTestId('sleeve-instruction').props.children).toBe(
      formatSlideOff([15])
    );
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([
      15,
    ]);
    expect(textContent(getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(20)
    );
    expect(queryByTestId('plate-rect-remove-0')).toBeNull();
    expect(queryByTestId('plate-label-remove-0')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // The final warm-up flows into the 60-second Pre-work set breather.
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([20]);
    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(getByTestId('breather-countdown').props.children).toBe(
      formatBreatherTime(BREATHER_DURATION_MS)
    );
    expect(getByText(BREATHER_COPY)).toBeTruthy();
    expect(
      getByTestId('breather-delta-instruction').props.children.startsWith(
        NEXT_CHANGE_PREFIX
      )
    ).toBe(true);
    expect(getByTestId('breather-delta-instruction').props.children).toBe(
      `${NEXT_CHANGE_PREFIX}${formatAddPerSide(5)}`
    );
    expect(getByTestId('breather-delta-instruction').props.children).not.toMatch(
      /Keep current weight/
    );
    await skipBreather();

    // Then the single Low Battery top work set.
    expect(getByText(workPill(1, 1))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 70))).toBeTruthy();
    expect(getByText(formatSetTargetLine(5))).toBeTruthy();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(5)
    );
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    expect(getByTestId('sleeve-instruction').props.children).toBe(
      formatKeepOnBar([20])
    );
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByText(/^Work set • Target:/)).toBeNull();
    expect(queryByText(/Empty bar • Target/)).toBeNull();
  });

  it('keeps Bank today available after every warm-up set', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByText(warmupPill(2))).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByText(warmupPill(3))).toBeTruthy();

    expect(getByTestId('bank-today-button')).toBeTruthy();
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().completedSets).toHaveLength(2);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
  });
});
