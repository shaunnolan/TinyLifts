import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies, radii, touchTargets } from '../../theme/tokens';
import { AppText } from '../ui';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testIDPrefix: string;
  compact?: boolean;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
  compact = false,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();

  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={`${testIDPrefix}-${option.value}`}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.option,
              compact && styles.optionCompact,
              {
                backgroundColor: selected
                  ? colors.selectionFill
                  : colors.surfaceTint,
                borderColor: selected
                  ? colors.selectionBorder
                  : colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <AppText
              variant="body-md"
              color={selected ? 'primary' : 'secondary'}
              numberOfLines={1}
              style={[
                styles.label,
                compact && styles.labelCompact,
                selected && {
                  color: colors.selectionInk,
                  fontFamily: fontFamilies.bold,
                },
              ]}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  rowCompact: {
    gap: 6,
  },
  option: {
    flex: 1,
    minHeight: touchTargets.min,
    borderWidth: 1,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  optionCompact: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  label: {
    textAlign: 'center',
    fontFamily: fontFamilies.regular,
  },
  labelCompact: {
    fontSize: 13,
    lineHeight: 18,
  },
});
