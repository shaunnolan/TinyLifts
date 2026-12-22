import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, View } from 'react-native';
import {
  formatBreatherStatusLabel,
  formatBreatherTimerAccessibilityLabel,
} from '../copy/format';
import {
  BREATHER_COPY,
  BREATHER_SKIP_LABEL,
  DELTA_PREVIEW_CAPTION,
} from '../copy/restCopy';
import {
  formatBreatherTime,
  getBreatherRemainingMs,
  isBreatherComplete,
} from '../breather/breatherTimer';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { getCurrentPlannedSet } from '../program/programEngine';
import { buildBreatherDeltaPreview } from '../rest/deltaPreview';
import {
  selectSessionPlan,
  selectSetWeightKg,
  useSessionStore,
} from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, radii, spacing } from '../theme/tokens';
import { CueModeToggle } from './CueModeToggle';
import {
  AppText,
  ScreenContainer,
  SecondaryButton,
  StatusPill,
} from './ui';

const TICK_INTERVAL_MS = 250;
const PULSE_HALF_CYCLE_MS = 1200;

/**
 * Soft amber/gold Pre-Work Set Breather shown once between the final warm-up
 * set and Work Set 1. Timestamp-based so backgrounding never drifts.
 */
export function PreworkBreatherScreen() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const {
    phase,
    programId,
    workoutId,
    battery,
    targetWeightKg,
    liftWeights,
    completedSets,
    loadedPlatesPerSideKg,
    breatherEndsAt,
    finishBreather,
    skipBreather,
  } = useSessionStore();
  const [now, setNow] = useState(() => Date.now());
  const pulse = useRef(new Animated.Value(0)).current;

  const plan = useMemo(
    () => selectSessionPlan({ programId, workoutId, battery }),
    [programId, workoutId, battery]
  );
  const upcomingSet = useMemo(
    () => getCurrentPlannedSet(plan, completedSets, liftWeights),
    [plan, completedSets, liftWeights]
  );

  const deltaPreview = useMemo(() => {
    if (!upcomingSet) {
      return null;
    }
    const lastCompleted = completedSets[completedSets.length - 1];
    const currentWeightKg =
      lastCompleted?.targetWeightKg ?? targetWeightKg;
    const nextWeightKg = selectSetWeightKg({ liftWeights }, upcomingSet);
    return buildBreatherDeltaPreview({
      upcomingSet,
      setNumber: completedSets.length + 1,
      currentWeightKg,
      nextWeightKg,
      currentPlatesPerSideKg: loadedPlatesPerSideKg,
    });
  }, [
    upcomingSet,
    completedSets,
    targetWeightKg,
    liftWeights,
    loadedPlatesPerSideKg,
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

  useEffect(() => {
    if (reduceMotion !== false) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: PULSE_HALF_CYCLE_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: PULSE_HALF_CYCLE_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulse, reduceMotion]);

  const remainingMs = breatherEndsAt
    ? getBreatherRemainingMs(breatherEndsAt, now)
    : 0;

  useEffect(() => {
    if (phase !== 'breather' || !breatherEndsAt) {
      return;
    }
    if (isBreatherComplete(remainingMs)) {
      // Quietly step into Work Set 1, matching the silent 0:00 rest rule.
      finishBreather();
    }
  }, [phase, breatherEndsAt, remainingMs, finishBreather]);

  if (phase !== 'breather' || !breatherEndsAt || !upcomingSet || !deltaPreview) {
    return null;
  }

  const countdownLabel = formatBreatherTime(remainingMs);
  const pulseStyle =
    reduceMotion === false
      ? {
          opacity: pulse.interpolate({
            inputRange: [0, 1],
            outputRange: [0.94, 1],
          }),
        }
      : { opacity: 1 };

  return (
    <ScreenContainer testID="breather-screen">
      <View style={styles.topRow}>
        <StatusPill
          testID="breather-context-pill"
          label={formatBreatherStatusLabel(upcomingSet.liftName)}
        />
        <CueModeToggle />
      </View>

      <Animated.View
        testID="breather-card"
        style={[
          styles.card,
          {
            backgroundColor: colors.warningTint,
            borderColor: colors.warningBorder,
          },
          pulseStyle,
        ]}
      >
        <View testID="breather-card-body" style={styles.cardBody}>
          <AppText
            testID="breather-countdown"
            variant="display-timer"
            tabular
            accessibilityLabel={formatBreatherTimerAccessibilityLabel(
              countdownLabel
            )}
            style={[styles.countdown, { color: colors.warningInk }]}
          >
            {countdownLabel}
          </AppText>
          <AppText
            testID="breather-copy"
            variant="body-md"
            color="secondary"
            style={styles.copy}
          >
            {BREATHER_COPY}
          </AppText>
          <View testID="breather-delta-preview" style={styles.deltaBlock}>
            <AppText variant="caption" color="secondary">
              {DELTA_PREVIEW_CAPTION}
            </AppText>
            <AppText
              testID="breather-delta-instruction"
              variant="body-md"
              color="primary"
              accessibilityLabel={deltaPreview.accessibilityLabel}
              style={styles.copy}
            >
              {deltaPreview.instruction}
            </AppText>
            {deltaPreview.roundedNote ? (
              <AppText variant="caption" color="muted">
                {deltaPreview.roundedNote}
              </AppText>
            ) : null}
          </View>
          <View style={styles.actions}>
            <SecondaryButton
              testID="breather-skip-button"
              label={BREATHER_SKIP_LABEL}
              onPress={skipBreather}
            />
          </View>
        </View>
      </Animated.View>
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
  card: {
    borderWidth: 1.5,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
  },
  cardBody: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  countdown: {
    fontFamily: fontFamilies.bold,
  },
  copy: {
    textAlign: 'center',
  },
  deltaBlock: {
    alignItems: 'center',
    gap: 4,
  },
  actions: {
    width: '100%',
    marginTop: 2,
  },
});
