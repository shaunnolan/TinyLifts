import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import {
  EMPTY_BAR_SLEEVE_GEOMETRY,
  RIGHT_SLEEVE_COLORS,
  RightSleeveBase,
} from './RightSleeveBase';
import { AppText } from './ui';

export function EmptyBarSleeve({ weightKg = 20 }: { weightKg?: number }) {
  const { mode } = useTheme();

  return (
    <View style={styles.container}>
      <RightSleeveBase
        geometry={EMPTY_BAR_SLEEVE_GEOMETRY}
        colors={RIGHT_SLEEVE_COLORS[mode]}
        height={44}
        accessibilityLabel={`Empty Olympic barbell sleeve, ${weightKg} kg`}
      />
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
