import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  EFFORT_OPTIONS,
  EffortLevel,
} from '../../ledger/ledgerMath';
import { formatEffortAccessibilityLabel } from '../../copy/format';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
  touchTargets,
} from '../../theme/tokens';
import { AppText } from '../ui';

export interface EffortLoggerProps {
  effort: EffortLevel | null;
  note: string;
  onSelectEffort: (effort: EffortLevel | null) => void;
  onChangeNote: (note: string) => void;
  /** Optional focus observer so Screen 5 back can dismiss the keyboard first. */
  onNoteFocusChange?: (focused: boolean) => void;
}

export function EffortLogger({
  effort,
  note,
  onSelectEffort,
  onChangeNote,
  onNoteFocusChange,
}: EffortLoggerProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container} testID="effort-logger">
      <AppText
        variant="body-md"
        color="primary"
        style={styles.questionLabel}
      >
        {SESSION_COMPLETE_COPY.effortQuestion}
      </AppText>

      <View style={styles.chipRow}>
        {EFFORT_OPTIONS.map((option) => {
          const selected = option.id === effort;
          return (
            <Pressable
              key={option.id}
              testID={`effort-chip-${option.id}`}
              accessibilityRole="button"
              accessibilityLabel={formatEffortAccessibilityLabel(
                option.label
              )}
              accessibilityState={{ selected }}
              onPress={() =>
                onSelectEffort(selected ? null : option.id)
              }
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: selected
                    ? colors.selectionFill
                    : colors.card,
                  borderColor: selected
                    ? colors.selectionBorder
                    : colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <AppText
                variant="body-md"
                color="secondary"
                style={
                  selected
                    ? [styles.selectedChipLabel, { color: colors.selectionInk }]
                    : undefined
                }
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        testID="session-note-input"
        accessibilityLabel={
          SESSION_COMPLETE_COPY.noteInputAccessibilityLabel
        }
        placeholder={SESSION_COMPLETE_COPY.noteInputPlaceholder}
        placeholderTextColor={colors.inkMuted}
        value={note}
        onChangeText={onChangeNote}
        onFocus={() => onNoteFocusChange?.(true)}
        onBlur={() => onNoteFocusChange?.(false)}
        style={[
          styles.noteInput,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.inkPrimary,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  questionLabel: {
    fontFamily: fontFamilies.semibold,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    minHeight: touchTargets.min,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  selectedChipLabel: {
    fontFamily: fontFamilies.bold,
  },
  noteInput: {
    height: 44,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.cardPaddingCompact,
    paddingVertical: spacing.cardPaddingCompact,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 18,
  },
});
