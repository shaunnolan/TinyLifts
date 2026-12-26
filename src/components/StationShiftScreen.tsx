import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  buildStationShiftPlan,
  STATION_ENVIRONMENT_OPTIONS,
} from '../program/stationShift';
import {
  expandPlanSets,
  getCurrentPlannedSet,
} from '../program/programEngine';
import {
  formatEmptyBarReadySubtext,
  formatStationContextPill,
} from '../copy/format';
import { formatUndoLinkForSet } from '../copy/recoveryCopy';
import { STATION_SHIFT_COPY } from '../copy/stationShiftCopy';
import {
  selectSessionPlan,
  selectSetWeightKg,
  selectUndoableSet,
  useSessionStore,
} from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, radii, spacing, touchTargets } from '../theme/tokens';
import { InlineUndoLink } from './InlineUndoLink';
import {
  AppText,
  PrimaryButton,
  ScreenContainer,
  StatusPill,
  SurfaceCard,
} from './ui';

export function StationShiftScreen() {
  const { colors } = useTheme();
  const programId = useSessionStore((state) => state.programId);
  const workoutId = useSessionStore((state) => state.workoutId);
  const battery = useSessionStore((state) => state.battery);
  const liftWeights = useSessionStore((state) => state.liftWeights);
  const completedSets = useSessionStore((state) => state.completedSets);
  const stationEnvironment = useSessionStore(
    (state) => state.stationEnvironment
  );
  const setStationEnvironment = useSessionStore(
    (state) => state.setStationEnvironment
  );
  const pendingStationShift = useSessionStore(
    (state) => state.pendingStationShift
  );
  const loadedPlatesPerSideKg = useSessionStore(
    (state) => state.loadedPlatesPerSideKg
  );
  const equipmentConfig = useSessionStore((state) => state.equipmentConfig);
  const continueStationShift = useSessionStore(
    (state) => state.continueStationShift
  );
  const undoLastSet = useSessionStore((state) => state.undoLastSet);
  const undoableSet = useSessionStore(selectUndoableSet);

  const sessionPlan = useMemo(
    () =>
      selectSessionPlan({
        programId,
        workoutId,
        battery,
        equipmentConfig,
        liftWeights,
      }),
    [programId, workoutId, battery, equipmentConfig, liftWeights]
  );

  // T4A: base the plan on Lift N+1's actual first set, matching the Exercise
  // Transition Rest Card that opens on Continue.
  const nextFirstSet = useMemo(() => {
    if (!pendingStationShift) {
      return null;
    }
    const upcomingSet = getCurrentPlannedSet(
      sessionPlan,
      completedSets,
      liftWeights
    );
    if (upcomingSet?.liftId === pendingStationShift.toLiftId) {
      return upcomingSet;
    }
    return (
      expandPlanSets(sessionPlan, liftWeights).find(
        (set) => set.liftId === pendingStationShift.toLiftId
      ) ?? null
    );
  }, [sessionPlan, completedSets, liftWeights, pendingStationShift]);

  const plan = useMemo(() => {
    if (!pendingStationShift) {
      return null;
    }
    return buildStationShiftPlan({
      fromLiftId: pendingStationShift.fromLiftId,
      toLiftId: pendingStationShift.toLiftId,
      fromWeightKg: pendingStationShift.fromWeightKg,
      toWeightKg: nextFirstSet
        ? selectSetWeightKg({ liftWeights, equipmentConfig }, nextFirstSet)
        : pendingStationShift.toWeightKg,
      nextReps: nextFirstSet?.reps ?? pendingStationShift.nextReps,
      nextSetRole:
        nextFirstSet?.role ?? pendingStationShift.nextSetRole ?? 'work',
      nextSetOrdinal:
        nextFirstSet?.ordinal ?? pendingStationShift.nextSetOrdinal ?? 1,
      environment: stationEnvironment,
      fromPlatesPerSideKg: loadedPlatesPerSideKg,
      barWeightKg: equipmentConfig.barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
    });
  }, [
    pendingStationShift,
    nextFirstSet,
    stationEnvironment,
    loadedPlatesPerSideKg,
    equipmentConfig,
    liftWeights,
  ]);

  if (!plan) {
    return null;
  }

  const nextSubtext = plan.nextIsEmptyBar
    ? formatEmptyBarReadySubtext(plan.toWeightKg)
    : null;

  return (
    <ScreenContainer
      testID="station-shift-screen"
      footer={
        <View style={styles.actions}>
          <PrimaryButton
            testID="continue-station-shift-button"
            label={plan.ctaLabel}
            onPress={continueStationShift}
          />
          {undoableSet ? (
            <InlineUndoLink
              testID="station-shift-undo-button"
              label={formatUndoLinkForSet(undoableSet.set)}
              onPress={undoLastSet}
            />
          ) : null}
        </View>
      }
    >
      <View testID="station-top-row" style={styles.topRow}>
        <StatusPill
          testID="station-context-pill"
          label={formatStationContextPill(
            plan.fromLiftName,
            plan.toLiftName
          )}
        />
      </View>
      <AppText variant="h1">{plan.header}</AppText>

      <SurfaceCard compact>
        <View style={styles.envBlock}>
          <AppText variant="caption" color="secondary">
            {STATION_SHIFT_COPY.environmentLabel}
          </AppText>
          <View style={styles.envRow}>
            {STATION_ENVIRONMENT_OPTIONS.map((option) => {
              const selected = option.value === stationEnvironment;
              return (
                <Pressable
                  key={option.value}
                  testID={`station-env-${option.value}`}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected }}
                  onPress={() => setStationEnvironment(option.value)}
                  style={({ pressed }) => [
                    styles.envOption,
                    {
                      backgroundColor: selected
                        ? colors.selectionFill
                        : colors.card,
                      borderColor: selected
                        ? colors.selectionBorder
                        : colors.border,
                      borderWidth: 1,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <AppText
                    variant="body-md"
                    color={selected ? 'primary' : 'secondary'}
                    style={
                      selected
                        ? [styles.selectedEnvLabel, { color: colors.selectionInk }]
                        : undefined
                    }
                  >
                    {option.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SurfaceCard>

      <SurfaceCard testID="transition-plan-banner">
        <View style={styles.directiveBlock}>
          <AppText variant="caption" color="secondary">
            {STATION_SHIFT_COPY.transitionPlanLabel}
          </AppText>
          <AppText variant="body-lg" color="primary">
            {plan.directive}
          </AppText>
        </View>
      </SurfaceCard>

      <View style={styles.steps}>
        {plan.steps.map((step, index) => (
          <SurfaceCard
            key={`${step.id}-${index}`}
            compact
            style={styles.stepCard}
          >
            <View testID={`station-step-${index + 1}`} style={styles.stepRow}>
              <View
                testID={`station-step-number-${index + 1}`}
                style={[
                  styles.stepNumber,
                  {
                    backgroundColor: colors.canvas,
                    borderColor: colors.border,
                  },
                ]}
              >
                <AppText variant="body-sm" color="primary" tabular>
                  {String(index + 1)}
                </AppText>
              </View>
              <View style={styles.stepCopy}>
                <AppText
                  testID={`station-step-type-${index + 1}`}
                  variant="body-sm"
                  color="secondary"
                >
                  {STATION_SHIFT_COPY.stepKindLabels[step.kind]}
                </AppText>
                <AppText variant="body-md" color="primary">
                  {step.text}
                </AppText>
              </View>
            </View>
          </SurfaceCard>
        ))}
      </View>

      <SurfaceCard compact testID="station-next-card">
        <View style={styles.nextBlock}>
          <AppText
            testID="station-next-status"
            variant="body-md"
            color="primary"
          >
            {plan.statusLine}
          </AppText>
          {nextSubtext ? (
            <AppText
              testID="station-next-subtext"
              variant="body-sm"
              color="secondary"
            >
              {nextSubtext}
            </AppText>
          ) : null}
          {plan.platePlan.note ? (
            <AppText
              testID="station-next-rounded-note"
              variant="caption"
              color="secondary"
              tabular
            >
              {plan.platePlan.note}
            </AppText>
          ) : null}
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
    justifyContent: 'flex-start',
    gap: 8,
  },
  envBlock: {
    gap: 8,
  },
  envRow: {
    flexDirection: 'row',
    gap: 8,
  },
  envOption: {
    flex: 1,
    minHeight: touchTargets.min,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 8,
  },
  selectedEnvLabel: {
    fontFamily: fontFamilies.bold,
  },
  directiveBlock: {
    gap: 4,
  },
  steps: {
    gap: spacing.sectionGap,
  },
  stepCard: {
    paddingVertical: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCopy: {
    flex: 1,
    gap: 2,
  },
  nextBlock: {
    gap: 4,
  },
});
