import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { formatVolumeDeltaKg } from '../../copy/format';
import { HERO_SUMMARY_COPY } from '../../copy/ledgerCopy';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { buildHeroLiftRows } from '../../ledger/ledgerMath';
import type { TopLiftSummary } from '../../ledger/ledgerMath';
import type { CompletedSetRecord } from '../../program/programEngine';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
} from '../../theme/tokens';
import { AppText } from '../ui';
import { TopLiftMedallion } from './TopLiftMedallion';

export interface TodayWorkoutCardProps {
  completedSets: readonly CompletedSetRecord[];
  targetWeightKg: number;
  addedKg: number;
  topLift: TopLiftSummary | null;
  testID?: string;
}

const SETTLE_DURATION_MS = 320;
const SETTLE_EASING = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * "Today's workout" card: top-lift medallion + status pill beside work-set
 * lift rows, a divider, and a centered warm-up-inclusive volume payoff.
 * Header uses Secondary Ink in light mode and Primary Ink in dark mode so the
 * quiet header stays readable against the dark card surface.
 */
export function TodayWorkoutCard({
  completedSets,
  targetWeightKg,
  addedKg,
  topLift,
  testID = 'today-workout-card',
}: TodayWorkoutCardProps) {
  const { mode, colors } = useTheme();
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
  const hasWarmupReps = completedSets.some(
    (set) => set.role === 'warmup' && set.reps > 0
  );
  const dividerColor = mode === 'light' ? '#E2E8F0' : colors.border;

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
      <AppText
        testID="today-workout-title"
        variant="body-md"
        color={mode === 'light' ? 'secondary' : 'primary'}
        style={styles.title}
      >
        {SESSION_COMPLETE_COPY.todayWorkoutTitle}
      </AppText>

      <View testID="today-workout-upper" style={styles.upperSection}>
        <TopLiftMedallion topLift={topLift} />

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
      </View>

      <View
        testID="today-workout-divider"
        style={[styles.divider, { backgroundColor: dividerColor }]}
      />

      <View testID="hero-volume-column" style={styles.volumeColumn}>
        <AppText
          testID="hero-volume-delta"
          variant="h1"
          color="primary"
          tabular
          style={styles.volumeValue}
        >
          {formatVolumeDeltaKg(addedKg)}
        </AppText>
        <AppText
          testID="today-volume-label"
          variant="body-sm"
          color="secondary"
          style={styles.volumeLabel}
        >
          {SESSION_COMPLETE_COPY.volumeToday}
        </AppText>
        {hasWarmupReps ? (
          <AppText
            testID="hero-volume-warmup-note"
            variant="caption"
            color="muted"
            style={styles.volumeNote}
          >
            {SESSION_COMPLETE_COPY.volumeIncludesWarmups}
          </AppText>
        ) : null}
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
  title: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  upperSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  liftList: {
    flex: 1,
    justifyContent: 'center',
    gap: 6,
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
  divider: {
    height: 1,
    alignSelf: 'stretch',
  },
  volumeColumn: {
    alignItems: 'center',
    gap: 2,
  },
  volumeValue: {
    textAlign: 'center',
  },
  volumeLabel: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  volumeNote: {
    textAlign: 'center',
  },
});
