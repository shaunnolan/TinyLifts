import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { buildHeroLiftRows } from '../../ledger/ledgerMath';
import {
  formatLifetimeSessionsLabel,
  formatVolumeDeltaKg,
  formatWeightKgLabel,
} from '../../copy/format';
import { HERO_SUMMARY_COPY } from '../../copy/ledgerCopy';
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
 * Unified "Banked" hero card: combines a standalone vault confirmation badge,
 * stacked two-column work-set lift summary rows, two-column volume stat split
 * (warm-ups included at their logged loads), and rotating affirmation in one
 * neutral-bordered container. A gentle settle animation echoes a deposit
 * slotting into place; no confetti or seal.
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

  const liftRows = buildHeroLiftRows(completedSets, targetWeightKg);
  const hasWarmupSets = completedSets.some((set) => set.role === 'warmup');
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

      <View testID="hero-session-summary" style={styles.liftList}>
        {liftRows.length === 0 ? (
          <AppText
            variant="body-md"
            color="primary"
            style={styles.liftName}
          >
            {HERO_SUMMARY_COPY.empty}
          </AppText>
        ) : (
          liftRows.map((row) => (
            <View
              key={row.liftId}
              testID={`hero-lift-row-${row.liftId}`}
              style={styles.liftRow}
            >
              <AppText
                testID={`hero-lift-name-${row.liftId}`}
                variant="body-md"
                color="primary"
                numberOfLines={1}
                style={styles.liftName}
              >
                {row.liftName}
              </AppText>
              <AppText
                testID={`hero-lift-summary-${row.liftId}`}
                variant="body-md"
                color="primary"
                tabular
                numberOfLines={1}
                style={styles.liftSummary}
              >
                {row.summary}
              </AppText>
            </View>
          ))
        )}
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
          {hasWarmupSets ? (
            <AppText
              testID="hero-volume-warmup-note"
              variant="caption"
              color="secondary"
            >
              {SESSION_COMPLETE_COPY.volumeIncludesWarmups}
            </AppText>
          ) : null}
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
  lockBadge: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  lockBadgeText: {
    fontFamily: fontFamilies.semibold,
  },
  liftList: {
    gap: 6,
    alignSelf: 'stretch',
  },
  liftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'nowrap',
    gap: 8,
  },
  liftName: {
    flexShrink: 1,
    fontFamily: fontFamilies.semibold,
  },
  liftSummary: {
    flexShrink: 0,
    fontFamily: fontFamilies.semibold,
    textAlign: 'right',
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
