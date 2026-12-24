import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GOVERNOR_COPY } from '../../copy/sessionCompleteCopy';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies, radii, spacing, touchTargets } from '../../theme/tokens';
import { AppText } from '../ui';

export interface GovernorCardProps {
  enabled: boolean;
  onToggle: () => void;
}

/**
 * The Governor: Full Battery sessions only. One strictly capped 3-minute Safe
 * Bonus toggle, never a list of extra exercises.
 */
export function GovernorCard({ enabled, onToggle }: GovernorCardProps) {
  const { colors } = useTheme();

  return (
    <View
      testID="governor-card"
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceTint,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <AppText variant="body-md" color="secondary">
          {GOVERNOR_COPY.lockGlyph}
        </AppText>
        <AppText variant="body-md" color="primary" style={styles.title}>
          {GOVERNOR_COPY.title}
        </AppText>
      </View>

      <Pressable
        testID="governor-toggle"
        accessibilityRole="switch"
        accessibilityLabel={GOVERNOR_COPY.toggleLabel}
        accessibilityState={{ checked: enabled }}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.toggle,
          {
            backgroundColor: enabled ? colors.selectionFill : colors.card,
            borderColor: enabled ? colors.selectionBorder : colors.border,
            borderWidth: 1,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <AppText
          variant="body-md"
          color={enabled ? 'primary' : 'secondary'}
          style={
            enabled
              ? [styles.enabledLabel, { color: colors.selectionInk }]
              : undefined
          }
        >
          {GOVERNOR_COPY.toggleLabel}
        </AppText>
      </Pressable>

      {enabled ? (
        <AppText testID="governor-active-note" variant="caption" color="accent">
          {GOVERNOR_COPY.activeNote}
        </AppText>
      ) : null}

      <AppText variant="body-sm" color="secondary">
        {GOVERNOR_COPY.explanation}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
  },
  toggle: {
    minHeight: touchTargets.min,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.cardPaddingCompact,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  enabledLabel: {
    fontFamily: fontFamilies.bold,
  },
});
