import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BatterySelector } from '../src/components/BatterySelector';
import { EmptyBarSleeve } from '../src/components/EmptyBarSleeve';
import {
  AppText,
  PrimaryButton,
  QuietButton,
  ScreenContainer,
  SecondaryButton,
  StatusPill,
  SurfaceCard,
} from '../src/components/ui';
import {
  BATTERY_META,
  getCurrentPlannedSet,
} from '../src/program/programEngine';
import {
  selectSessionPlan,
  useSessionStore,
} from '../src/store/sessionStore';

function ActiveSetScreen() {
  const {
    programId,
    workoutId,
    battery,
    targetWeightKg,
    completedSets,
    completeCurrentSet,
    setBattery,
    bankSession,
    resetToLaunch,
  } = useSessionStore();

  const plan = useMemo(
    () => selectSessionPlan({ programId, workoutId, battery }),
    [programId, workoutId, battery]
  );
  const currentSet = useMemo(
    () => getCurrentPlannedSet(plan, completedSets),
    [plan, completedSets]
  );

  const batterySection = (
    <View style={styles.batterySection}>
      <AppText variant="body-sm" color="secondary">
        Battery level
      </AppText>
      <BatterySelector
        value={battery}
        onChange={setBattery}
        compact
        showDetail={false}
      />
      <AppText variant="caption" color="muted">
        Scale down anytime — completed sets stay done.
      </AppText>
    </View>
  );

  if (!currentSet) {
    return (
      <ScreenContainer testID="active-plan-complete-screen">
        <StatusPill label={`${plan.programName} • Workout ${workoutId}`} />

        <SurfaceCard selected>
          <View style={styles.cardStack}>
            <StatusPill label="Plan complete" accent />
            <AppText variant="h2">
              You&apos;ve done enough for today&apos;s plan.
            </AppText>
            <AppText variant="body-md" color="secondary">
              Your completed sets are still logged. Bank it whenever you&apos;re
              ready.
            </AppText>
          </View>
        </SurfaceCard>

        {batterySection}

        <View style={styles.actions}>
          <PrimaryButton
            testID="bank-workout-button"
            label="Bank workout"
            onPress={bankSession}
          />
        </View>
      </ScreenContainer>
    );
  }

  const roleLabel =
    currentSet.role === 'warmup'
      ? `Warm-up • Set ${currentSet.ordinal} of ${currentSet.totalInRole}`
      : `Work set ${currentSet.ordinal} of ${currentSet.totalInRole}`;

  return (
    <ScreenContainer testID="active-set-screen">
      <StatusPill label={`${plan.programName} • Workout ${workoutId}`} />

      <SurfaceCard>
        <View style={styles.cardStack}>
          <StatusPill label={`${currentSet.liftName} • ${roleLabel}`} accent />
          <AppText variant="h2">{currentSet.liftName}</AppText>
          <AppText variant="display-1" tabular>
            {`${currentSet.reps} reps × ${targetWeightKg} kg`}
          </AppText>
          <AppText variant="body-md" color="secondary">
            {currentSet.role === 'warmup'
              ? `Empty bar warm-up • Target: ${currentSet.reps} clean reps`
              : `Work set • Target: ${currentSet.reps} clean reps`}
          </AppText>
          <EmptyBarSleeve weightKg={targetWeightKg} />
        </View>
      </SurfaceCard>

      {batterySection}

      <View style={styles.actions}>
        <PrimaryButton
          testID="done-reps-button"
          label={`Done — ${currentSet.reps} reps`}
          onPress={completeCurrentSet}
        />
        {completedSets.length > 0 ? (
          <SecondaryButton
            testID="bank-today-button"
            label="Bank today & head home"
            onPress={bankSession}
          />
        ) : (
          <QuietButton
            testID="back-to-launch-button"
            label="Back to launch"
            onPress={resetToLaunch}
          />
        )}
      </View>
    </ScreenContainer>
  );
}

function BankedScreen() {
  const {
    programId,
    workoutId,
    battery,
    sessionsBanked,
    completedSets,
    resetToLaunch,
  } = useSessionStore();
  const plan = useMemo(
    () => selectSessionPlan({ programId, workoutId, battery }),
    [programId, workoutId, battery]
  );
  const setWord = completedSets.length === 1 ? 'set' : 'sets';

  return (
    <ScreenContainer testID="banked-screen">
      <StatusPill label="Banked" accent />

      <SurfaceCard selected>
        <View style={styles.cardStack}>
          <AppText variant="h1">Workout saved! You banked it.</AppText>
          <AppText variant="body-md" color="secondary">
            {`You completed ${completedSets.length} ${setWord} on ${plan.programName} • Workout ${workoutId}.`}
          </AppText>
          <AppText variant="body-md" color="secondary">
            {`${BATTERY_META[battery].label}. Total sessions banked: `}
            <AppText variant="body-md" tabular>
              {sessionsBanked}
            </AppText>
          </AppText>
        </View>
      </SurfaceCard>

      <View style={styles.actions}>
        <PrimaryButton
          testID="return-home-button"
          label="Back to home"
          onPress={resetToLaunch}
        />
      </View>
    </ScreenContainer>
  );
}

export default function EmptyBarSmokeScreen() {
  const {
    phase,
    programId,
    workoutId,
    battery,
    targetWeightKg,
    setBattery,
    startEmptyBar,
  } = useSessionStore();

  if (phase === 'active') {
    return <ActiveSetScreen />;
  }

  if (phase === 'banked') {
    return <BankedScreen />;
  }

  const plan = selectSessionPlan({ programId, workoutId, battery });
  const emptyBarExercise = plan.exercises[0];
  const emptyBarReps = emptyBarExercise.warmUpReps;

  return (
    <ScreenContainer testID="launch-screen">
      <View style={styles.header}>
        <StatusPill label={`${plan.programName} • Workout ${workoutId}`} />
        <AppText variant="h1">Tiny Lifts</AppText>
        <AppText variant="body-md" color="secondary">
          Welcome back. Zero pressure today.
        </AppText>
      </View>

      <BatterySelector value={battery} onChange={setBattery} />

      <SurfaceCard>
        <View style={styles.cardStack}>
          <AppText variant="h2">{`${emptyBarExercise.name} — Empty bar`}</AppText>
          <AppText variant="display-1" tabular>
            {`${emptyBarReps} reps × ${targetWeightKg} kg`}
          </AppText>
          <EmptyBarSleeve weightKg={targetWeightKg} />
          <AppText variant="body-md" color="secondary">
            Warm up and hit just this first set. If you choose to stop right
            after, you bank the workout. No guilt.
          </AppText>
        </View>
      </SurfaceCard>

      <View style={styles.actions}>
        <PrimaryButton
          testID="start-empty-bar-button"
          label="Start empty bar"
          onPress={startEmptyBar}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 6,
  },
  cardStack: {
    gap: 10,
  },
  batterySection: {
    gap: 8,
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
