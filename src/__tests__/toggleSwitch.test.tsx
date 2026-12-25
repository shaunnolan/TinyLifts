import React, { useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import {
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react-native';
import {
  ToggleSwitch,
  TOGGLE_SWITCH_DURATION_MS,
  TOGGLE_SWITCH_EASING,
  TOGGLE_SWITCH_THUMB_SIZE,
  TOGGLE_SWITCH_THUMB_TRAVEL,
  TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT,
  TOGGLE_SWITCH_TOUCH_TARGET_WIDTH,
} from '../components/settings/ToggleSwitch';
import { ThemeProvider } from '../theme/ThemeProvider';
import { darkPalette, lightPalette } from '../theme/tokens';

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function ControlledSwitch({
  initial = false,
  reduceMotion,
}: {
  initial?: boolean;
  reduceMotion?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <ToggleSwitch
      testID="toggle-switch"
      value={value}
      onValueChange={setValue}
      accessibilityLabel="Test reminder"
      reduceMotion={reduceMotion}
    />
  );
}

async function renderSwitch(
  theme: 'light' | 'dark' = 'light',
  props: { initial?: boolean; reduceMotion?: boolean } = {}
) {
  return render(
    <ThemeProvider initialPreference={theme}>
      <ControlledSwitch {...props} />
    </ThemeProvider>
  );
}

function mockTimingImmediately() {
  return jest
    .spyOn(Animated, 'timing')
    .mockImplementation((value, config) => {
      return {
        start: (callback?: (result: { finished: boolean }) => void) => {
          (value as Animated.Value).setValue(Number(config.toValue));
          callback?.({ finished: true });
        },
        stop: jest.fn(),
        reset: jest.fn(),
      } as unknown as Animated.CompositeAnimation;
    });
}

describe('ToggleSwitch', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(['light', 'dark'] as const)(
    'toggles with %s palette colors, accessible state, and a sliding thumb',
    async (theme) => {
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const timingSpy = mockTimingImmediately();
      const screen = await renderSwitch(theme, { reduceMotion: false });
      const toggle = screen.getByTestId('toggle-switch');

      expect(toggle.props.role).toBe('switch');
      expect(toggle.props.accessibilityRole).toBe('switch');
      expect(toggle.props.accessibilityState).toMatchObject({
        checked: false,
      });
      expect(toggle.props.accessibilityLabel).toBe('Test reminder');
      expect(flattenedStyle(toggle)).toMatchObject({
        width: TOGGLE_SWITCH_TOUCH_TARGET_WIDTH,
        height: TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT,
      });
      expect(TOGGLE_SWITCH_TOUCH_TARGET_WIDTH).toBeGreaterThanOrEqual(44);
      expect(TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT).toBeGreaterThanOrEqual(44);
      expect(
        flattenedStyle(screen.getByTestId('toggle-switch-track'))
          .backgroundColor
      ).toBe(palette.switchTrackOff);
      expect(
        flattenedStyle(screen.getByTestId('toggle-switch-thumb'))
      ).toMatchObject({
        backgroundColor: palette.switchThumb,
        width: TOGGLE_SWITCH_THUMB_SIZE,
        height: TOGGLE_SWITCH_THUMB_SIZE,
      });
      expect(timingSpy).not.toHaveBeenCalled();

      await fireEvent.press(toggle);

      expect(
        screen.getByTestId('toggle-switch').props.accessibilityState
      ).toMatchObject({ checked: true });
      expect(
        flattenedStyle(screen.getByTestId('toggle-switch-track'))
          .backgroundColor
      ).toBe(palette.switchTrackOn);
      expect(timingSpy).toHaveBeenCalledTimes(1);
      const onConfig = timingSpy.mock.calls[0][1];
      expect(onConfig.toValue).toBe(1);
      expect(onConfig.duration).toBe(TOGGLE_SWITCH_DURATION_MS);
      expect(onConfig.easing).toBe(TOGGLE_SWITCH_EASING);
      expect(onConfig.useNativeDriver).toBe(true);
      expect(TOGGLE_SWITCH_THUMB_TRAVEL).toBeGreaterThan(0);
      expect(
        flattenedStyle(screen.getByTestId('toggle-switch-thumb')).transform
      ).toBeTruthy();

      await fireEvent.press(screen.getByTestId('toggle-switch'));

      expect(
        screen.getByTestId('toggle-switch').props.accessibilityState
      ).toMatchObject({ checked: false });
      expect(
        flattenedStyle(screen.getByTestId('toggle-switch-track'))
          .backgroundColor
      ).toBe(palette.switchTrackOff);
      expect(timingSpy).toHaveBeenCalledTimes(2);
      expect(timingSpy.mock.calls[1][1].toValue).toBe(0);
      await screen.unmount();
    }
  );

  it('skips thumb animation when reduced motion is requested by prop', async () => {
    const timingSpy = jest.spyOn(Animated, 'timing');
    const screen = await renderSwitch('light', { reduceMotion: true });

    expect(timingSpy).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('toggle-switch'));
    expect(
      screen.getByTestId('toggle-switch').props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(
      flattenedStyle(screen.getByTestId('toggle-switch-track'))
        .backgroundColor
    ).toBe(lightPalette.switchTrackOn);
    expect(timingSpy).not.toHaveBeenCalled();
    await screen.unmount();
  });

  it('honors the system reduce-motion preference', async () => {
    const reduceMotionSpy = jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    const timingSpy = jest.spyOn(Animated, 'timing');
    const screen = await renderSwitch('dark');

    await waitFor(() => {
      expect(reduceMotionSpy).toHaveBeenCalled();
    });
    await fireEvent.press(screen.getByTestId('toggle-switch'));
    expect(
      screen.getByTestId('toggle-switch').props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(timingSpy).not.toHaveBeenCalled();
    await screen.unmount();
  });

  it('shows a focus outline while focused', async () => {
    const screen = await renderSwitch('light', { reduceMotion: true });

    expect(
      flattenedStyle(screen.getByTestId('toggle-switch')).borderColor
    ).toBe('transparent');
    await fireEvent(screen.getByTestId('toggle-switch'), 'focus');
    expect(
      flattenedStyle(screen.getByTestId('toggle-switch')).borderColor
    ).toBe(lightPalette.selectionBorder);
    await fireEvent(screen.getByTestId('toggle-switch'), 'blur');
    expect(
      flattenedStyle(screen.getByTestId('toggle-switch')).borderColor
    ).toBe('transparent');
    expect(darkPalette.selectionBorder).toBe('#10B981');
    await screen.unmount();
  });
});
