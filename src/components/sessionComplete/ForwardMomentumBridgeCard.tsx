import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  EffortLevel,
  formatCarryoverSummary,
} from '../../ledger/ledgerMath';
import { useTheme } from '../../theme/ThemeProvider';
import { radii, spacing } from '../../theme/tokens';
import { AppText } from '../ui';

export interface ForwardMomentumBridgeCardProps {
  nextUpLabel: string;
  previousEffort?: EffortLevel | null;
  previousNote?: string;
}

export function ForwardMomentumBridgeCard({
  nextUpLabel,
  previousEffort,
  previousNote,
}: ForwardMomentumBridgeCardProps) {
  const { colors, mode } = useTheme();
  const ribbonColor =
    mode === 'light' ? colors.accentPrimary : colors.selectedBorder;

  return (
    <View
      testID="forward-momentum-bridge"
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceTint,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <View
          style={[styles.bookmarkRibbon, { backgroundColor: ribbonColor }]}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        />
        <View style={styles.copy}>
          <AppText variant="body-md" color="primary" testID="next-up-label">
            {nextUpLabel}
          </AppText>
          <AppText
            testID="forward-momentum-subtext"
            variant="body-sm"
            color="secondary"
          >
            Your spot is saved. No friction when you return.
          </AppText>
        </View>
      </View>

      {previousEffort ? (
        <View
          style={[
            styles.carryover,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <AppText variant="caption" color="secondary">
            Carried forward from last session
          </AppText>
          <AppText
            testID="carried-forward-summary"
            variant="body-sm"
            color="primary"
          >
            {formatCarryoverSummary(previousEffort, previousNote ?? '')}
          </AppText>
        </View>
      ) : null}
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
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bookmarkRibbon: {
    width: 8,
    height: 30,
    borderRadius: 2,
  },
  copy: {
    flex: 1,
    gap: 4,
  },
  carryover: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
});
