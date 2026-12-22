import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { formatHeroSessionSummary } from '../../ledger/ledgerMath';
import {
  formatLifetimeSessionsLabel,
  formatVolumeDeltaKg,
  formatWeightKgLabel,
} from '../../copy/format';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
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
 * Unified "Banked" hero card: combines the vault confirmation, concise
 * sets × reps @ weight summary, two-column volume stat split, and rotating
 * affirmation in one neutral-bordered container. A gentle settle animation
 * echoes a deposit slotting into place; no confetti or seal.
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

  const summary = formatHeroSessionSummary(completedSets, targetWeightKg);
  const lifetimeLabel = formatLifetimeSessionsLabel(sessionsBanked);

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
            {SESSION_COMPLETE_COPY.vaultLockedBadge}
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

      <View testID="hero-stats-row" style={styles.statsRow}>
        <View testID="hero-volume-column" style={styles.statColumn}>
          <AppText
            testID="hero-volume-delta"
            variant="h1"
            color="primary"
            tabular
          >
            {formatVolumeDeltaKg(addedKg)}
          </AppText>
          <AppText variant="body-sm" color="secondary">
            {SESSION_COMPLETE_COPY.volumeToday}
          </AppText>
        </View>

        <View
          testID="hero-stats-divider"
          style={[styles.statsDivider, { backgroundColor: colors.border }]}
        />

        <View testID="hero-lifetime-column" style={styles.statColumn}>
          <AppText
            testID="hero-lifetime-total"
            variant="h1"
            color="primary"
            tabular
          >
            {formatWeightKgLabel(lifetimeBankKg)}
          </AppText>
          <AppText variant="body-sm" color="secondary" tabular>
            {lifetimeLabel}
          </AppText>
        </View>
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
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sectionGap,
  },
  statColumn: {
    flex: 1,
    gap: 2,
  },
  statsDivider: {
    width: 1,
    alignSelf: 'stretch',
  },
  affirmationStrip: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
