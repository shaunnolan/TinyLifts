import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatLogRepsAccessibilityLabel } from '../copy/format';
import { useTheme } from '../theme/ThemeProvider';
import { radii, touchTargets } from '../theme/tokens';
import { AppText } from './ui';

export function NeutralRepGrid({
  targetReps,
  onSelect,
}: {
  targetReps: number;
  onSelect: (reps: number) => void;
}) {
  const { colors } = useTheme();
  const options = Array.from(
    { length: Math.max(0, targetReps - 1) },
    (_, index) => index + 1
  );

  if (options.length === 0) {
    return null;
  }

  return (
    <View testID="neutral-rep-grid" style={styles.row}>
      {options.map((reps) => (
        <Pressable
          key={reps}
          testID={`rep-option-${reps}`}
          accessibilityRole="button"
          accessibilityLabel={formatLogRepsAccessibilityLabel(reps)}
          cancelable={false}
          onPress={() => onSelect(reps)}
          style={({ pressed }) => [
            styles.option,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <AppText variant="body-lg" tabular>
            {String(reps)}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  option: {
    flex: 1,
    minHeight: touchTargets.min,
    minWidth: touchTargets.min,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
});
