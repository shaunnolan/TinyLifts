import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FeedbackMuteToggle } from './FeedbackMuteToggle';
import { DopamineSnackCard } from './sessionComplete/DopamineSnackCard';
import { EffortLogger } from './sessionComplete/EffortLogger';
import { ForwardMomentumBridgeCard } from './sessionComplete/ForwardMomentumBridgeCard';
import { GovernorCard } from './sessionComplete/GovernorCard';
import { LifetimeLedgerCard } from './sessionComplete/LifetimeLedgerCard';
import { VaultLockCard } from './sessionComplete/VaultLockCard';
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
  formatVaultDetails,
  formatVaultSessionLabel,
  sessionPrimaryLiftName,
  totalCompletedReps,
} from '../ledger/ledgerMath';
import { BATTERY_META } from '../program/programEngine';
import { useSessionStore } from '../store/sessionStore';

export interface SessionCompleteScreenProps {
  /** Optional RNG override for deterministic snack tests. */
  random?: () => number;
}

export function SessionCompleteScreen({
  random,
}: SessionCompleteScreenProps = {}) {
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

  const [snack] = useState(() => pickDopamineSnack(random));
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

  const liftName = useMemo(
    () =>
      sessionPrimaryLiftName(
        programId,
        workoutId,
        battery,
        completedSets
      ),
    [programId, workoutId, battery, completedSets]
  );

  const addedKg = useMemo(
    () =>
      completedSets.length > 0
        ? computeBankedKg(completedSets, targetWeightKg)
        : lastSession?.addedKg ?? 0,
    [completedSets, targetWeightKg, lastSession]
  );

  const nextUpLabel = useMemo(
    () => buildNextUp(programId, workoutId).label,
    [programId, workoutId]
  );

  const previousSession =
    sessionHistory.length > 1
      ? sessionHistory[sessionHistory.length - 2]
      : null;

  const sessionLabel = formatVaultSessionLabel(liftName, battery);
  const details = formatVaultDetails(completedSets, targetWeightKg);
  const repsCount = totalCompletedReps(completedSets);

  return (
    <ScreenContainer
      testID="banked-screen"
      footer={
        <View style={styles.actions}>
          <PrimaryButton
            testID="return-home-button"
            label="BANK WORKOUT & CLOSE"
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
        <AppText variant="h1">Workout saved! You banked it.</AppText>
        <AppText variant="body-sm" color="secondary">
          Every single rep counted today.
        </AppText>
      </View>

      <VaultLockCard
        sessionLabel={sessionLabel}
        details={details}
        setsCount={completedSets.length}
        repsCount={repsCount}
      />

      <DopamineSnackCard snack={snack} />

      <LifetimeLedgerCard
        addedKg={addedKg}
        lifetimeBankKg={lifetimeBankKg}
        sessionsBanked={sessionsBanked}
      />

      <ForwardMomentumBridgeCard
        nextUpLabel={nextUpLabel}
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
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
