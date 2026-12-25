import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ADJUST_TRIGGER_COPY } from '../copy/weightAdjustCopy';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { AppText } from './ui';

/**
 * Quiet borderless ghost trigger on the active work-set heading row. Never
 * rendered on warm-up cards, breathers, rest, or station shifts.
 */
export function AdjustWeightTrigger({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();

  return (
    <Pressable
      testID="adjust-weight-button"
      accessibilityRole="button"
      accessibilityLabel={ADJUST_TRIGGER_COPY.accessibilityLabel}
      cancelable={false}
      onPress={onPress}
      style={({ pressed }) => [
        styles.trigger,
        { opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <Svg
        testID="adjust-weight-pencil-icon"
        width={14}
        height={14}
        viewBox="0 0 24 24"
      >
        <Path
          d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
          fill="none"
          stroke={colors.inkSecondary}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <AppText
        variant="body-sm"
        color="secondary"
        style={[styles.label, { color: colors.inkSecondary }]}
      >
        {ADJUST_TRIGGER_COPY.label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 4,
    paddingVertical: 4,
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  label: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
  },
});
