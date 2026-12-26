import React from 'react';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ACTIVE_SET_COPY, FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatFirstSetCardTitle,
  formatOptionalEmptyBarPrimerCue,
  formatProgramWorkoutPill,
  formatRepsWeight,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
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
      // Explicit loaded working weight so this smoke test exercises the
      // generated warm-up ramp (StrongLifts day-one defaults sit at the bar).
      liftWeights: { squat: 70 },
      stallCounts: {},
      sessionExtended: false,
      sessionsBanked: 0,
      completedSets: [],
      restEndsAt: null,
      restCuePlayed: false,
      lastSetUndo: null,
      restCueScheduledFor: null,
      savedActiveSession: null,
      equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    });
  });

  it('starts the warm-up ramp and banks right after the first set', async () => {
    const { getByTestId, getByText, queryByText } =
      await renderWithProviders('light');

    expect(getByTestId('launch-screen')).toBeTruthy();
    expect(
      getByText(
        formatFirstSetCardTitle(LIFT_NAMES.squat, FIRST_SET_LABELS.firstWarmup)
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(getByText(ACTIVE_SET_COPY.firstSetContract)).toBeTruthy();
    expect(getByText(ACTIVE_SET_COPY.startFirstSet)).toBeTruthy();
    expect(queryByText(/Optional: 5–10 reps/)).toBeNull();
    expect(queryByText(/Warm up and hit just this first set/)).toBeNull();
    const launchSleeve = within(getByTestId('launch-barbell-sleeve'));
    expect(
      textContent(launchSleeve.getByTestId('plate-label-keep-0'))
    ).toBe(formatWeightKg(5));
    expect(queryByText(/Empty bar \(0 plates\)/)).toBeNull();

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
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
