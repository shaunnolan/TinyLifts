import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { formatVolumeDeltaKg } from '../../copy/format';
import { HERO_SUMMARY_COPY } from '../../copy/ledgerCopy';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { buildTodayWorkoutRows } from '../../ledger/ledgerMath';
import type {
  BankedSessionLog,
  TopLiftSummary,
} from '../../ledger/ledgerMath';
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
  previousSessions?: readonly BankedSessionLog[];
  testID?: string;
}

const SETTLE_DURATION_MS = 320;
const SETTLE_EASING = Easing.bezier(0.16, 1, 0.3, 1);

const PR_PILL_COLORS = {
  light: {
    background: '#ECFDF5',
    border: '#A7F3D0',
    text: '#047857',
  },
  dark: {
    background: '#0D2820',
    border: '#065F46',
    text: '#34D399',
  },
} as const;

const TOP_LIFT_TINT_COLORS = {
  light: '#047857',
  dark: '#34D399',
} as const;

/**
 * "Today's workout" card: top-lift medallion + status pill beside work-set
 * lift rows, a divider, and a centered warm-up-inclusive volume payoff.
 */
export function TodayWorkoutCard({
  completedSets,
  targetWeightKg,
  addedKg,
  topLift,
  previousSessions = [],
  testID = 'today-workout-card',
}: TodayWorkoutCardProps) {
  const { mode, colors } = useTheme();
  const { width } = useWindowDimensions();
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

  const isNarrow = width <= 360;
  const liftRows = buildTodayWorkoutRows(
    completedSets,
    targetWeightKg,
    previousSessions
  );
  const hasWarmupReps = completedSets.some(
    (set) => set.role === 'warmup' && set.reps > 0
  );
  const hasPersonalRecords = topLift?.kind === 'personal-record';
  const tintTopLiftWeights = topLift?.kind === 'top-lift';
  const dividerColor = mode === 'light' ? '#E2E8F0' : colors.border;
  const prPillColors = PR_PILL_COLORS[mode];
  const topLiftTintColor = TOP_LIFT_TINT_COLORS[mode];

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
        color="primary"
        style={styles.title}
      >
        {SESSION_COMPLETE_COPY.todayWorkoutTitle}
      </AppText>

      <View
        testID="today-workout-upper"
        style={[
          styles.upperSection,
          isNarrow ? styles.upperSectionNarrow : null,
        ]}
      >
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
            liftRows.map((row) => {
              const shouldTintWeight =
                tintTopLiftWeights &&
                topLift !== null &&
                row.workWeightKg !== null &&
                Math.abs(row.workWeightKg - topLift.weightKg) < 1e-9 &&
                row.weightLabel !== null;
              return (
                <View
                  key={row.liftId}
                  testID={`hero-lift-row-${row.liftId}`}
                  style={[
                    styles.liftRow,
                    isNarrow ? styles.liftRowNarrow : null,
                  ]}
                >
                  <View
                    testID={`hero-lift-identity-${row.liftId}`}
                    style={styles.liftIdentity}
                  >
                    <AppText
                      testID={`hero-lift-name-${row.liftId}`}
                      variant="body-md"
                      color="primary"
                      numberOfLines={1}
                      style={[
                        styles.liftName,
                        isNarrow ? styles.liftTextNarrow : null,
                      ]}
                    >
                      {row.liftName}
                    </AppText>
                    {hasPersonalRecords && row.isPersonalRecord ? (
                      <View
                        testID={`hero-lift-pr-pill-${row.liftId}`}
                        style={[
                          styles.rowPrPill,
                          {
                            backgroundColor: prPillColors.background,
                            borderColor: prPillColors.border,
                          },
                        ]}
                      >
                        <AppText
                          testID={`hero-lift-pr-text-${row.liftId}`}
                          style={[
                            styles.rowPrText,
                            { color: prPillColors.text },
                          ]}
                        >
                          {SESSION_COMPLETE_COPY.rowPrLabel}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                  <AppText
                    testID={`hero-lift-summary-${row.liftId}`}
                    variant="body-md"
                    color="primary"
                    tabular
                    numberOfLines={1}
                    style={[
                      styles.liftSummary,
                      isNarrow ? styles.liftTextNarrow : null,
                    ]}
                  >
                    {shouldTintWeight ? (
                      <>
                        {row.summaryPrefix}
                        <AppText
                          testID={`hero-lift-weight-${row.liftId}`}
                          style={[
                            styles.tintedWeight,
                            { color: topLiftTintColor },
                          ]}
                        >
                          {row.weightLabel ?? ''}
                        </AppText>
                      </>
                    ) : (
                      row.summary
                    )}
                  </AppText>
                </View>
              );
            })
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
          {hasWarmupReps
            ? SESSION_COMPLETE_COPY.volumeTodayWithWarmups
            : SESSION_COMPLETE_COPY.volumeToday}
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
    gap: 8,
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
  upperSectionNarrow: {
    gap: 12,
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
  liftRowNarrow: {
    gap: 6,
  },
  liftIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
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
  liftTextNarrow: {
    fontSize: 13,
    lineHeight: 18,
  },
  rowPrPill: {
    height: 15,
    paddingHorizontal: 4.5,
    borderRadius: 9999,
    borderWidth: 1,
    marginLeft: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowPrText: {
    fontFamily: fontFamilies.bold,
    fontSize: 9,
    lineHeight: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  tintedWeight: {
    fontFamily: fontFamilies.semibold,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    alignSelf: 'stretch',
  },
  volumeColumn: {
    alignItems: 'center',
    gap: 1,
  },
  volumeValue: {
    textAlign: 'center',
  },
  volumeLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
