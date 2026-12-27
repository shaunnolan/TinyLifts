import React, { useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import {
  formatBreatherStatusLabel,
  formatBreatherTargetLine,
  formatBreatherTimerAccessibilityLabel,
  formatRestStatusLabel,
} from '../copy/format';
import {
  BREATHER_COPY,
  BREATHER_CTA_LABEL,
  EXERCISE_TRANSITION_COPY,
  formatExerciseTransitionCtaLabel,
  formatExerciseTransitionTargetLine,
  formatExerciseTransitionTimerAccessibilityLabel,
} from '../copy/restCopy';
import {
  BREATHER_DURATION_MS,
  formatBreatherTime,
  getBreatherProgress,
  getBreatherRemainingMs,
  isBreatherComplete,
} from '../breather/breatherTimer';
import {
  getCurrentPlannedSet,
  isExerciseTransition,
} from '../program/programEngine';
import {
  buildBreatherDeltaPreview,
  buildDeltaPreview,
} from '../rest/deltaPreview';
import { REST_DURATION_MS } from '../rest/restTimer';
import { getPlateChange } from '../solver/plateSolver';
import { formatUndoLinkForSet } from '../copy/recoveryCopy';
import {
  selectSessionPlan,
  selectSetWeightKg,
  selectUndoableSet,
  useSessionStore,
} from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { BarbellSleeve } from './BarbellSleeve';
import { EmptyBarSleeve } from './EmptyBarSleeve';
import { InlineUndoLink } from './InlineUndoLink';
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
 * Calm neutral card shared by two transitions:
 * - the always-on 60-second Pre-Work Set Breather between a lift's final
 *   warm-up set and its Work set 1 (v1 never gates this on a preference);
 * - the always-on exercise transition rest card (normal work-set rest
 *   duration) after Station Shift, before the next lift's first set.
 * Timestamp-based so backgrounding never drifts.
 */
export function PreworkBreatherScreen() {
  const { colors } = useTheme();
  const {
    phase,
    programId,
    workoutId,
    battery,
    sessionExtended,
    liftWeights,
    completedSets,
    loadedPlatesPerSideKg,
    breatherEndsAt,
    finishBreather,
    undoLastSet,
    equipmentConfig,
  } = useSessionStore();
  const undoableSet = useSessionStore(selectUndoableSet);
  const [now, setNow] = useState(() => Date.now());

  const plan = useMemo(
    () =>
      selectSessionPlan({
        programId,
        workoutId,
        battery,
        sessionExtended,
        equipmentConfig,
        liftWeights,
      }),
    [
      programId,
      workoutId,
      battery,
      sessionExtended,
      equipmentConfig,
      liftWeights,
    ]
  );
  const upcomingSet = useMemo(
    () => getCurrentPlannedSet(plan, completedSets, liftWeights),
    [plan, completedSets, liftWeights]
  );
  const lastCompleted = completedSets[completedSets.length - 1];
  const isTransitionRest = useMemo(
    () => isExerciseTransition(lastCompleted, upcomingSet),
    [lastCompleted, upcomingSet]
  );

  const breatherData = useMemo(() => {
    if (!upcomingSet) {
      return null;
    }
    const barWeightKg = equipmentConfig.barWeightKg;
    const currentWeightKg =
      lastCompleted?.targetWeightKg ?? barWeightKg;
    const nextWeightKg = selectSetWeightKg(
      { programId, liftWeights, equipmentConfig },
      upcomingSet
    );
    const deltaPreviewInput = {
      upcomingSet,
      setNumber: completedSets.length + 1,
      currentWeightKg,
      nextWeightKg,
      barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      currentPlatesPerSideKg: loadedPlatesPerSideKg,
    };
    return {
      nextWeightKg,
      deltaPreview: isTransitionRest
        ? buildDeltaPreview(deltaPreviewInput)
        : buildBreatherDeltaPreview(deltaPreviewInput),
    };
  }, [
    upcomingSet,
    isTransitionRest,
    lastCompleted,
    completedSets,
    programId,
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
  const breatherDurationMs = isTransitionRest
    ? REST_DURATION_MS
    : BREATHER_DURATION_MS;
  const progress = getBreatherProgress(remainingMs, breatherDurationMs);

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
  const deltaTargetPlan = breatherData.deltaPreview.targetPlan;
  const deltaPlateChange = getPlateChange(
    deltaTargetPlan.currentPlatesPerSideKg,
    deltaTargetPlan.targetPlatesPerSideKg
  );
  const showBareEmptySleeve =
    deltaTargetPlan.targetPlatesPerSideKg.length === 0 &&
    (deltaPlateChange.clearBar ||
      deltaTargetPlan.currentPlatesPerSideKg.length === 0);
  const deltaStrip = (
    <PlateChangeStrip
      previousPlatesPerSide={deltaTargetPlan.currentPlatesPerSideKg}
      nextPlatesPerSide={deltaTargetPlan.targetPlatesPerSideKg}
    />
  );

  return (
    <ScreenContainer
      testID={isTransitionRest ? 'transition-rest-screen' : 'breather-screen'}
      footer={
        <View style={styles.footerActions}>
          {!isTransitionRest && undoableSet ? (
            <InlineUndoLink
              testID="breather-undo-button"
              label={formatUndoLinkForSet(undoableSet.set)}
              onPress={undoLastSet}
            />
          ) : null}
          <PrimaryButton
            testID="breather-skip-button"
            label={
              isTransitionRest
                ? formatExerciseTransitionCtaLabel(upcomingSet.liftName)
                : BREATHER_CTA_LABEL
            }
            onPress={finishBreather}
          />
        </View>
      }
    >
      <View testID="breather-top-row" style={styles.topRow}>
        <StatusPill
          testID="breather-context-pill"
          label={
            isTransitionRest
              ? formatRestStatusLabel(upcomingSet.liftName)
              : formatBreatherStatusLabel(upcomingSet.liftName)
          }
        />
      </View>

      <SurfaceCard testID="breather-card">
        <View testID="breather-card-body" style={styles.cardBody}>
          <AppText
            testID="breather-countdown"
            variant="display-timer"
            tabular
            accessibilityLabel={
              isTransitionRest
                ? formatExerciseTransitionTimerAccessibilityLabel(
                    countdownLabel
                  )
                : formatBreatherTimerAccessibilityLabel(countdownLabel)
            }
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
            {isTransitionRest ? EXERCISE_TRANSITION_COPY : BREATHER_COPY}
          </AppText>
          <AppText
            testID="breather-target-line"
            variant="body-sm"
            color="secondary"
            tabular
            style={styles.copy}
          >
            {isTransitionRest
              ? formatExerciseTransitionTargetLine({
                  role: upcomingSet.role,
                  ordinal: upcomingSet.ordinal,
                  reps: upcomingSet.reps,
                  weightKg: breatherData.nextWeightKg,
                })
              : formatBreatherTargetLine(
                  upcomingSet.reps,
                  breatherData.nextWeightKg
                )}
          </AppText>
          <View testID="breather-delta-preview" style={styles.deltaBlock}>
            {showBareEmptySleeve ? (
              <EmptyBarSleeve weightKg={equipmentConfig.barWeightKg}>
                {deltaStrip}
              </EmptyBarSleeve>
            ) : (
              <BarbellSleeve
                testID="breather-barbell-sleeve"
                plan={deltaTargetPlan}
                unchangedCount={deltaPlateChange.unchangedCount}
              >
                {deltaStrip}
              </BarbellSleeve>
            )}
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
    justifyContent: 'flex-start',
    gap: 8,
  },
  footerActions: {
    gap: 12,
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
