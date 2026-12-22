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
}

export function EffortLogger({
  effort,
  note,
  onSelectEffort,
  onChangeNote,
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
                    ? colors.selectedTint
                    : colors.card,
                  borderColor: selected
                    ? colors.selectedBorder
                    : colors.border,
                  borderWidth: selected ? 1.5 : 1,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <AppText
                variant="body-md"
                color={selected ? 'primary' : 'secondary'}
                style={selected ? styles.selectedLabel : undefined}
              >
                {option.label}
              </AppText>
              {selected ? (
                <AppText variant="caption" color="accent">
                  {SESSION_COMPLETE_COPY.checkmark}
                </AppText>
              ) : null}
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
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 8,
  },
  selectedLabel: {
    fontFamily: fontFamilies.bold,
  },
  noteInput: {
    minHeight: touchTargets.min,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.cardPaddingCompact,
    paddingVertical: 10,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
  },
});
