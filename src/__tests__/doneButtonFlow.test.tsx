import React from 'react';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  BatteryLevel,
  expandPlanSets,
  ProgramId,
  WorkoutId,
} from '../program/programEngine';
import { formatActiveSetPill } from '../copy/format';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { selectSessionPlan, useSessionStore } from '../store/sessionStore';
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

function setLaunchState(
  programId: ProgramId,
  workoutId: WorkoutId,
  battery: BatteryLevel
) {
  useSessionStore.setState({
    phase: 'launch',
    programId,
    workoutId,
    battery,
    targetWeightKg: 20,
    liftWeights: {},
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    completedSets: [],
    pendingDeloads: [],
    lastSetFeedback: null,
    restEndsAt: null,
    restCuePlayed: false,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
  });
}

const flowCases: Array<[string, ProgramId, WorkoutId, BatteryLevel]> = [
  ['StrongLifts B', 'stronglifts-5x5', 'B', 'full'],
  ['Starting Strength B', 'starting-strength', 'B', 'full'],
  ['Half Battery', 'stronglifts-5x5', 'A', 'half'],
  ['Low Battery', 'stronglifts-5x5', 'A', 'low'],
];

describe('Done button flow', () => {
  it.each(flowCases)(
    '%s advances exactly one set per press, including exercise and bank transitions',
    async (_label, programId, workoutId, battery) => {
      setLaunchState(programId, workoutId, battery);
      const { getByTestId, getByText } = await renderScreen();

      await fireEvent.press(getByTestId('start-empty-bar-button'));

      const sets = expandPlanSets(
        selectSessionPlan({
          programId,
          workoutId,
          battery,
          equipmentConfig: useSessionStore.getState().equipmentConfig,
        }),
        useSessionStore.getState().liftWeights
      );

      for (let index = 0; index < sets.length; index += 1) {
        const set = sets[index];
        expect(getByText(formatActiveSetPill(set.liftName, set))).toBeTruthy();

        const completedBefore = useSessionStore.getState().completedSets.length;
        await fireEvent.press(getByTestId('done-reps-button'));

        if (index === sets.length - 1) {
          if (battery !== 'full') {
            expect(useSessionStore.getState().phase).toBe('batteryChoice');
            expect(getByTestId('battery-choice-screen')).toBeTruthy();
            await fireEvent.press(
              getByTestId('battery-choice-finish-button')
            );
          }
          expect(getByTestId('banked-screen')).toBeTruthy();
          expect(useSessionStore.getState().phase).toBe('banked');
          expect(useSessionStore.getState().completedSets).toHaveLength(
            sets.length
          );
        } else {
          expect(useSessionStore.getState().completedSets).toHaveLength(
            completedBefore + 1
          );
          const nextSet = sets[index + 1];
          if (nextSet.liftId !== set.liftId) {
            expect(useSessionStore.getState().phase).toBe('stationShift');
            expect(getByTestId('station-shift-screen')).toBeTruthy();
            await fireEvent.press(
              getByTestId('continue-station-shift-button')
            );
            // Continuing opens the exercise transition rest card before the
            // next lift's first set.
            expect(useSessionStore.getState().phase).toBe('breather');
            expect(getByTestId('transition-rest-screen')).toBeTruthy();
            await fireEvent.press(getByTestId('breather-skip-button'));
          } else if (nextSet.role === 'warmup') {
            // Intermediate warm-up sets advance directly to the next warm-up.
            expect(useSessionStore.getState().phase).toBe('active');
            expect(getByTestId('active-set-screen')).toBeTruthy();
          } else if (
            set.role === 'warmup' &&
            nextSet.role === 'work' &&
            nextSet.ordinal === 1
          ) {
            expect(useSessionStore.getState().phase).toBe('breather');
            expect(getByTestId('breather-screen')).toBeTruthy();
            await fireEvent.press(getByTestId('breather-skip-button'));
          } else {
            expect(useSessionStore.getState().phase).toBe('rest');
            expect(getByTestId('rest-timer-screen')).toBeTruthy();
            await act(async () => {
              useSessionStore.getState().finishRest();
            });
          }
          expect(useSessionStore.getState().phase).toBe('active');
        }
      }
    }
  );

  it('keeps the primary action outside the scrollable set content', async () => {
    setLaunchState('stronglifts-5x5', 'A', 'full');
    const { getByTestId } = await renderScreen();

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    const scrollContent = getByTestId('active-set-screen-scroll');
    expect(within(scrollContent).queryByTestId('done-reps-button')).toBeNull();
    expect(getByTestId('done-reps-button')).toBeTruthy();
  });
});
