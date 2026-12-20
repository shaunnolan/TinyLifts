import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  formatHeroSessionSummary,
  formatSessionCount,
  formatVaultDetails,
} from '../../ledger/ledgerMath';
import { formatWeightKg } from '../../solver/plateSolver';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
} from '../../theme/tokens';
import { CompletedSetRecord } from '../../program/programEngine';
import { AppText } from '../ui';

export interface BankedHeroCardProps {
  completedSets: readonly CompletedSetRecord[];
  targetWeightKg: number;
  addedKg: number;
  lifetimeBankKg: number;
  sessionsBanked: number;
  affirmation: string;
  testID?: string;
}

const SETTLE_DURATION_MS = 320;
const SETTLE_EASING = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Unified "Banked" hero card: combines the vault confirmation, session
 * summary, additive lifetime bank delta, lifetime metadata, and rotating
 * affirmation into one quiet neutral-bordered container. A gentle settle
 * animation echoes a deposit slotting into place; no confetti or seal.
 */
export function BankedHeroCard({
  completedSets,
  targetWeightKg,
  addedKg,
  lifetimeBankKg,
  sessionsBanked,
  affirmation,
  testID = 'banked-hero-card',
}: BankedHeroCardProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const settle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      settle.stopAnimation();
      settle.setValue(1);
      return;
    }
    const animation = Animated.timing(settle, {
      toValue: 1,
      duration: SETTLE_DURATION_MS,
      easing: SETTLE_EASING,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, settle]);

  const translateY = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });
  const opacity = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 1],
  });

  const summary = formatHeroSessionSummary(completedSets);
  const details = formatVaultDetails(completedSets, targetWeightKg);
  const lifetimeCount = formatSessionCount(sessionsBanked);

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          testID="vault-locked-badge"
          style={[
            styles.lockBadge,
            {
              backgroundColor: colors.selectedTint,
              borderColor: colors.selectedBorder,
            },
          ]}
        >
          <AppText
            variant="caption"
            color="primary"
            style={styles.lockBadgeText}
          >
            ✓ Vault locked
          </AppText>
        </View>
        <AppText
          testID="hero-session-summary"
          variant="body-md"
          color="primary"
          style={styles.summaryText}
        >
          {summary}
        </AppText>
      </View>

      <View testID="hero-volume-row" style={styles.volumeRow}>
        <AppText
          testID="hero-volume-delta"
          variant="h1"
          color="primary"
          tabular
        >
          {`+ ${formatWeightKg(addedKg)} kg`}
        </AppText>
        <AppText variant="body-md" color="secondary">
          added to your lifetime bank
        </AppText>
      </View>

      <View testID="hero-meta-row" style={styles.metaRow}>
        <AppText
          testID="hero-session-meta"
          variant="body-sm"
          color="secondary"
          tabular
          style={styles.metaText}
        >
          {`Session: ${details}`}
        </AppText>
        <AppText
          testID="hero-lifetime-meta"
          variant="body-sm"
          color="secondary"
          tabular
          style={styles.metaText}
        >
          {`Lifetime: ${formatWeightKg(lifetimeBankKg)} kg · ${lifetimeCount}`}
        </AppText>
      </View>

      <View
        testID="affirmation-strip"
        style={[
          styles.affirmationStrip,
          { backgroundColor: colors.selectedTint },
        ]}
      >
        <AppText
          testID="affirmation-text"
          variant="body-sm"
          color="primary"
        >
          {affirmation}
        </AppText>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: spacing.sectionGap,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  lockBadge: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  lockBadgeText: {
    fontFamily: fontFamilies.semibold,
  },
  summaryText: {
    flexShrink: 1,
    fontFamily: fontFamilies.semibold,
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 6,
    rowGap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 4,
  },
  metaText: {
    flexShrink: 1,
  },
  affirmationStrip: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
