import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  formatNextUpLabel,
  formatNextUpWeight,
} from '../copy/format';
import { ForwardMomentumBridgeCard } from '../components/sessionComplete/ForwardMomentumBridgeCard';
import { ThemeProvider } from '../theme/ThemeProvider';

describe('Forward Momentum Bridge bookmark layout', () => {
  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'keeps the reps × weight segment unbroken for long lift names in %s at %spx',
    async (theme, _width) => {
      const nextUpLabel = formatNextUpLabel({
        workoutId: 'B',
        liftName: 'Overhead press',
        reps: 5,
        weightKg: 30,
        firstSetLabel: FIRST_SET_LABELS.firstWarmup,
      });
      const nextUpWeightLabel = formatNextUpWeight(5, 30);
      const screen = await render(
        <ThemeProvider initialPreference={theme}>
          <ForwardMomentumBridgeCard
            nextUpLabel={nextUpLabel}
            nextUpWeightLabel={nextUpWeightLabel}
          />
        </ThemeProvider>
      );

      const label = screen.getByTestId('next-up-label');
      expect(label).toHaveTextContent(nextUpLabel);
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.adjustsFontSizeToFit).toBe(true);
      expect(label.props.minimumFontScale).toBe(0.85);
      const weight = screen.getByTestId('next-up-weight');
      expect(weight).toHaveTextContent(nextUpWeightLabel);
      expect(weight.props.numberOfLines).toBe(1);
      expect(StyleSheet.flatten(weight.props.style)).toMatchObject({
        flexShrink: 0,
      });
      expect(screen.getByTestId('forward-momentum-subtext')).toHaveTextContent(
        /\S/
      );
      expect(nextUpLabel).toBe(
        'Next up: Workout B • Overhead press — First warm-up (5 × 30 kg)'
      );
    }
  );
});
