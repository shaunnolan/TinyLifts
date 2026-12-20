import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  EffortLevel,
  formatCarryoverSummary,
} from '../../ledger/ledgerMath';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
} from '../../theme/tokens';
import { AppText } from '../ui';

export interface ForwardMomentumBridgeCardProps {
  nextUpLabel: string;
  previousEffort?: EffortLevel | null;
  previousNote?: string;
}

export function ForwardMomentumBridgeCard({
  nextUpLabel,
  previousEffort = null,
  previousNote = '',
}: ForwardMomentumBridgeCardProps) {
  const { colors } = useTheme();
  const carryoverSummary = formatCarryoverSummary(
    previousEffort,
    previousNote
  );

  return (
    <View
      testID="forward-momentum-bridge"
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <View testID="bookmark-icon">
          <Svg width={14} height={18} viewBox="0 0 14 18">
            <Path d="M1 1h12v15l-6-3-6 3z" fill={colors.inkSecondary} />
          </Svg>
        </View>
        <View style={styles.copy}>
          <AppText
            variant="body-md"
            color="primary"
            style={styles.nextUpLabel}
            testID="next-up-label"
          >
            {nextUpLabel}
          </AppText>
          <AppText
            testID="forward-momentum-subtext"
            variant="body-sm"
            color="secondary"
          >
            Your spot is saved.
          </AppText>
        </View>
      </View>

      {carryoverSummary ? (
        <View
          style={[
            styles.carryover,
            {
              backgroundColor: colors.surfaceTint,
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
            {carryoverSummary}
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
    padding: spacing.cardPaddingCompact,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  nextUpLabel: {
    fontFamily: fontFamilies.semibold,
  },
  carryover: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
});
