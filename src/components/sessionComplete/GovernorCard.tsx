import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { radii, spacing, touchTargets } from '../../theme/tokens';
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
          🔒
        </AppText>
        <AppText variant="body-md" color="primary" style={styles.title}>
          1 Safe Bonus Exercise (3 min max)
        </AppText>
      </View>

      <Pressable
        testID="governor-toggle"
        accessibilityRole="switch"
        accessibilityLabel="Add 1 set of curls / hang"
        accessibilityState={{ checked: enabled }}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.toggle,
          {
            backgroundColor: enabled ? colors.selectedTint : colors.card,
            borderColor: enabled ? colors.selectedBorder : colors.border,
            borderWidth: enabled ? 1.5 : 1,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <AppText variant="body-md" color={enabled ? 'primary' : 'secondary'}>
          Add 1 set of curls / hang
        </AppText>
        <View
          style={[
            styles.checkBox,
            {
              backgroundColor: enabled ? colors.selectedBorder : 'transparent',
              borderColor: enabled ? colors.selectedBorder : colors.inkMuted,
            },
          ]}
        >
          {enabled ? (
            <AppText variant="caption" color="onAccent">
              ✓
            </AppText>
          ) : null}
        </View>
      </Pressable>

      {enabled ? (
        <AppText testID="governor-active-note" variant="caption" color="accent">
          1 bonus active • 3 min cap
        </AppText>
      ) : null}

      <AppText variant="body-sm" color="secondary">
        You killed it today. Saving that extra 10% of energy is how you protect
        next session.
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
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
