import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import {
  formatCueDeliveryLine,
  formatRestSnackLine,
  formatRestStatusLabel,
} from '../copy/format';
import {
  CUE_MODE_META,
  DELTA_PREVIEW_CAPTION,
  REST_REASSURANCE_COPY,
  SINGLE_CUE_ACCESSIBILITY_LABEL,
  SINGLE_CUE_BODY,
  SINGLE_CUE_HEADLINE,
  SINGLE_CUE_SUBTEXT,
} from '../copy/restCopy';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import { buildDeltaPreview } from '../rest/deltaPreview';
import {
  canExtendRest,
  formatRestTime,
  getRestElapsedMs,
  getRestProgress,
  getRestRemainingMs,
  getRestSnack,
  getRestStage,
  isRestSnackVisible,
  isSingleCueDue,
} from '../rest/restTimer';
import { triggerSingleCue } from '../rest/restCueFeedback';
import {
  getRestCueTargetAt,
  shouldScheduleRestCue,
} from '../rest/restCueSchedule';
import {
  cancelRestCueNotification,
  scheduleRestCueNotification,
} from '../notifications/restCueNotification';
import { formatUndoLinkForSet } from '../copy/recoveryCopy';
import { getCurrentPlannedSet } from '../program/programEngine';
import {
  formatRestMissedRepDetail,
  REST_MISSED_REP_HEADLINE,
} from '../program/progression';
import {
  selectSessionPlan,
  selectSetWeightKg,
  selectUndoableSet,
  useSessionStore,
} from '../store/sessionStore';
import { usePreferencesStore } from '../store/preferencesStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, radii, spacing } from '../theme/tokens';
import { InlineUndoLink } from './InlineUndoLink';
import { AppText, ScreenContainer, StatusPill, SurfaceCard } from './ui';
import { RestControls } from './RestControls';

const TICK_INTERVAL_MS = 250;

export function RestTimerScreen() {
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
    restEndsAt,
    restDurationMs,
    restCuePlayed,
    restCueScheduledFor,
    lastSetFeedback,
    finishRest,
    extendRest,
    skipRest,
    markRestCuePlayed,
    markRestCueScheduled,
    clearRestCueScheduled,
    undoLastSet,
    equipmentConfig,
  } = useSessionStore();
  const undoableSet = useSessionStore(selectUndoableSet);
  const cueMode = usePreferencesStore((state) => state.cueMode);
  const [now, setNow] = useState(() => Date.now());
  const wasBackgroundedRef = useRef(false);
  const scheduledCueModeRef = useRef<string | null>(null);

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
  // Only rest after a completed work set uses the T-minus 30s single cue.
  // The legacy final-warm-up rest fallback stays silent.
  const isWorkSetRest =
    completedSets[completedSets.length - 1]?.role === 'work';

  useEffect(() => {
    // Cold/resume guard: if the scheduled notification's cue time already
    // passed while the app was closed, treat it as the interval's single cue
    // and never replay a retroactive in-app chime/haptic.
    const state = useSessionStore.getState();
    if (state.phase === 'rest' && state.restEndsAt && !state.restCuePlayed) {
      const targetAt = getRestCueTargetAt(state.restEndsAt);
      const nowMs = Date.now();
      if (
        nowMs < state.restEndsAt &&
        nowMs >= targetAt &&
        state.restCueScheduledFor === targetAt
      ) {
        state.markRestCuePlayed();
      }
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, TICK_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        // Recompute from the saved wall-clock end timestamp after unlock.
        const nowMs = Date.now();
        const state = useSessionStore.getState();
        if (
          wasBackgroundedRef.current &&
          state.phase === 'rest' &&
          state.restEndsAt &&
          !state.restCuePlayed
        ) {
          const targetAt = getRestCueTargetAt(state.restEndsAt);
          const remainingMs = state.restEndsAt - nowMs;
          if (
            remainingMs > 0 &&
            nowMs >= targetAt &&
            state.restCueScheduledFor === targetAt
          ) {
            // The local notification delivered the single cue while we were
            // backgrounded; don't duplicate it with an in-app cue on return.
            state.markRestCuePlayed();
          }
        }
        wasBackgroundedRef.current = false;
        setNow(nowMs);
      } else {
        // Never cancel the pending cue on backgrounding/screen lock; only
        // remember that a notification may deliver it while hidden.
        wasBackgroundedRef.current = true;
      }
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!restEndsAt) {
      return;
    }
    setNow(Date.now());
  }, [restEndsAt]);

  useEffect(() => {
    if (phase !== 'rest' || !restEndsAt) {
      return;
    }
    if (!isWorkSetRest || cueMode === 'off' || restCuePlayed) {
      scheduledCueModeRef.current = null;
      if (restCueScheduledFor !== null) {
        void cancelRestCueNotification();
        clearRestCueScheduled();
      }
      return;
    }
    const targetAt = getRestCueTargetAt(restEndsAt);
    const modeChanged =
      restCueScheduledFor === targetAt &&
      scheduledCueModeRef.current !== cueMode;
    if (restCueScheduledFor === targetAt && !modeChanged) {
      return;
    }
    const nowMs = Date.now();
    if (
      !shouldScheduleRestCue({
        phase,
        restEndsAt,
        restCuePlayed,
        restCueScheduledFor: modeChanged ? null : restCueScheduledFor,
        now: nowMs,
        isWorkSetRest,
      })
    ) {
      return;
    }
    let cancelled = false;
    void scheduleRestCueNotification({
      targetAt,
      now: nowMs,
      cueMode,
    }).then((identifier) => {
      if (cancelled || !identifier) {
        return;
      }
      scheduledCueModeRef.current = cueMode;
      markRestCueScheduled(targetAt);
    });
    return () => {
      cancelled = true;
    };
  }, [
    phase,
    restEndsAt,
    restCuePlayed,
    restCueScheduledFor,
    isWorkSetRest,
    cueMode,
    markRestCueScheduled,
    clearRestCueScheduled,
  ]);

  const remainingMs = restEndsAt
    ? getRestRemainingMs(restEndsAt, now)
    : 0;
  const elapsedMs = getRestElapsedMs(remainingMs, restDurationMs);
  const stage = getRestStage(remainingMs);
  const progress = getRestProgress(remainingMs, restDurationMs);

  const deltaPreview = useMemo(() => {
    if (!upcomingSet) {
      return null;
    }
    const lastCompleted = completedSets[completedSets.length - 1];
    const barWeightKg = equipmentConfig.barWeightKg;
    const currentWeightKg =
      lastCompleted?.targetWeightKg ?? barWeightKg;
    const nextWeightKg = selectSetWeightKg(
      { programId, liftWeights, equipmentConfig },
      upcomingSet
    );
    return buildDeltaPreview({
      upcomingSet,
      setNumber: completedSets.length + 1,
      currentWeightKg,
      nextWeightKg,
      barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
      currentPlatesPerSideKg: loadedPlatesPerSideKg,
    });
  }, [
    upcomingSet,
    completedSets,
    programId,
    liftWeights,
    loadedPlatesPerSideKg,
    equipmentConfig,
  ]);

  useEffect(() => {
    if (phase !== 'rest' || !restEndsAt) {
      return;
    }
    if (remainingMs <= 0) {
      // The 0:00 transition is strictly silent: no haptics, audio, or flash.
      finishRest();
      return;
    }
    if (isWorkSetRest && isSingleCueDue(remainingMs) && !restCuePlayed) {
      markRestCuePlayed();
      void triggerSingleCue(cueMode);
    }
  }, [
    phase,
    restEndsAt,
    remainingMs,
    restCuePlayed,
    isWorkSetRest,
    cueMode,
    finishRest,
    markRestCuePlayed,
  ]);

  if (!upcomingSet || !deltaPreview || phase !== 'rest') {
    return null;
  }

  const snack = getRestSnack(elapsedMs);
  const showMissedRepNotice =
    lastSetFeedback?.role === 'work' && upcomingSet.role === 'work';

  return (
    <ScreenContainer testID="rest-timer-screen">
      <View testID="rest-top-row" style={styles.topRow}>
        <StatusPill
          label={formatRestStatusLabel(upcomingSet.liftName)}
        />
      </View>

      {showMissedRepNotice && lastSetFeedback ? (
        <SurfaceCard
          compact
          testID="rest-missed-rep-notice"
          style={[
            styles.missedNoticeCard,
            {
              backgroundColor: colors.surfaceTint,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.stack}>
            <AppText variant="body-md" color="primary">
              {REST_MISSED_REP_HEADLINE}
            </AppText>
            <AppText variant="body-sm" color="secondary" tabular>
              {formatRestMissedRepDetail({
                reps: lastSetFeedback.actualReps,
                targetReps: lastSetFeedback.targetReps,
              })}
            </AppText>
          </View>
        </SurfaceCard>
      ) : null}

      {isRestSnackVisible(remainingMs) ? (
        <View testID="rest-snack-card">
          <SurfaceCard compact style={styles.snackCard}>
            <AppText
              testID="rest-snack"
              variant="body-sm"
              color="primary"
              style={styles.snackText}
            >
              {formatRestSnackLine(snack)}
            </AppText>
          </SurfaceCard>
        </View>
      ) : null}

      <SurfaceCard testID="rest-timer-card">
        <View testID="rest-timer-body" style={styles.timerCard}>
          <AppText
            testID="rest-timer-display"
            variant="display-timer"
            tabular
            style={styles.timerText}
          >
            {formatRestTime(remainingMs)}
          </AppText>
          <RestControls
            canExtend={canExtendRest(remainingMs)}
            onExtend={extendRest}
            onSkip={skipRest}
          />
          <View
            testID="rest-progress-track"
            style={[
              styles.progressTrack,
              { backgroundColor: colors.border },
            ]}
          >
            <View
              testID="rest-progress-bar"
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.accentPrimary,
                  width: `${Math.round(progress * 100)}%`,
                },
              ]}
            />
          </View>
          <AppText variant="body-sm" color="secondary">
            {REST_REASSURANCE_COPY}
          </AppText>
        </View>
      </SurfaceCard>

      {undoableSet ? (
        <InlineUndoLink
          testID="rest-undo-button"
          label={formatUndoLinkForSet(undoableSet.set)}
          onPress={undoLastSet}
        />
      ) : null}

      <View testID="delta-preview">
        <SurfaceCard>
          <View style={styles.stack}>
            <AppText variant="caption" color="secondary">
              {DELTA_PREVIEW_CAPTION}
            </AppText>
            <AppText variant="body-lg" color="primary">
              {deltaPreview.title}
            </AppText>
            <AppText
              testID="delta-preview-instruction"
              variant={
                deltaPreview.change === 'keep' ? 'body-sm' : 'body-md'
              }
              color="secondary"
              accessibilityLabel={deltaPreview.accessibilityLabel}
              style={
                deltaPreview.change === 'keep'
                  ? [
                      styles.noPlateChange,
                      { color: colors.inkSecondary },
                    ]
                  : undefined
              }
            >
              {deltaPreview.change === 'keep'
                ? PLATE_CHANGE_COPY.noChange
                : deltaPreview.instruction}
            </AppText>
            {deltaPreview.roundedNote ? (
              <AppText variant="caption" color="muted">
                {deltaPreview.roundedNote}
              </AppText>
            ) : null}
          </View>
        </SurfaceCard>
      </View>

      {stage === 'single-cue' ? (
        <View testID="single-cue-alert">
          <SurfaceCard selected style={styles.cueCard}>
            <View
              accessible
              accessibilityLabel={SINGLE_CUE_ACCESSIBILITY_LABEL}
              style={styles.stack}
            >
              <AppText variant="h2" color="primary">
                {SINGLE_CUE_HEADLINE}
              </AppText>
              <AppText variant="body-lg" color="primary">
                {SINGLE_CUE_BODY}
              </AppText>
              <AppText variant="body-sm" color="secondary">
                {SINGLE_CUE_SUBTEXT}
              </AppText>
              <AppText variant="caption" color="accent">
                {formatCueDeliveryLine(CUE_MODE_META[cueMode].label, cueMode)}
              </AppText>
            </View>
          </SurfaceCard>
        </View>
      ) : null}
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
  timerCard: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  timerText: {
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
  stack: {
    gap: 6,
  },
  snackCard: {
    borderColor: 'transparent',
  },
  snackText: {
    textAlign: 'center',
  },
  cueCard: {
    borderWidth: 1.5,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
  },
  missedNoticeCard: {
    borderRadius: radii.card,
    borderWidth: 1,
  },
  noPlateChange: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'left',
  },
});
