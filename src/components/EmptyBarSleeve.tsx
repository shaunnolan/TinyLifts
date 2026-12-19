import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './ui';

export function EmptyBarSleeve({ weightKg = 20 }: { weightKg?: number }) {
  const { colors, mode } = useTheme();
  const barFill = mode === 'light' ? '#CBD5E1' : '#475569';
  const collarFill = mode === 'light' ? '#94A3B8' : '#64748B';
  const strokeColor = colors.inkPrimary;

  return (
    <View style={styles.container}>
      <Svg
        width="100%"
        height={44}
        viewBox="0 0 280 44"
        accessibilityLabel={`Empty Olympic barbell sleeve, ${weightKg} kg`}
      >
        {/* Left bar section (thicker than the right loading sleeve) */}
        <Rect
          x={8}
          y={15}
          width={56}
          height={14}
          rx={3}
          fill={barFill}
          stroke={strokeColor}
          strokeWidth={1.2}
        />
        {/* Sleeve collar stop */}
        <Rect
          x={64}
          y={10}
          width={14}
          height={24}
          rx={3}
          fill={collarFill}
          stroke={strokeColor}
          strokeWidth={1.2}
        />
        {/* Right longer sleeve */}
        <Rect
          x={78}
          y={18}
          width={186}
          height={8}
          rx={2}
          fill={barFill}
          stroke={strokeColor}
          strokeWidth={1.2}
        />
      </Svg>
      <AppText variant="caption" color="muted" tabular>
        {`Empty bar (0 plates) • ${weightKg} kg`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
});
