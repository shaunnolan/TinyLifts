import React from 'react';
import { StyleSheet, View } from 'react-native';
import { formatProgramWorkoutPill } from '../copy/format';
import {
  getReducedSessionChoiceCopy,
  isMaintenanceBatteryMode,
} from '../copy/progressionCopy';
import { PROGRAMS } from '../program/programEngine';
import { useSessionStore } from '../store/sessionStore';
import { MaintenanceCue } from './MaintenanceCue';
import {
  AppText,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusPill,
  SurfaceCard,
} from './ui';

/**
 * Calm end-of-reduced-session choice for half/low battery. Half and low
 * sessions never auto-bank: the lifter explicitly finishes and banks the
 * reduced plan, or keeps going into the remaining full scheduled workout
 * while the chosen maintenance battery mode stays in effect.
 */
export function BatteryChoiceScreen() {
  const {
    programId,
    workoutId,
    battery,
    finishReducedSession,
    keepGoing,
  } = useSessionStore();
  const reducedBattery = battery === 'low' ? 'low' : 'half';
  const copy = getReducedSessionChoiceCopy(reducedBattery);
  const canKeepGoing = isMaintenanceBatteryMode(battery);
  const programName = PROGRAMS[programId].name;

  return (
    <ScreenContainer
      testID="battery-choice-screen"
      footer={
        <View testID="battery-choice-actions" style={styles.actions}>
          <PrimaryButton
            testID="battery-choice-finish-button"
            label={copy.finishLabel}
            accessibilityLabel={copy.finishAccessibilityLabel}
            onPress={finishReducedSession}
          />
          {canKeepGoing ? (
            <SecondaryButton
              testID="battery-choice-keep-going-button"
              label={copy.keepGoingLabel}
              accessibilityLabel={copy.keepGoingAccessibilityLabel}
              onPress={keepGoing}
            />
          ) : null}
        </View>
      }
    >
      <View style={styles.topRow}>
        <StatusPill
          testID="battery-choice-context-pill"
          label={formatProgramWorkoutPill(programName, workoutId)}
        />
      </View>
      <SurfaceCard testID="battery-choice-card">
        <View style={styles.cardStack}>
          <AppText testID="battery-choice-title" variant="h2">
            {copy.title}
          </AppText>
          <AppText
            testID="battery-choice-body"
            variant="body-md"
            color="secondary"
          >
            {copy.body}
          </AppText>
          <MaintenanceCue
            batteryMode={reducedBattery}
            testID="battery-choice-maintenance-cue"
          />
        </View>
      </SurfaceCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 8,
    marginTop: 4,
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
});
