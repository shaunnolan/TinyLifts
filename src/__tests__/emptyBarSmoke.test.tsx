import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  formatActiveSetPill,
  formatEmptyBarCardTitle,
  formatOptionalEmptyBarPrimerCue,
  formatProgramWorkoutPill,
  formatRepsWeight,
  formatSetTargetLine,
} from '../copy/format';
import { LIFT_NAMES, PROGRAMS } from '../program/programEngine';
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

async function renderWithProviders(theme: 'light' | 'dark' = 'dark') {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Empty Bar smoke path', () => {
  beforeEach(() => {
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
      equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    });
  });

  it('starts the warm-up ramp and banks right after the first set', async () => {
    const { getByTestId, getByText, queryByText } =
      await renderWithProviders('light');

    expect(getByTestId('launch-screen')).toBeTruthy();
    expect(getByText(formatEmptyBarCardTitle(LIFT_NAMES.squat))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(queryByText(/Empty bar \(0 plates\)/)).toBeNull();

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(getByText(formatSetTargetLine(5))).toBeTruthy();
    expect(getByTestId('empty-bar-primer-cue')).toHaveTextContent(
      formatOptionalEmptyBarPrimerCue(20)
    );
    expect(queryByText(/Empty bar \(0 plates\)/)).toBeNull();
    expect(queryByText(/^Empty bar • Target:/)).toBeNull();
    expect(
      getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'warmup',
          ordinal: 1,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Intermediate warm-ups advance straight to the next warm-up set.
    // Banking immediately after Set 1 remains available.
    expect(
      getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'warmup',
          ordinal: 2,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(getByTestId('session-complete-title')).toHaveTextContent(/\S/);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().completedSets).toHaveLength(1);

    await fireEvent.press(getByTestId('return-home-button'));
    expect(getByTestId('launch-screen')).toBeTruthy();
    expect(
      getByText(
        formatProgramWorkoutPill(PROGRAMS['stronglifts-5x5'].name, 'B')
      )
    ).toBeTruthy();
  });

  it('renders cleanly in dark theme', async () => {
    const { getByTestId } = await renderWithProviders('dark');
    expect(getByTestId('launch-screen')).toBeTruthy();
  });
});
