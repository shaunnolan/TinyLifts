import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BarbellSleeve } from '../src/components/BarbellSleeve';
import { BatterySelector } from '../src/components/BatterySelector';
import { CueModeToggle } from '../src/components/CueModeToggle';
import { EmptyBarSleeve } from '../src/components/EmptyBarSleeve';
import { NeutralRepGrid } from '../src/components/NeutralRepGrid';
import { NotificationPreferencesCard } from '../src/components/NotificationPreferencesCard';
import { PreworkBreatherScreen } from '../src/components/PreworkBreatherScreen';
import { RestTimerScreen } from '../src/components/RestTimerScreen';
import { RunwayChecklist } from '../src/components/RunwayChecklist';
import { SessionCompleteScreen } from '../src/components/SessionCompleteScreen';
import { StationShiftScreen } from '../src/components/StationShiftScreen';
import {
  AppText,
  PrimaryButton,
  ScreenContainer,
  StatusPill,
  SurfaceCard,
} from '../src/components/ui';
import { useNotificationLifecycle } from '../src/hooks/useNotificationLifecycle';
import { useWidgetIntegration } from '../src/hooks/useWidgetIntegration';
import { useTheme } from '../src/theme/ThemeProvider';
import { radii } from '../src/theme/tokens';
import { formatCarryoverSummary } from '../src/ledger/ledgerMath';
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
  const { colors } = useTheme();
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
  const [showRepGrid, setShowRepGrid] = useState(false);

  const plan = useMemo(
    () => selectSessionPlan({ programId, workoutId, battery }),
    [programId, workoutId, battery]
  );
  const currentSet = useMemo(
    () => getCurrentPlannedSet(plan, completedSets, liftWeights),
    [plan, completedSets, liftWeights]
  );

  useEffect(() => {
    setShowRepGrid(false);
  }, [currentSet?.key]);

  const handleCompleteSet = (actualReps?: number) => {
    setShowRepGrid(false);
    completeCurrentSet(actualReps);
  };

  const handleExitToLaunch = () => {
    if (completedSets.length > 0) {
      bankSession();
    } else {
      resetToLaunch();
    }
  };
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
  const isWarmupSet = currentSet.role === 'warmup';

  return (
    <ScreenContainer
      testID="active-set-screen"
      footer={
        <View style={styles.actions}>
          <PrimaryButton
            testID="done-reps-button"
            label={isWarmupSet ? 'Done' : `Done — ${currentSet.reps} reps`}
            onPress={() => handleCompleteSet()}
          />
          {!isWarmupSet ? (
            showRepGrid ? (
              <NeutralRepGrid
                targetReps={currentSet.reps}
                onSelect={handleCompleteSet}
              />
            ) : currentSet.reps > 1 ? (
              <Pressable
                testID="hit-fewer-reps-button"
                accessibilityRole="button"
                cancelable={false}
                onPress={() => setShowRepGrid(true)}
                style={({ pressed }) => [
                  styles.secondaryAction,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <AppText variant="body-md" color="secondary">
                  {`Hit fewer than ${currentSet.reps} reps`}
                </AppText>
              </Pressable>
            ) : null
          ) : null}
          <Pressable
            testID="bank-today-button"
            accessibilityRole="button"
            cancelable={false}
            onPress={handleExitToLaunch}
            style={({ pressed }) => [
              styles.exitLink,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <AppText variant="body-md" color="secondary">
              Bank today & head home
            </AppText>
          </Pressable>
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
              ? currentWeightKg <= 20
                ? `Empty bar • Target: ${currentSet.reps} clean reps`
                : `Warm-up • Target: ${currentSet.reps} clean reps`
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
  return <SessionCompleteScreen />;
}

export default function EmptyBarSmokeScreen() {
  useNotificationLifecycle();
  useWidgetIntegration();
  const {
    phase,
    programId,
    workoutId,
    battery,
    targetWeightKg,
    lastSession,
    setBattery,
    startEmptyBar,
  } = useSessionStore();

  if (phase === 'active') {
    return <ActiveSetScreen />;
  }

  if (phase === 'breather') {
    return <PreworkBreatherScreen />;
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
  const carryoverSummary = lastSession
    ? formatCarryoverSummary(lastSession.effort, lastSession.note)
    : '';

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

      {carryoverSummary ? (
        <SurfaceCard compact>
          <View testID="last-session-carryover" style={styles.cardStack}>
            <AppText variant="caption" color="secondary">
              Last session banked
            </AppText>
            <AppText variant="body-sm" color="primary">
              {carryoverSummary}
            </AppText>
          </View>
        </SurfaceCard>
      ) : null}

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

      <NotificationPreferencesCard />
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
  secondaryAction: {
    width: '100%',
    minHeight: 48,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  exitLink: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginTop: 8,
  },
});
