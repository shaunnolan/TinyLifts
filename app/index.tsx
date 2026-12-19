import React from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyBarSleeve } from '../src/components/EmptyBarSleeve';
import {
  AppText,
  PrimaryButton,
  QuietButton,
  ScreenContainer,
  StatusPill,
  SurfaceCard,
} from '../src/components/ui';
import { useSessionStore } from '../src/store/sessionStore';

export default function EmptyBarSmokeScreen() {
  const {
    phase,
    liftName,
    targetWeightKg,
    targetReps,
    sessionsBanked,
    startEmptyBar,
    completeEmptyBarSet,
    resetToLaunch,
  } = useSessionStore();

  if (phase === 'active') {
    return (
      <ScreenContainer testID="active-set-screen">
        <StatusPill label={`${liftName} • Set 1 • Empty bar`} accent />

        <SurfaceCard>
          <View style={styles.cardStack}>
            <AppText variant="h2">{liftName}</AppText>
            <AppText variant="display-1" tabular>
              {`${targetReps} reps × ${targetWeightKg} kg`}
            </AppText>
            <AppText variant="body-md" color="secondary">
              Empty bar warm-up • Target: 5 clean reps
            </AppText>
            <EmptyBarSleeve weightKg={targetWeightKg} />
          </View>
        </SurfaceCard>

        <View style={styles.actions}>
          <PrimaryButton
            testID="done-reps-button"
            label={`Done — ${targetReps} reps`}
            onPress={completeEmptyBarSet}
          />
          <QuietButton
            testID="back-to-launch-button"
            label="Back to launch"
            onPress={resetToLaunch}
          />
        </View>
      </ScreenContainer>
    );
  }

  if (phase === 'banked') {
    return (
      <ScreenContainer testID="banked-screen">
        <StatusPill label="Banked" accent />

        <SurfaceCard selected>
          <View style={styles.cardStack}>
            <AppText variant="h1">Workout saved! You banked it.</AppText>
            <AppText variant="body-md" color="secondary">
              {`You completed ${targetWeightKg} kg × ${targetReps} reps. Total sessions banked: `}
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

  return (
    <ScreenContainer testID="launch-screen">
      <View style={styles.header}>
        <StatusPill label="StrongLifts 5x5 • Workout A" />
        <AppText variant="h1">Tiny Lifts</AppText>
        <AppText variant="body-md" color="secondary">
          Welcome back. Zero pressure today.
        </AppText>
      </View>

      <SurfaceCard>
        <View style={styles.cardStack}>
          <AppText variant="h2">{`${liftName} — Empty bar`}</AppText>
          <AppText variant="display-1" tabular>
            {`${targetReps} reps × ${targetWeightKg} kg`}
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
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
