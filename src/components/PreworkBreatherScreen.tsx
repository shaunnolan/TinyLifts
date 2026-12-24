import React, { useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import {
  formatBreatherStatusLabel,
  formatBreatherTargetLine,
  formatBreatherTimerAccessibilityLabel,
} from '../copy/format';
import { BREATHER_COPY, BREATHER_CTA_LABEL } from '../copy/restCopy';
import {
  BREATHER_DURATION_MS,
  formatBreatherTime,
  getBreatherProgress,
  getBreatherRemainingMs,
  isBreatherComplete,
} from '../breather/breatherTimer';
import { getCurrentPlannedSet } from '../program/programEngine';
import { buildBreatherDeltaPreview } from '../rest/deltaPreview';
import { getPlateChange } from '../solver/plateSolver';
import {
  selectSessionPlan,
  selectSetWeightKg,
  useSessionStore,
} from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { BarbellSleeve } from './BarbellSleeve';
import { CueModeToggle } from './CueModeToggle';
import { PlateChangeStrip } from './PlateChangeStrip';
import {
  AppText,
  PrimaryButton,
  ScreenContainer,
  StatusPill,
  SurfaceCard,
} from './ui';

const TICK_INTERVAL_MS = 250;

/**
 * Calm Pre-Work Set Breather shown once between the final warm-up set and
 * Work Set 1. Timestamp-based so backgrounding never drifts.
 */
export function PreworkBreatherScreen() {
  const { colors } = useTheme();
  const {
    phase,
    programId,
    workoutId,
    battery,
    liftWeights,
    completedSets,
    loadedPlatesPerSideKg,
    breatherEndsAt,
    finishBreather,
    equipmentConfig,
  } = useSessionStore();
  const [now, setNow] = useState(() => Date.now());

  const plan = useMemo(
    () => selectSessionPlan({ programId, workoutId, battery, equipmentConfig }),
    [programId, workoutId, battery, equipmentConfig]
  );
  const upcomingSet = useMemo(
    () => getCurrentPlannedSet(plan, completedSets, liftWeights),
    [plan, completedSets, liftWeights]
  );

  const breatherData = useMemo(() => {
    if (!upcomingSet) {
      return null;
    }
    const lastCompleted = completedSets[completedSets.length - 1];
    const barWeightKg = equipmentConfig.barWeightKg;
    const currentWeightKg =
      lastCompleted?.targetWeightKg ?? barWeightKg;
    const nextWeightKg = selectSetWeightKg(
      { liftWeights, equipmentConfig },
      upcomingSet
    );
    return {
      nextWeightKg,
      deltaPreview: buildBreatherDeltaPreview({
        upcomingSet,
        setNumber: completedSets.length + 1,
        currentWeightKg,
        nextWeightKg,
        barWeightKg,
        availablePlatesKg: equipmentConfig.availablePlatesKg,
        platePairLimits: equipmentConfig.platePairLimits,
        currentPlatesPerSideKg: loadedPlatesPerSideKg,
      }),
    };
  }, [
    upcomingSet,
    completedSets,
    liftWeights,
    loadedPlatesPerSideKg,
    equipmentConfig,
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, TICK_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        // Recompute from the saved wall-clock end timestamp after unlock.
        setNow(Date.now());
      }
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!breatherEndsAt) {
      return;
    }
    setNow(Date.now());
  }, [breatherEndsAt]);

  const remainingMs = breatherEndsAt
    ? getBreatherRemainingMs(breatherEndsAt, now)
    : 0;
  const progress = getBreatherProgress(remainingMs, BREATHER_DURATION_MS);

  useEffect(() => {
    if (phase !== 'breather' || !breatherEndsAt) {
      return;
    }
    if (isBreatherComplete(remainingMs)) {
      // Quietly step into Work Set 1, matching the silent 0:00 rest rule.
      finishBreather();
    }
  }, [phase, breatherEndsAt, remainingMs, finishBreather]);

  if (
    phase !== 'breather' ||
    !breatherEndsAt ||
    !upcomingSet ||
    !breatherData
  ) {
    return null;
  }

  const countdownLabel = formatBreatherTime(remainingMs);
  const breatherTargetPlan = breatherData.deltaPreview.targetPlan;
  const breatherPlateChange = getPlateChange(
    breatherTargetPlan.currentPlatesPerSideKg,
    breatherTargetPlan.targetPlatesPerSideKg
  );

  return (
    <ScreenContainer
      testID="breather-screen"
      footer={
        <PrimaryButton
          testID="breather-skip-button"
          label={BREATHER_CTA_LABEL}
          onPress={finishBreather}
        />
      }
    >
      <View style={styles.topRow}>
        <StatusPill
          testID="breather-context-pill"
          label={formatBreatherStatusLabel(upcomingSet.liftName)}
        />
        <CueModeToggle />
      </View>

      <SurfaceCard testID="breather-card">
        <View testID="breather-card-body" style={styles.cardBody}>
          <AppText
            testID="breather-countdown"
            variant="display-timer"
            tabular
            accessibilityLabel={formatBreatherTimerAccessibilityLabel(
              countdownLabel
            )}
            style={styles.countdown}
          >
            {countdownLabel}
          </AppText>
          <View
            testID="breather-progress-track"
            style={[
              styles.progressTrack,
              { backgroundColor: colors.border },
            ]}
          >
            <View
              testID="breather-progress-bar"
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.accentPrimary,
                  width: `${Math.round(progress * 100)}%`,
                },
              ]}
            />
          </View>
          <AppText
            testID="breather-copy"
            variant="body-md"
            color="secondary"
            style={styles.copy}
          >
            {BREATHER_COPY}
          </AppText>
          <AppText
            testID="breather-target-line"
            variant="body-sm"
            color="secondary"
            tabular
            style={styles.copy}
          >
            {formatBreatherTargetLine(
              upcomingSet.reps,
              breatherData.nextWeightKg
            )}
          </AppText>
          <View testID="breather-delta-preview" style={styles.deltaBlock}>
            <BarbellSleeve
              testID="breather-barbell-sleeve"
              plan={breatherTargetPlan}
              showSubline={false}
              unchangedCount={breatherPlateChange.unchangedCount}
            >
              <PlateChangeStrip
                previousPlatesPerSide={
                  breatherTargetPlan.currentPlatesPerSideKg
                }
                nextPlatesPerSide={
                  breatherTargetPlan.targetPlatesPerSideKg
                }
              />
            </BarbellSleeve>
          </View>
        </View>
      </SurfaceCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardBody: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  countdown: {
    fontFamily: fontFamilies.bold,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  copy: {
    textAlign: 'center',
  },
  deltaBlock: {
    width: '100%',
    alignItems: 'center',
  },
});
