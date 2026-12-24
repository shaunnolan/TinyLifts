import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ACTIVE_SET_COPY, FIRST_SET_LABELS } from '../copy/activeSetCopy';
import { CHECKMARK } from '../copy/launchCopy';
import {
  BATTERY_SEGMENT_COUNT,
  formatActiveSetPill,
  formatBatteryOptionAccessibilityLabel,
  formatFirstSetCardTitle,
  formatRepsWeight,
} from '../copy/format';
import {
  BATTERY_META,
  BATTERY_ORDER,
  LIFT_NAMES,
} from '../program/programEngine';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { fontFamilies, lightPalette, typography } from '../theme/tokens';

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

  it('renders the 3-column selector, selected state, detail strip, and first-set card on Launch', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    const low = getByTestId('battery-option-low');
    const half = getByTestId('battery-option-half');
    const full = getByTestId('battery-option-full');

    expect(low.props.accessibilityLabel).toBe(
      formatBatteryOptionAccessibilityLabel(BATTERY_META.low)
    );
    expect(low.props.accessibilityLabel).toContain(
      `${BATTERY_META.low.segments} of ${BATTERY_SEGMENT_COUNT} segments`
    );
    expect(half.props.accessibilityLabel).toBe(
      formatBatteryOptionAccessibilityLabel(BATTERY_META.half)
    );
    expect(half.props.accessibilityLabel).toContain(
      `${BATTERY_META.half.segments} of ${BATTERY_SEGMENT_COUNT} segments`
    );
    expect(full.props.accessibilityLabel).toBe(
      formatBatteryOptionAccessibilityLabel(BATTERY_META.full)
    );
    expect(full.props.accessibilityLabel).toContain(
      `${BATTERY_META.full.segments} of ${BATTERY_SEGMENT_COUNT} segments`
    );

    expect(low.props.accessibilityState).toMatchObject({ selected: false });
    expect(half.props.accessibilityState).toMatchObject({ selected: false });
    expect(full.props.accessibilityState).toMatchObject({ selected: true });

    for (const level of BATTERY_ORDER) {
      expect(queryByTestId(`battery-check-${level}`)).toBeNull();
      expect(
        within(getByTestId(`battery-option-${level}`)).queryByText(CHECKMARK)
      ).toBeNull();
    }
    expect(
      within(getByTestId('battery-detail-strip')).queryByText(CHECKMARK)
    ).toBeNull();

    const fullStyle = StyleSheet.flatten(full.props.style) as Record<
      string,
      unknown
    >;
    expect(fullStyle).toMatchObject({
      backgroundColor: lightPalette.selectionFill,
      borderColor: lightPalette.selectionBorder,
      borderWidth: 1,
    });
    expect(
      StyleSheet.flatten(
        within(full).getByText(BATTERY_META.full.label).props.style
      )
    ).toMatchObject({
      color: lightPalette.selectionInk,
      fontFamily: fontFamilies.bold,
    });

    expect(getByTestId('battery-detail-strip')).toBeTruthy();
    expect(getByText(BATTERY_META.full.detail)).toBeTruthy();

    // First-set card stays present alongside the battery selector.
    expect(
      getByText(formatFirstSetCardTitle(LIFT_NAMES.squat, FIRST_SET_LABELS.firstWarmup))
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(getByText(ACTIVE_SET_COPY.firstSetContract)).toBeTruthy();
    const startButton = getByTestId('start-empty-bar-button');
    expect(within(startButton).getByText(ACTIVE_SET_COPY.startFirstSet)).toBeTruthy();
    expect(getByText(ACTIVE_SET_COPY.firstSetContract)).not.toHaveTextContent(
      /Warm up and hit/
    );
  });

  it('updates selected state and active detail strip when choosing another battery level', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    await fireEvent.press(getByTestId('battery-option-low'));

    expect(
      getByTestId('battery-option-low').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      getByTestId('battery-option-full').props.accessibilityState
    ).toMatchObject({ selected: false });
    expect(queryByTestId('battery-check-low')).toBeNull();
    expect(queryByTestId('battery-check-full')).toBeNull();
    expect(
      within(getByTestId('battery-option-low')).queryByText(CHECKMARK)
    ).toBeNull();
    expect(
      within(getByTestId('battery-detail-strip')).queryByText(CHECKMARK)
    ).toBeNull();
    expect(getByText(BATTERY_META.low.detail)).toBeTruthy();
    expect(useSessionStore.getState().battery).toBe('low');

    await fireEvent.press(getByTestId('battery-option-half'));
    expect(getByText(BATTERY_META.half.detail)).toBeTruthy();
    expect(queryByTestId('battery-check-half')).toBeNull();
    expect(
      within(getByTestId('battery-option-half')).queryByText(CHECKMARK)
    ).toBeNull();
    expect(useSessionStore.getState().battery).toBe('half');
  });

  it('keeps battery detail copy compact, single-line, and parallel across all three levels', () => {
    const details = BATTERY_ORDER.map((level) => BATTERY_META[level].detail);

    for (const level of BATTERY_ORDER) {
      const meta = BATTERY_META[level];

      expect(meta.detail.startsWith(`${meta.label}: `)).toBe(true);
      expect(meta.detail).not.toMatch(/[\r\n]/);
      expect(meta.detail.length).toBeLessThanOrEqual(48);
      expect(meta.caption).not.toMatch(/[\r\n]/);
      expect(meta.caption.length).toBeLessThanOrEqual(16);
    }

    const lengths = details.map((detail) => detail.length);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(8);

    expect(BATTERY_META.low.detail).toMatch(/1 top work set.*guilt-free/i);
    expect(BATTERY_META.half.detail).toMatch(/reduced volume.*fatigue/i);
    expect(BATTERY_META.full.detail).toMatch(/full program/i);
  });

  it('uses the reviewed battery time estimates with matching captions', () => {
    expect(BATTERY_META.low.estimatedMinutes).toBe(10);
    expect(BATTERY_META.half.estimatedMinutes).toBe(30);
    expect(BATTERY_META.full.estimatedMinutes).toBe(55);
    for (const level of BATTERY_ORDER) {
      const meta = BATTERY_META[level];
      expect(meta.caption).toContain(`~${meta.estimatedMinutes}m`);
    }
  });

  it('keeps the detail strip at a stable one-line height for every level', async () => {
    const { getByTestId, getByText } = await renderScreen();
    const expectedMinHeight = typography['body-sm'].lineHeight + 20;

    for (const level of BATTERY_ORDER) {
      await fireEvent.press(getByTestId(`battery-option-${level}`));

      expect(getByText(BATTERY_META[level].detail)).toBeTruthy();
      const strip = getByTestId('battery-detail-strip');
      expect(StyleSheet.flatten(strip.props.style).minHeight).toBe(
        expectedMinHeight
      );
    }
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
    const expectedWarmupPill = formatActiveSetPill(LIFT_NAMES.squat, {
      role: 'warmup',
      ordinal: 2,
      totalInRole: 4,
    });
    expect(getByText(expectedWarmupPill)).toBeTruthy();

    // Even a programmatic battery change mid-session is ignored.
    act(() => {
      useSessionStore.getState().setBattery('low');
    });
    expect(useSessionStore.getState().battery).toBe('full');
    expect(useSessionStore.getState().completedSets).toHaveLength(1);
    expect(getByText(expectedWarmupPill)).toBeTruthy();

    // Stopping early uses the Screen 2 escape hatch and preserves progress.
    await fireEvent.press(getByTestId('bank-today-button'));
    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().completedSets).toHaveLength(1);
  });
});
