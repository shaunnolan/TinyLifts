import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  BREATHER_CTA_LABEL,
  BREATHER_COPY,
  BREATHER_DURATION_MS,
  formatBreatherTime,
} from '../breather/breatherTimer';
import {
  formatActiveSetPill,
  formatAddPerSide,
  formatBreatherTargetLine,
  formatKeepOnBar,
  formatRemovePill,
  formatRepsWeight,
  formatSetTargetLine,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
import { LIFT_NAMES } from '../program/programEngine';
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
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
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

  it('steps through the commercial plate-friendly warm-up ramp, breather swap, and settled 25 kg work bar', async () => {
    const screen = await renderScreen();
    const {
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

    // Set 2: 40 kg adds a single 10 kg bumper per side.
    expect(getByText(warmupPill(2))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 40))).toBeTruthy();
    expect(getByText(formatSetTargetLine(5))).toBeTruthy();
    expect(queryByText(/^Warm-up • Target:/)).toBeNull();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(10)
    );
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryByTestId('plate-halo-add-0')).toBeNull();
    expect(getByTestId('plate-label-add-0')).toBeTruthy();
    expect(textContent(getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(10)
    );
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-shaft')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-head')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 3: 40 [10] -> 50 [10, 5], keeping the 10 kg and adding a 5 kg plate.
    expect(getByText(warmupPill(3))).toBeTruthy();
    expect(getByText(formatRepsWeight(3, 50))).toBeTruthy();
    expect(getByText(formatSetTargetLine(3))).toBeTruthy();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(5)
    );
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    expect(getByTestId('sleeve-instruction').props.children).toBe(
      formatKeepOnBar([10])
    );
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(10)
    );
    expect(textContent(getByTestId('plate-label-add-1'))).toBe(
      formatWeightKg(5)
    );
    expect(queryByTestId('plate-label-add-0')).toBeNull();
    expect(queryByTestId('plate-rect-remove-0')).toBeNull();
    expect(queryByTestId('plate-label-remove-0')).toBeNull();
    expect(queryByTestId('plate-outline-remove-0')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-shaft')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-head')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 4: 50 [10, 5] -> 60 [10, 5, 5], keeping 10 + 5 and adding another 5.
    expect(getByText(warmupPill(4))).toBeTruthy();
    expect(getByText(formatRepsWeight(2, 60))).toBeTruthy();
    expect(getByText(formatSetTargetLine(2))).toBeTruthy();
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(5)
    );
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    expect(getByTestId('sleeve-instruction').props.children).toBe(
      formatKeepOnBar([10, 5])
    );
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(10)
    );
    expect(textContent(getByTestId('plate-label-keep-1'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-add-2'))).toBe(
      formatWeightKg(5)
    );
    expect(queryByTestId('plate-rect-remove-0')).toBeNull();
    expect(queryByTestId('plate-label-remove-0')).toBeNull();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // The final warm-up flows into the 60-second Pre-work set breather.
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([
      10, 5, 5,
    ]);
    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(getByTestId('breather-countdown').props.children).toBe(
      formatBreatherTime(BREATHER_DURATION_MS)
    );
    expect(getByText(BREATHER_COPY)).toBeTruthy();
    expect(getByText(formatBreatherTargetLine(5, 70))).toBeTruthy();
    expect(getByText(BREATHER_CTA_LABEL)).toBeTruthy();
    expect(getByTestId('breather-delta-preview')).toBeTruthy();
    expect(getByTestId('delta-badge-remove')).toHaveTextContent(
      formatRemovePill(20)
    );
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      formatAddPerSide(25)
    );
    expect(textContent(getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(25)
    );
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    await skipBreather();

    // Then the single Low Battery top work set opens already loaded: the
    // breather handoff commits the clean 25 kg-per-side work stack.
    expect(getByText(workPill(1, 1))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 70))).toBeTruthy();
    expect(getByText(formatSetTargetLine(5))).toBeTruthy();
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(getByTestId('sleeve-instruction').props.children).toBe(
      formatKeepOnBar([25])
    );
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(25)
    );
    expect(queryByTestId('delta-badges')).toBeNull();
    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    expect(queryByTestId('delta-add-arrow')).toBeNull();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('plate-group-add-0')).toBeNull();
    expect(queryByTestId('plate-group-remove-0')).toBeNull();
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
