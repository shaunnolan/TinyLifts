import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarbellSleeve } from '../src/components/BarbellSleeve';
import { BatterySelector } from '../src/components/BatterySelector';
import { CueModeToggle } from '../src/components/CueModeToggle';
import { EmptyBarSleeve } from '../src/components/EmptyBarSleeve';
import { RestTimerScreen } from '../src/components/RestTimerScreen';
import { RunwayChecklist } from '../src/components/RunwayChecklist';
import { StationShiftScreen } from '../src/components/StationShiftScreen';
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
import { solvePlateLoading } from '../src/solver/plateSolver';
import {
  selectSessionPlan,
  selectSetWeightKg,
  useSessionStore,
} from '../src/store/sessionStore';

function ActiveSetScreen() {
  const {
    programId,
    workoutId,
    battery,
    liftWeights,
    loadedPlatesPerSideKg,
    completedSets,
    completeCurrentSet,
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
  const currentWeightKg = currentSet
    ? selectSetWeightKg({ liftWeights }, currentSet)
    : 20;
  const platePlan = useMemo(
    () =>
      solvePlateLoading({
        targetWeightKg: currentWeightKg,
        currentPlatesPerSideKg: loadedPlatesPerSideKg,
        mode: currentSet?.role === 'warmup' ? 'warmup' : 'workset',
      }),
    [currentWeightKg, loadedPlatesPerSideKg, currentSet?.role]
  );

  if (!currentSet) {
    return (
      <ScreenContainer
        testID="active-set-screen"
        footer={
          <View style={styles.actions}>
            <PrimaryButton
              testID="bank-workout-button"
              label="Bank workout"
              onPress={bankSession}
            />
          </View>
        }
      >
        <StatusPill label={`${plan.programName} • Workout ${workoutId}`} />

        <SurfaceCard selected>
          <View style={styles.cardStack}>
            <AppText variant="h2">Session ready to bank.</AppText>
            <AppText variant="body-md" color="secondary">
              Your completed sets are logged. Bank it whenever you&apos;re
              ready.
            </AppText>
          </View>
        </SurfaceCard>
      </ScreenContainer>
    );
  }

  const roleLabel =
    currentSet.role === 'warmup'
      ? `Warm-up • Set ${currentSet.ordinal} of ${currentSet.totalInRole}`
      : `Work set ${currentSet.ordinal} of ${currentSet.totalInRole}`;

  return (
    <ScreenContainer
      testID="active-set-screen"
      footer={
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
      }
    >
      <View style={styles.topRow}>
        <StatusPill label={`${plan.programName} • Workout ${workoutId}`} />
        <CueModeToggle />
      </View>

      <SurfaceCard>
        <View style={styles.cardStack}>
          <StatusPill label={`${currentSet.liftName} • ${roleLabel}`} accent />
          <AppText variant="h2">{currentSet.liftName}</AppText>
          <AppText variant="display-1" tabular>
            {`${currentSet.reps} reps × ${currentWeightKg} kg`}
          </AppText>
          <AppText variant="body-md" color="secondary">
            {currentSet.role === 'warmup'
              ? `Empty bar warm-up • Target: ${currentSet.reps} clean reps`
              : `Work set • Target: ${currentSet.reps} clean reps`}
          </AppText>
          {loadedPlatesPerSideKg.length > 0 || currentWeightKg > 20 ? (
            <BarbellSleeve
              testID="active-barbell-sleeve"
              plan={platePlan}
              reduceMotion
            />
          ) : (
            <EmptyBarSleeve weightKg={currentWeightKg} />
          )}
        </View>
      </SurfaceCard>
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

  if (phase === 'rest') {
    return <RestTimerScreen />;
  }

  if (phase === 'stationShift') {
    return <StationShiftScreen />;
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
        <View style={styles.topRow}>
          <StatusPill label={`${plan.programName} • Workout ${workoutId}`} />
          <CueModeToggle />
        </View>
        <AppText variant="h1">Tiny Lifts</AppText>
        <AppText variant="body-md" color="secondary">
          Welcome back. Zero pressure today.
        </AppText>
      </View>

      <RunwayChecklist />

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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardStack: {
    gap: 10,
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
