import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
} from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useTheme } from '../../theme/ThemeProvider';

export const TOGGLE_SWITCH_TRACK_WIDTH = 48;
export const TOGGLE_SWITCH_TRACK_HEIGHT = 28;
export const TOGGLE_SWITCH_THUMB_SIZE = 24;
export const TOGGLE_SWITCH_TRACK_PADDING = 2;
export const TOGGLE_SWITCH_THUMB_TRAVEL =
  TOGGLE_SWITCH_TRACK_WIDTH -
  TOGGLE_SWITCH_THUMB_SIZE -
  TOGGLE_SWITCH_TRACK_PADDING * 2;
export const TOGGLE_SWITCH_DURATION_MS = 160;
export const TOGGLE_SWITCH_EASING = Easing.out(Easing.ease);
export const TOGGLE_SWITCH_TOUCH_TARGET_WIDTH = 52;
export const TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT = 44;

export interface ToggleSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
  accessibilityLabel?: string;
  /** nativeID of the visible title that labels this switch. */
  labelledBy?: string;
  /** nativeID of the visible description associated with this switch. */
  describedBy?: string;
  disabled?: boolean;
  /** Optional override for tests or explicit reduced-motion behavior. */
  reduceMotion?: boolean;
}

/**
 * Standard Settings pill switch: emerald track when on, neutral cool-grey
 * track when off, and a white thumb that slides right when on. Honours the
 * system reduce-motion preference.
 */
export function ToggleSwitch({
  value,
  onValueChange,
  testID,
  accessibilityLabel,
  labelledBy,
  describedBy,
  disabled = false,
  reduceMotion: reduceMotionOverride,
}: ToggleSwitchProps) {
  const { colors } = useTheme();
  const systemReduceMotion = useReducedMotion();
  const effectiveReduceMotion =
    reduceMotionOverride ?? systemReduceMotion ?? false;
  const motionReady =
    reduceMotionOverride !== undefined || systemReduceMotion !== null;

  const targetValue = value ? 1 : 0;
  const progress = useRef(new Animated.Value(targetValue)).current;
  const previousTargetRef = useRef(targetValue);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!motionReady) {
      return;
    }
    if (effectiveReduceMotion) {
      progress.stopAnimation();
      progress.setValue(targetValue);
      previousTargetRef.current = targetValue;
      return;
    }
    if (previousTargetRef.current === targetValue) {
      return;
    }
    previousTargetRef.current = targetValue;
    const animation = Animated.timing(progress, {
      toValue: targetValue,
      duration: TOGGLE_SWITCH_DURATION_MS,
      easing: TOGGLE_SWITCH_EASING,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [effectiveReduceMotion, motionReady, progress, targetValue]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, TOGGLE_SWITCH_THUMB_TRAVEL],
  });

  // RN 0.88's generated types omit aria-describedby, though Pressable passes
  // it through to the host view for assistive technology.
  const ariaDescribedByProps = describedBy
    ? ({ 'aria-describedby': describedBy } as unknown as PressableProps)
    : undefined;

  return (
    <Pressable
      {...ariaDescribedByProps}
      testID={testID}
      role="switch"
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [
        styles.touchTarget,
        {
          borderColor: focused ? colors.selectionBorder : 'transparent',
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <View
        testID={testID ? `${testID}-track` : undefined}
        style={[
          styles.track,
          {
            backgroundColor: value
              ? colors.switchTrackOn
              : colors.switchTrackOff,
          },
        ]}
      >
        <Animated.View
          testID={testID ? `${testID}-thumb` : undefined}
          style={[
            styles.thumb,
            {
              backgroundColor: colors.switchThumb,
              transform: [{ translateX }],
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    width: TOGGLE_SWITCH_TOUCH_TARGET_WIDTH,
    height: TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT,
    minWidth: TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT,
    minHeight: TOGGLE_SWITCH_TOUCH_TARGET_HEIGHT,
    borderWidth: 2,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  track: {
    width: TOGGLE_SWITCH_TRACK_WIDTH,
    height: TOGGLE_SWITCH_TRACK_HEIGHT,
    borderRadius: TOGGLE_SWITCH_TRACK_HEIGHT / 2,
    padding: TOGGLE_SWITCH_TRACK_PADDING,
    justifyContent: 'center',
  },
  thumb: {
    width: TOGGLE_SWITCH_THUMB_SIZE,
    height: TOGGLE_SWITCH_THUMB_SIZE,
    borderRadius: TOGGLE_SWITCH_THUMB_SIZE / 2,
  },
});

export default ToggleSwitch;
