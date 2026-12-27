import React from 'react';
import { StyleSheet, View } from 'react-native';
import { formatWorkoutLabel } from '../copy/format';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { AppText } from './ui';

/** Quiet workout label pill shown in the Launch first-set card header. */
export const WORKOUT_PILL_COLORS = {
  light: { backgroundColor: '#F1F5F9', color: '#56606B' },
  dark: { backgroundColor: '#1E2630', color: '#94A3B8' },
} as const;

export const WORKOUT_PILL_TEST_IDS = {
  root: 'launch-workout-pill',
  label: 'launch-workout-pill-label',
} as const;

export function WorkoutPill({ workoutId }: { workoutId: string }) {
  const { mode } = useTheme();
  const palette = WORKOUT_PILL_COLORS[mode];

  return (
    <View
      testID={WORKOUT_PILL_TEST_IDS.root}
      style={[styles.pill, { backgroundColor: palette.backgroundColor }]}
    >
      <AppText
        testID={WORKOUT_PILL_TEST_IDS.label}
        variant="body-sm"
        style={[styles.label, { color: palette.color }]}
      >
        {formatWorkoutLabel(workoutId)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: 9999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  label: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
});

export default WorkoutPill;
