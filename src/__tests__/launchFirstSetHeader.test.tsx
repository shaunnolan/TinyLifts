import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  WORKOUT_PILL_COLORS,
  WORKOUT_PILL_TEST_IDS,
} from '../components/WorkoutPill';
import { ACTIVE_SET_COPY, FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  formatFirstSetCardTitle,
  formatRepsWeight,
  formatWorkoutLabel,
} from '../copy/format';
import { LIFT_NAMES } from '../program/programEngine';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 360, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function resetLaunch(workoutId: 'A' | 'B' = 'A') {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId,
    battery: 'full',
    completedSets: [],
    savedActiveSession: null,
  });
}

async function renderLaunch(theme: 'light' | 'dark' = 'light') {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    unknown
  >;
}

describe('Launch first-set card header', () => {
  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'renders the title row with a quiet Workout A pill in %s at %spx',
    async (theme, width) => {
      resetLaunch('A');
      const screen = await render(
        <SafeAreaProvider
          initialMetrics={{
            ...initialMetrics,
            frame: { ...initialMetrics.frame, width },
          }}
        >
          <ThemeProvider initialPreference={theme}>
            <EmptyBarSmokeScreen />
          </ThemeProvider>
        </SafeAreaProvider>
      );
      const { getByTestId, getByText } = screen;
      const header = getByTestId('launch-first-set-header');
      const title = getByTestId('launch-first-set-title');
      const pill = getByTestId(WORKOUT_PILL_TEST_IDS.root);
      const pillLabel = getByTestId(WORKOUT_PILL_TEST_IDS.label);

      expect(flattenedStyle(header)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
      });
      expect(title.props.children).toBe(
        formatFirstSetCardTitle(LIFT_NAMES.squat, FIRST_SET_LABELS.emptyBar)
      );
      expect(flattenedStyle(title)).toMatchObject({
        flex: 1,
        minWidth: 0,
        fontFamily: fontFamilies.bold,
      });
      expect(flattenedStyle(pill)).toMatchObject({
        backgroundColor: WORKOUT_PILL_COLORS[theme].backgroundColor,
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: 9999,
        flexShrink: 0,
      });
      expect(pillLabel.props.children).toBe(formatWorkoutLabel('A'));
      expect(flattenedStyle(pillLabel)).toMatchObject({
        color: WORKOUT_PILL_COLORS[theme].color,
        fontFamily: fontFamilies.semibold,
        fontSize: 12,
      });

      // Rest of the Launch content remains intact.
      expect(getByTestId('runway-pill')).toBeTruthy();
      expect(getByTestId('battery-option-full')).toBeTruthy();
      expect(getByText(formatRepsWeight(5, 20))).toBeTruthy();
      expect(getByText(ACTIVE_SET_COPY.firstSetContract)).toBeTruthy();
    }
  );

  it('updates the pill label for Workout B', async () => {
    resetLaunch('B');
    const { getByTestId } = await renderLaunch('light');

    expect(getByTestId(WORKOUT_PILL_TEST_IDS.label).props.children).toBe(
      formatWorkoutLabel('B')
    );
  });
});
