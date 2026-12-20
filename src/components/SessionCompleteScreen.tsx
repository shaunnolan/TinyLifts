import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FeedbackMuteToggle } from './FeedbackMuteToggle';
import { BankedHeroCard } from './sessionComplete/BankedHeroCard';
import { EffortLogger } from './sessionComplete/EffortLogger';
import { ForwardMomentumBridgeCard } from './sessionComplete/ForwardMomentumBridgeCard';
import { GovernorCard } from './sessionComplete/GovernorCard';
import {
  PrimaryButton,
  AppText,
  ScreenContainer,
  StatusPill,
} from './ui';
import { triggerVaultLockPayoff } from '../feedback/vaultLockFeedback';
import { pickDopamineSnack } from '../ledger/dopamineSnacks';
import {
  buildNextUp,
  computeBankedKg,
} from '../ledger/ledgerMath';
import { BATTERY_META } from '../program/programEngine';
import { useSessionStore } from '../store/sessionStore';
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
    programId,
    workoutId,
    battery,
    targetWeightKg,
    sessionsBanked,
    lifetimeBankKg,
    completedSets,
    sessionEffort,
    sessionNote,
    safeBonusEnabled,
    lastSession,
    sessionHistory,
    setEffort,
    setSessionNote,
    toggleSafeBonus,
    resetToLaunch,
  } = useSessionStore();

  const [affirmation] = useState(() => pickDopamineSnack(random));
  const payoffPlayed = useRef(false);

  useEffect(() => {
    if (payoffPlayed.current) {
      return;
    }
    payoffPlayed.current = true;
    void triggerVaultLockPayoff({
      muted: useSessionStore.getState().feedbackMuted,
    });
  }, []);

  const effectiveCompletedSets = useMemo(
    () =>
      completedSets.length > 0
        ? completedSets
        : lastSession?.completedSets ?? [],
    [completedSets, lastSession]
  );

  const addedKg = useMemo(
    () =>
      effectiveCompletedSets.length > 0
        ? computeBankedKg(effectiveCompletedSets, targetWeightKg)
        : lastSession?.addedKg ?? 0,
    [effectiveCompletedSets, targetWeightKg, lastSession]
  );

  const nextUp = useMemo(
    () =>
      buildNextUp(
        programId,
        workoutId,
        effectiveCompletedSets,
        battery
      ),
    [programId, workoutId, effectiveCompletedSets, battery]
  );

  const previousSession =
    sessionHistory.length > 1
      ? sessionHistory[sessionHistory.length - 2]
      : null;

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
          <PrimaryButton
            testID="return-home-button"
            label="Bank workout & close"
            onPress={resetToLaunch}
          />
        </View>
      }
    >
      <View style={styles.topRow}>
        <StatusPill
          label={`${BATTERY_META[battery].label} session • Workout ${workoutId}`}
        />
        <FeedbackMuteToggle />
      </View>

      <View style={styles.titleStack}>
        <AppText
          testID="session-complete-title"
          variant="h1"
          numberOfLines={1}
        >
          Workout banked.
        </AppText>
        <AppText variant="body-sm" color="secondary">
          Every single rep counted today.
        </AppText>
      </View>

      <BankedHeroCard
        completedSets={effectiveCompletedSets}
        targetWeightKg={targetWeightKg}
        addedKg={addedKg}
        lifetimeBankKg={lifetimeBankKg}
        sessionsBanked={sessionsBanked}
        affirmation={affirmation}
      />

      <ForwardMomentumBridgeCard
        nextUpLabel={nextUp.label}
        previousEffort={previousSession?.effort ?? null}
        previousNote={previousSession?.note ?? ''}
      />

      <EffortLogger
        effort={sessionEffort}
        note={sessionNote}
        onSelectEffort={setEffort}
        onChangeNote={setSessionNote}
      />

      {battery === 'full' ? (
        <GovernorCard
          enabled={safeBonusEnabled}
          onToggle={toggleSafeBonus}
        />
      ) : null}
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
  titleStack: {
    gap: 4,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: spacing.sectionGap,
  },
});
