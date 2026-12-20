import React from 'react';
import { StyleSheet, View } from 'react-native';
import { formatWeightKg } from '../../solver/plateSolver';
import { useTheme } from '../../theme/ThemeProvider';
import { radii, spacing } from '../../theme/tokens';
import { AppText } from '../ui';

export interface LifetimeLedgerCardProps {
  addedKg: number;
  lifetimeBankKg: number;
  sessionsBanked: number;
}

function SafeLedgerIcon() {
  const { colors } = useTheme();
  return (
    <View
      style={styles.safeIcon}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={[
          styles.safeBody,
          {
            backgroundColor: colors.surfaceTint,
            borderColor: colors.inkSecondary,
          },
        ]}
      >
        <View
          style={[styles.safeDial, { borderColor: colors.accentPrimary }]}
        >
          <View
            style={[
              styles.safeDialHub,
              { backgroundColor: colors.accentPrimary },
            ]}
          />
          <View
            style={[
              styles.safeDialSpoke,
              { backgroundColor: colors.accentPrimary },
            ]}
          />
        </View>
        <View
          style={[
            styles.safeHandle,
            { borderColor: colors.inkSecondary },
          ]}
        />
      </View>
    </View>
  );
}

/**
 * Purely additive ledger card. Deliberately contains no streaks, calendars,
 * missed days, or overdue language: only deposits and total sessions banked.
 */
export function LifetimeLedgerCard({
  addedKg,
  lifetimeBankKg,
  sessionsBanked,
}: LifetimeLedgerCardProps) {
  const { colors } = useTheme();

  return (
    <View
      testID="lifetime-ledger-card"
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <SafeLedgerIcon />
        <View style={styles.headerCopy}>
          <AppText variant="body-sm" color="secondary">
            Lifetime bank ledger
          </AppText>
          <AppText variant="caption" color="muted">
            Safe deposit
          </AppText>
        </View>
      </View>

      <AppText
        testID="ledger-added-line"
        variant="h2"
        tabular
      >
        {`+ ${formatWeightKg(addedKg)} kg added to your lifetime bank`}
      </AppText>

      <AppText
        testID="ledger-sessions-line"
        variant="body-md"
        color="secondary"
        tabular
      >
        {`${sessionsBanked} total sessions banked`}
      </AppText>

      <View
        style={[
          styles.totalRow,
          {
            backgroundColor: colors.selectedTint,
            borderColor: colors.selectedBorder,
          },
        ]}
      >
        <AppText variant="caption" color="secondary">
          Lifetime total
        </AppText>
        <AppText
          testID="ledger-lifetime-total"
          variant="body-sm"
          color="primary"
          tabular
        >
          {`${formatWeightKg(lifetimeBankKg)} kg`}
        </AppText>
      </View>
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
    gap: 10,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  safeIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeBody: {
    width: 40,
    height: 38,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeDial: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeDialHub: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  safeDialSpoke: {
    position: 'absolute',
    width: 2,
    height: 7,
    top: 1,
    borderRadius: 1,
  },
  safeHandle: {
    position: 'absolute',
    right: -5,
    width: 5,
    height: 14,
    borderWidth: 1.5,
    borderLeftWidth: 0,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
