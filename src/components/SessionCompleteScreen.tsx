import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { AffirmationBanner } from './sessionComplete/AffirmationBanner';
import { EffortLogger } from './sessionComplete/EffortLogger';
import { ForwardMomentumBridgeCard } from './sessionComplete/ForwardMomentumBridgeCard';
import { LifetimeVaultCard } from './sessionComplete/LifetimeVaultCard';
import { SessionDoneButton } from './sessionComplete/SessionDoneButton';
import { TodayWorkoutCard } from './sessionComplete/TodayWorkoutCard';
import {
  AppText,
  ScreenContainer,
  StatusPill,
  SurfaceCard,
} from './ui';
import { triggerVaultLockPayoff } from '../feedback/vaultLockFeedback';
import {
  DOPAMINE_SNACKS,
  normalizeAffirmationIndex,
  previousAffirmationIndex,
  selectSessionAffirmationIndex,
} from '../ledger/dopamineSnacks';
import {
  buildNextUp,
  buildTopLiftSummary,
  computeBankedKg,
} from '../ledger/ledgerMath';
import type { TopLiftSummary } from '../ledger/ledgerMath';
import { BATTERY_META } from '../program/programEngine';
import {
  formatVaultMissedRepAffirmation,
  getLastMissedWorkSet,
} from '../program/progression';
import {
  formatDeloadWeightChange,
  formatSessionCompletePill,
} from '../copy/format';
import { SESSION_COMPLETE_COPY } from '../copy/sessionCompleteCopy';
import {
  DELOAD_NOTICE_COPY,
  formatDeloadNotice,
} from '../copy/progressionCopy';
import { resolveEffectiveCueMode } from '../rest/restCueConfig';
import { useSessionStore } from '../store/sessionStore';
import { usePreferencesStore } from '../store/preferencesStore';
import { useTheme } from '../theme/ThemeProvider';
import { spacing } from '../theme/tokens';

export interface SessionCompleteScreenProps {
  /** Optional RNG override for deterministic snack tests. */
  random?: () => number;
}

export function SessionCompleteScreen({
  random,
}: SessionCompleteScreenProps = {}) {
  const { colors } = useTheme();
  const {
    phase,
    programId,
    workoutId,
    battery,
    targetWeightKg,
    sessionsBanked,
    lifetimeBankKg,
    completedSets,
    sessionEffort,
    sessionNote,
    lastSession,
    sessionHistory,
    pendingDeloads,
    ensureSessionCommitted,
    setEffort,
    setSessionNote,
    completeSessionAndReturnToLaunch,
    equipmentConfig,
    liftWeights,
  } = useSessionStore();

  const [fallbackAffirmationIndex] = useState<number | null>(() => {
    if (
      phase === 'banked' &&
      normalizeAffirmationIndex(lastSession?.affirmationIndex) !== null
    ) {
      return null;
    }
    const previousIndex =
      phase === 'active'
        ? previousAffirmationIndex(sessionHistory) ??
          normalizeAffirmationIndex(lastSession?.affirmationIndex)
        : previousAffirmationIndex(
            sessionHistory,
            phase === 'banked' ? lastSession?.id ?? null : null
          );
    return selectSessionAffirmationIndex({
      previousIndex,
      random: random ?? Math.random,
    });
  });
  const [noteFocused, setNoteFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const payoffPlayed = useRef(false);

  useEffect(() => {
    ensureSessionCommitted(
      fallbackAffirmationIndex === null
        ? undefined
        : { affirmationIndex: fallbackAffirmationIndex }
    );
  }, [ensureSessionCommitted, fallbackAffirmationIndex]);

  useEffect(() => {
    if (payoffPlayed.current) {
      return;
    }
    payoffPlayed.current = true;
    const cueMode = usePreferencesStore.getState().cueMode;
    const feedbackMuted = useSessionStore.getState().feedbackMuted;
    const effectiveMode = resolveEffectiveCueMode({
      cueMode,
      feedbackMuted,
    });
    void triggerVaultLockPayoff({
      mode: effectiveMode,
      muted: effectiveMode === 'off',
    });
  }, []);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () =>
      setKeyboardVisible(true)
    );
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const handleDone = useCallback(() => {
    // Persist the latest effort/note snapshot before clearing Screen 5 state,
    // matching Done exactly for idempotent commit and rotation behavior.
    completeSessionAndReturnToLaunch();
  }, [completeSessionAndReturnToLaunch]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (noteFocused || keyboardVisible) {
          // First back dismisses the open quick-note keyboard.
          Keyboard.dismiss();
          setNoteFocused(false);
          setKeyboardVisible(false);
          return true;
        }
        handleDone();
        return true;
      }
    );
    return () => subscription.remove();
  }, [noteFocused, keyboardVisible, handleDone]);

  const effectiveCompletedSets = useMemo(
    () =>
      completedSets.length > 0
        ? completedSets
        : lastSession?.completedSets ?? [],
    [completedSets, lastSession]
  );

  const previousSessions = useMemo(
    () => sessionHistory.filter((session) => session.id !== lastSession?.id),
    [sessionHistory, lastSession]
  );

  const topLift = useMemo<TopLiftSummary | null>(
    () =>
      buildTopLiftSummary(
        effectiveCompletedSets,
        targetWeightKg,
        previousSessions
      ),
    [effectiveCompletedSets, targetWeightKg, previousSessions]
  );

  const addedKg = useMemo(
    () =>
      effectiveCompletedSets.length > 0
        ? computeBankedKg(effectiveCompletedSets, targetWeightKg)
        : lastSession?.addedKg ?? 0,
    [effectiveCompletedSets, targetWeightKg, lastSession]
  );

  const sessionWorkoutId = lastSession?.workoutId ?? workoutId;

  const nextUp = useMemo(
    () =>
      buildNextUp(
        programId,
        sessionWorkoutId,
        undefined,
        undefined,
        equipmentConfig.barWeightKg,
        {
          equipmentConfig,
          liftWeights,
        }
      ),
    [programId, sessionWorkoutId, equipmentConfig, liftWeights]
  );

  const missedWorkSet = useMemo(
    () => getLastMissedWorkSet(effectiveCompletedSets),
    [effectiveCompletedSets]
  );
  const committedAffirmationIndex =
    phase === 'banked' && lastSession !== null
      ? normalizeAffirmationIndex(lastSession.affirmationIndex)
      : null;
  const affirmationIndex =
    committedAffirmationIndex ?? fallbackAffirmationIndex ?? 0;
  const affirmation =
    DOPAMINE_SNACKS[affirmationIndex] ?? DOPAMINE_SNACKS[0];
  const affirmationText = missedWorkSet
    ? formatVaultMissedRepAffirmation(missedWorkSet)
    : affirmation;

  return (
    <ScreenContainer
      testID="banked-screen"
      footer={
        <View
          testID="session-complete-footer"
          style={[
            styles.footer,
            {
              backgroundColor: colors.canvas,
              borderTopColor: colors.border,
            },
          ]}
        >
          <SessionDoneButton
            testID="return-home-button"
            label={SESSION_COMPLETE_COPY.cta}
            onPress={handleDone}
          />
        </View>
      }
    >
      <View style={styles.topRow}>
        <StatusPill
          label={formatSessionCompletePill(
            BATTERY_META[battery].label,
            sessionWorkoutId
          )}
        />
      </View>

      <AppText
        testID="session-complete-title"
        variant="h1"
        numberOfLines={1}
      >
        {SESSION_COMPLETE_COPY.title}
      </AppText>

      <AffirmationBanner affirmation={affirmationText} />

      <TodayWorkoutCard
        completedSets={effectiveCompletedSets}
        targetWeightKg={targetWeightKg}
        addedKg={addedKg}
        topLift={topLift}
        previousSessions={previousSessions}
      />

      <LifetimeVaultCard
        lifetimeBankKg={lifetimeBankKg}
        sessionsBanked={sessionsBanked}
      />

      {pendingDeloads.map((deload) => (
        <SurfaceCard
          key={`${deload.liftId}-${deload.newWeightKg}`}
          testID={`deload-message-${deload.liftId}`}
        >
          <View style={styles.deloadStack}>
            <AppText
              testID={`deload-caption-${deload.liftId}`}
              variant="caption"
              color="secondary"
            >
              {DELOAD_NOTICE_COPY.caption}
            </AppText>
            <AppText
              testID={`deload-notice-${deload.liftId}`}
              variant="body-md"
              color="primary"
            >
              {formatDeloadNotice(deload.newWeightKg)}
            </AppText>
            <AppText
              testID={`deload-weight-change-${deload.liftId}`}
              variant="body-sm"
              color="secondary"
              tabular
            >
              {formatDeloadWeightChange(
                deload.liftName,
                deload.previousWeightKg,
                deload.newWeightKg
              )}
            </AppText>
          </View>
        </SurfaceCard>
      ))}

      <ForwardMomentumBridgeCard
        nextUpLabel={nextUp.label}
        nextUpWeightLabel={nextUp.weightLabel}
      />

      <EffortLogger
        effort={sessionEffort}
        note={sessionNote}
        onSelectEffort={setEffort}
        onChangeNote={setSessionNote}
        onNoteFocusChange={setNoteFocused}
      />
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
  footer: {
    borderTopWidth: 1,
    paddingTop: spacing.sectionGap,
  },
  deloadStack: {
    gap: 4,
  },
});
