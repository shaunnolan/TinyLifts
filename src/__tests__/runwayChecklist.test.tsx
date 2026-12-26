import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { formatRunwayPillLabel } from '../copy/format';
import { CHECKMARK } from '../copy/launchCopy';
import { runwaySteps, useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { darkPalette, fontFamilies } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderWithProviders(theme: 'light' | 'dark' = 'dark') {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function minHeightOf(style: unknown): number | undefined {
  return StyleSheet.flatten(style as never)?.minHeight;
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function resetStore() {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    sessionsBanked: 0,
    completedSets: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    restEndsAt: null,
    restCuePlayed: false,
    restCueScheduledFor: null,
    lastSetUndo: null,
    savedActiveSession: null,
  });
}

describe('2-Minute Runway prep pill', () => {
  beforeEach(() => {
    resetStore();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts collapsed showing 0/4 progress with a chevron', async () => {
    const { getByTestId, getByText, queryByTestId } =
      await renderWithProviders('light');

    expect(getByTestId('runway-pill')).toBeTruthy();
    expect(
      getByText(formatRunwayPillLabel(0, runwaySteps.length))
    ).toBeTruthy();
    expect(getByTestId('runway-pill').props.accessibilityState).toMatchObject({
      expanded: false,
    });
    expect(queryByTestId('runway-grid')).toBeNull();
  });

  it('expands into a 2x2 chip grid with 48px minimum tap targets', async () => {
    const { getByTestId, getByText } = await renderWithProviders('light');

    await fireEvent.press(getByTestId('runway-pill'));

    expect(getByTestId('runway-grid')).toBeTruthy();
    expect(getByTestId('runway-pill').props.accessibilityState).toMatchObject({
      expanded: true,
    });

    for (const step of runwaySteps) {
      expect(getByText(step.label)).toBeTruthy();
      const chip = getByTestId(`runway-step-${step.id}`);
      expect(minHeightOf(chip.props.style)).toBeGreaterThanOrEqual(48);
      expect(chip.props.accessibilityRole).toBe('checkbox');
      expect(chip.props.accessibilityState).toEqual({ checked: false });
    }
  });

  it('updates progress and auto-collapses 300ms after all four are checked', async () => {
    jest.useFakeTimers();
    const { getByTestId, getByText, queryByTestId } =
      await renderWithProviders('dark');

    await fireEvent.press(getByTestId('runway-pill'));
    await fireEvent.press(getByTestId('runway-step-water'));
    const checkedWater = getByTestId('runway-step-water');
    expect(checkedWater.props.accessibilityState).toEqual({ checked: true });
    expect(flattenedStyle(checkedWater)).toMatchObject({
      backgroundColor: darkPalette.selectionFill,
      borderColor: darkPalette.selectionBorder,
      borderWidth: 1,
    });
    const waterStep = runwaySteps.find((step) => step.id === 'water')!;
    expect(
      flattenedStyle(within(checkedWater).getByText(waterStep.label))
    ).toMatchObject({
      color: darkPalette.selectionInk,
      fontFamily: fontFamilies.bold,
    });
    expect(within(checkedWater).getByText(CHECKMARK)).toBeTruthy();
    await fireEvent.press(getByTestId('runway-step-shoes'));
    await fireEvent.press(getByTestId('runway-step-audio'));

    expect(
      getByText(formatRunwayPillLabel(3, runwaySteps.length))
    ).toBeTruthy();
    expect(queryByTestId('runway-grid')).toBeTruthy();

    await fireEvent.press(getByTestId('runway-step-rack'));

    expect(
      getByText(formatRunwayPillLabel(runwaySteps.length, runwaySteps.length))
    ).toBeTruthy();
    expect(queryByTestId('runway-grid')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(300);
    });

    expect(queryByTestId('runway-grid')).toBeNull();
    expect(getByTestId('runway-pill')).toBeTruthy();
    expect(
      getByText(formatRunwayPillLabel(runwaySteps.length, runwaySteps.length))
    ).toBeTruthy();
  });

  it('can be re-expanded after completion without auto-collapsing again', async () => {
    jest.useFakeTimers();
    const { getByTestId, getByText, queryByTestId } =
      await renderWithProviders('dark');

    await fireEvent.press(getByTestId('runway-pill'));
    for (const step of runwaySteps) {
      await fireEvent.press(getByTestId(`runway-step-${step.id}`));
    }

    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(queryByTestId('runway-grid')).toBeNull();

    await fireEvent.press(getByTestId('runway-pill'));
    expect(queryByTestId('runway-grid')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(queryByTestId('runway-grid')).toBeTruthy();
    expect(
      getByText(formatRunwayPillLabel(runwaySteps.length, runwaySteps.length))
    ).toBeTruthy();
  });

  it('collapses when the pill is tapped again', async () => {
    const { getByTestId, queryByTestId } = await renderWithProviders('light');

    await fireEvent.press(getByTestId('runway-pill'));
    expect(queryByTestId('runway-grid')).toBeTruthy();

    await fireEvent.press(getByTestId('runway-pill'));
    expect(queryByTestId('runway-grid')).toBeNull();
  });

  it('never blocks starting the Empty Bar set while prep is incomplete', async () => {
    const { getByTestId } = await renderWithProviders('light');

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('active');
  });

  it('resets the pill for a new session after banking', async () => {
    useSessionStore.setState({ liftWeights: { squat: 70 } });
    const { getByTestId, getByText, queryByTestId } =
      await renderWithProviders('light');

    await fireEvent.press(getByTestId('runway-pill'));
    await fireEvent.press(getByTestId('runway-step-water'));
    await fireEvent.press(getByTestId('runway-step-shoes'));
    await fireEvent.press(getByTestId('runway-step-audio'));
    await fireEvent.press(getByTestId('runway-step-rack'));
    expect(
      getByText(formatRunwayPillLabel(runwaySteps.length, runwaySteps.length))
    ).toBeTruthy();

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByTestId('active-set-screen')).toBeTruthy();
    await fireEvent.press(getByTestId('bank-today-button'));
    expect(getByTestId('banked-screen')).toBeTruthy();

    await fireEvent.press(getByTestId('return-home-button'));

    expect(getByTestId('launch-screen')).toBeTruthy();
    expect(getByTestId('runway-pill')).toBeTruthy();
    expect(
      getByText(formatRunwayPillLabel(0, runwaySteps.length))
    ).toBeTruthy();
    expect(queryByTestId('runway-grid')).toBeNull();
    expect(useSessionStore.getState().completedRunwaySteps).toEqual([]);
    expect(useSessionStore.getState().runwayExpanded).toBe(false);
  });
});
