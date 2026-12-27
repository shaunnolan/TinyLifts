import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { AdjustWeightTrigger } from '../src/components/AdjustWeightTrigger';
import { BarbellSleeve } from '../src/components/BarbellSleeve';
import { BatteryChoiceScreen } from '../src/components/BatteryChoiceScreen';
import { BatterySelector } from '../src/components/BatterySelector';
import { BrandWordmark } from '../src/components/BrandWordmark';
import { EmptyBarSleeve } from '../src/components/EmptyBarSleeve';
import { NeutralRepGrid } from '../src/components/NeutralRepGrid';
import { PauseWorkoutSheet } from '../src/components/PauseWorkoutSheet';
import { PlateChangeStrip } from '../src/components/PlateChangeStrip';
import { PreworkBreatherScreen } from '../src/components/PreworkBreatherScreen';
import { ReentryCard } from '../src/components/ReentryCard';
import { RestTimerScreen } from '../src/components/RestTimerScreen';
import { RunwayChecklist } from '../src/components/RunwayChecklist';
import { SessionCompleteScreen } from '../src/components/SessionCompleteScreen';
import { StationShiftScreen } from '../src/components/StationShiftScreen';
import { TodayWorkoutSheet } from '../src/components/TodayWorkoutSheet';
import { UnfinishedWorkoutCard } from '../src/components/UnfinishedWorkoutCard';
import { WeightAdjustSheet } from '../src/components/WeightAdjustSheet';
import { WorkoutPill } from '../src/components/WorkoutPill';
import { SettingsEntryButton } from '../src/components/settings/SettingsEntryButton';
import {
  AppText,
  PrimaryButton,
  ScreenContainer,
  StatusPill,
  SurfaceCard,
} from '../src/components/ui';
import { useNotificationLifecycle } from '../src/hooks/useNotificationLifecycle';
import { useWidgetIntegration } from '../src/hooks/useWidgetIntegration';
import { ACTIVE_SET_COPY } from '../src/copy/activeSetCopy';
import { TODAY_WORKOUT_COPY } from '../src/copy/todayWorkoutCopy';
import {
  formatDoneButtonLabel,
  formatFirstSetCardTitle,
  formatHitFewerRepsLabel,
  formatOptionalEmptyBarPrimerCue,
  formatProgramWorkoutPill,
  formatRepsWeight,
  formatSetRoleLabel,
} from '../src/copy/format';
import { useTheme } from '../src/theme/ThemeProvider';
import { fontFamilies, radii } from '../src/theme/tokens';
import {
  getWorkingWeightKg,
  type WorkingWeightsKg,
} from '../src/program/liftWeights';
import {
  BATTERY_META,
  generateWarmupRamp,
  getFirstSetPreview,
  getCurrentPlannedSet,
  shouldShowEmptyBarPrimerCue,
} from '../src/program/programEngine';
import {
  getPlateChange,
  roundPlateWeight,
  solvePlateLoading,
} from '../src/solver/plateSolver';
import {
  resolveSessionBackDecision,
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
    equipmentConfig,
    applyWeightAdjustments,
    sessionExtended,
  } = useSessionStore();
  const [showRepGrid, setShowRepGrid] = useState(false);
  const [adjustSheetOpen, setAdjustSheetOpen] = useState(false);

  const plan = useMemo(
    () =>
      selectSessionPlan({
        programId,
        workoutId,
        battery,
        equipmentConfig,
        liftWeights,
        sessionExtended,
      }),
    [programId, workoutId, battery, equipmentConfig, liftWeights, sessionExtended]
  );
  const currentSet = useMemo(
    () => getCurrentPlannedSet(plan, completedSets, liftWeights),
    [plan, completedSets, liftWeights]
  );

  useEffect(() => {
    setShowRepGrid(false);
    setAdjustSheetOpen(false);
  }, [currentSet?.key, currentSet?.liftId]);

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
  const barWeightKg = equipmentConfig.barWeightKg;
  const currentWeightKg = currentSet
    ? selectSetWeightKg({ liftWeights, equipmentConfig, programId }, currentSet)
    : barWeightKg;
  const currentWorkBaselineKg = currentSet
    ? roundPlateWeight(
        Math.max(
          getWorkingWeightKg(currentSet.liftId, liftWeights, {
            programId,
            barWeightKg,
          }),
          barWeightKg
        )
      )
    : barWeightKg;
  const handleApplyAdjustedWeight = (weightKg: number) => {
    if (!currentSet) {
      return;
    }
    const adjustedWeights: WorkingWeightsKg = {};
    adjustedWeights[currentSet.liftId] = weightKg;
    setShowRepGrid(false);
    applyWeightAdjustments(adjustedWeights);
    setAdjustSheetOpen(false);
  };
  const platePlan = useMemo(
    () =>
      solvePlateLoading({
        targetWeightKg: currentWeightKg,
        barWeightKg,
        availablePlatesKg: equipmentConfig.availablePlatesKg,
        platePairLimits: equipmentConfig.platePairLimits,
        currentPlatesPerSideKg: loadedPlatesPerSideKg,
        mode: currentSet?.role === 'warmup' ? 'warmup' : 'workset',
      }),
    [
      currentWeightKg,
      barWeightKg,
      equipmentConfig,
      loadedPlatesPerSideKg,
      currentSet?.role,
    ]
  );
  const emptyBarPrimerCue = useMemo(() => {
    if (
      !currentSet ||
      currentSet.role !== 'warmup' ||
      currentSet.ordinal !== 1
    ) {
      return null;
    }
    const workingWeightKg = selectSetWeightKg(
      { liftWeights, equipmentConfig, programId },
      { liftId: currentSet.liftId, role: 'work', ordinal: 1 }
    );
    const warmups = generateWarmupRamp(workingWeightKg, {
      barWeightKg,
      availablePlatesKg: equipmentConfig.availablePlatesKg,
      platePairLimits: equipmentConfig.platePairLimits,
    });
    return shouldShowEmptyBarPrimerCue({
      liftId: currentSet.liftId,
      liftName: currentSet.liftName,
      barWeightKg,
      warmups,
    })
      ? formatOptionalEmptyBarPrimerCue(barWeightKg)
      : null;
  }, [barWeightKg, currentSet, equipmentConfig, liftWeights]);

  if (!currentSet) {
    return (
      <ScreenContainer
        testID="active-set-screen"
        footer={
          <View style={styles.actions}>
            <PrimaryButton
              testID="bank-workout-button"
              label={ACTIVE_SET_COPY.bankWorkout}
              onPress={bankSession}
            />
          </View>
        }
      >
        <StatusPill
          label={formatProgramWorkoutPill(plan.programName, workoutId)}
        />

        <SurfaceCard selected>
          <View style={styles.cardStack}>
            <AppText variant="h2">{ACTIVE_SET_COPY.readyTitle}</AppText>
            <AppText variant="body-md" color="secondary">
              {ACTIVE_SET_COPY.readyBody}
            </AppText>
          </View>
        </SurfaceCard>
      </ScreenContainer>
    );
  }

  const isWarmupSet = currentSet.role === 'warmup';
  const activePlateChange = getPlateChange(
    platePlan.currentPlatesPerSideKg,
    platePlan.targetPlatesPerSideKg
  );
  const renderEmptyBarSleeve =
    (platePlan.targetPlatesPerSideKg.length === 0 &&
      activePlateChange.clearBar) ||
    (loadedPlatesPerSideKg.length === 0 &&
      platePlan.targetPlatesPerSideKg.length === 0 &&
      currentWeightKg <= barWeightKg);
  const activePlateChangeStrip = (
    <PlateChangeStrip
      previousPlatesPerSide={platePlan.currentPlatesPerSideKg}
      nextPlatesPerSide={platePlan.targetPlatesPerSideKg}
    />
  );
  const activeSetRoundedNote = platePlan.note ? (
    <AppText
      testID="active-set-rounded-note"
      variant="caption"
      color="secondary"
      tabular
    >
      {platePlan.note}
    </AppText>
  ) : null;

  return (
    <>
      <ScreenContainer
        testID="active-set-screen"
        footer={
          <View style={styles.actions}>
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
                {ACTIVE_SET_COPY.bankToday}
              </AppText>
            </Pressable>
            {!isWarmupSet && currentSet.reps > 1 ? (
              <Pressable
                testID="hit-fewer-reps-button"
                accessibilityRole="button"
                accessibilityState={{ expanded: showRepGrid }}
                cancelable={false}
                onPress={() => setShowRepGrid((open) => !open)}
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
                  {formatHitFewerRepsLabel(currentSet.reps)}
                </AppText>
              </Pressable>
            ) : null}
            {!isWarmupSet && showRepGrid ? (
              <NeutralRepGrid
                targetReps={currentSet.reps}
                onSelect={handleCompleteSet}
              />
            ) : null}
            <PrimaryButton
              testID="done-reps-button"
              label={formatDoneButtonLabel(currentSet.reps, isWarmupSet)}
              onPress={() => handleCompleteSet()}
            />
          </View>
        }
      >
        <View testID="active-set-top-row" style={styles.statusRow}>
          <StatusPill
            label={formatProgramWorkoutPill(plan.programName, workoutId)}
          />
        </View>

        {emptyBarPrimerCue ? (
          <AppText
            testID="empty-bar-primer-cue"
            variant="body-sm"
            color="secondary"
          >
            {emptyBarPrimerCue}
          </AppText>
        ) : null}

        <SurfaceCard testID="active-set-card">
          <View style={styles.cardStack}>
            <StatusPill
              testID="active-set-status-pill"
              label={formatSetRoleLabel(currentSet)}
              tone={isWarmupSet ? 'warmup' : 'work'}
            />
            <View style={styles.headingRow}>
              <AppText variant="h2" style={styles.heading}>
                {currentSet.liftName}
              </AppText>
              {!isWarmupSet ? (
                <AdjustWeightTrigger
                  onPress={() => setAdjustSheetOpen(true)}
                />
              ) : null}
            </View>
            <AppText variant="display-1" tabular>
              {formatRepsWeight(currentSet.reps, currentWeightKg)}
            </AppText>
            {isWarmupSet ? (
              <AppText
                testID="warmup-set-cue"
                variant="body-sm"
                color="secondary"
                style={styles.warmupCue}
              >
                {ACTIVE_SET_COPY.warmupCue}
              </AppText>
            ) : null}
            {!renderEmptyBarSleeve &&
            (loadedPlatesPerSideKg.length > 0 ||
              platePlan.targetPlatesPerSideKg.length > 0 ||
              currentWeightKg > barWeightKg) ? (
              <BarbellSleeve
                testID="active-barbell-sleeve"
                plan={platePlan}
                unchangedCount={activePlateChange.unchangedCount}
                caption={activeSetRoundedNote}
                showNote={false}
              >
                {activePlateChangeStrip}
              </BarbellSleeve>
            ) : (
              <EmptyBarSleeve
                weightKg={equipmentConfig.barWeightKg}
                caption={activeSetRoundedNote}
              >
                {activePlateChangeStrip}
              </EmptyBarSleeve>
            )}
          </View>
        </SurfaceCard>
      </ScreenContainer>

      {!isWarmupSet ? (
        <WeightAdjustSheet
          visible={adjustSheetOpen}
          mode="single"
          liftId={currentSet.liftId}
          initialWeightKg={currentWeightKg}
          baselineKg={currentWorkBaselineKg}
          equipmentConfig={equipmentConfig}
          onApply={handleApplyAdjustedWeight}
          onRequestClose={() => setAdjustSheetOpen(false)}
        />
      ) : null}
    </>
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
    completedSets,
    programId,
    workoutId,
    battery,
    setBattery,
    startEmptyBar,
    saveAndLeaveSession,
    discardActiveSession,
    equipmentConfig,
    liftWeights,
  } = useSessionStore();
  const [pauseSheetOpen, setPauseSheetOpen] = useState(false);
  const [todayWorkoutOpen, setTodayWorkoutOpen] = useState(false);
  const todayOverviewLinkRef =
    useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const pauseSheetOpenRef = useRef(pauseSheetOpen);
  pauseSheetOpenRef.current = pauseSheetOpen;
  const backDecision = resolveSessionBackDecision({ phase, completedSets });
  const pauseSheetEligible = backDecision.kind === 'pause-sheet';

  useEffect(() => {
    if (phase === 'launch' || phase === 'banked') {
      setPauseSheetOpen(false);
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== 'launch') {
      setTodayWorkoutOpen(false);
    }
  }, [phase]);

  const handleCloseTodayWorkout = () => {
    setTodayWorkoutOpen(false);
    try {
      const target = todayOverviewLinkRef.current as unknown as {
        focus?: () => void;
      } | null;
      target?.focus?.();
    } catch {
      // Returning focus to the trigger is best-effort.
    }
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        const state = useSessionStore.getState();
        const decision = resolveSessionBackDecision(state);
        if (decision.kind === 'exit-to-launch') {
          // Screen 2 with 0 logged sets: straight back to Launch, no sheet.
          setPauseSheetOpen(false);
          state.discardActiveSession();
          return true;
        }
        if (decision.kind === 'pause-sheet') {
          if (pauseSheetOpenRef.current) {
            // Back while the sheet is open behaves as Keep lifting.
            setPauseSheetOpen(false);
          } else {
            setPauseSheetOpen(true);
          }
          return true;
        }
        if (decision.kind === 'finish-session-complete') {
          // Screen 5 owns back handling so an open quick-note keyboard is
          // dismissed before matching Done.
          return false;
        }
        // Launch keeps default OS back behavior.
        return false;
      }
    );
    return () => subscription.remove();
  }, []);

  const pauseSheet = (
    <PauseWorkoutSheet
      visible={pauseSheetOpen && pauseSheetEligible}
      onRequestClose={() => setPauseSheetOpen(false)}
      onSaveAndLeave={() => {
        setPauseSheetOpen(false);
        saveAndLeaveSession();
      }}
      onDiscard={() => {
        setPauseSheetOpen(false);
        discardActiveSession();
      }}
    />
  );

  if (phase === 'active') {
    return (
      <>
        <ActiveSetScreen />
        {pauseSheet}
      </>
    );
  }

  if (phase === 'breather') {
    return (
      <>
        <PreworkBreatherScreen />
        {pauseSheet}
      </>
    );
  }

  if (phase === 'rest') {
    return (
      <>
        <RestTimerScreen />
        {pauseSheet}
      </>
    );
  }

  if (phase === 'stationShift') {
    return (
      <>
        <StationShiftScreen />
        {pauseSheet}
      </>
    );
  }

  if (phase === 'batteryChoice') {
    return (
      <>
        <BatteryChoiceScreen />
        {pauseSheet}
      </>
    );
  }

  if (phase === 'banked') {
    return <BankedScreen />;
  }

  const plan = selectSessionPlan({
    programId,
    workoutId,
    battery,
    equipmentConfig,
    liftWeights,
  });
  const barWeightKg = equipmentConfig.barWeightKg;
  const firstExercise = plan.exercises[0];
  const firstWorkWeightKg = selectSetWeightKg(
    { liftWeights, equipmentConfig, programId },
    { liftId: firstExercise.liftId, role: 'work', ordinal: 1 }
  );
  const firstSet = getFirstSetPreview({
    liftId: firstExercise.liftId,
    liftName: firstExercise.name,
    workWeightKg: firstWorkWeightKg,
    workReps: firstExercise.reps,
    barWeightKg,
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
  });
  const firstSetPlatePlan =
    firstSet.platesPerSide.length > 0
      ? solvePlateLoading({
          targetWeightKg: firstSet.weightKg,
          barWeightKg,
          availablePlatesKg: equipmentConfig.availablePlatesKg,
          platePairLimits: equipmentConfig.platePairLimits,
          currentPlatesPerSideKg: firstSet.platesPerSide,
          mode: 'workset',
        })
      : null;

  return (
    <>
      <ScreenContainer
        testID="launch-screen"
        footer={
          <View style={styles.actions}>
            <Pressable
              ref={todayOverviewLinkRef}
              testID="launch-today-overview-link"
              accessibilityRole="button"
              accessibilityLabel={TODAY_WORKOUT_COPY.linkAccessibilityLabel}
              cancelable={false}
              onPress={() => setTodayWorkoutOpen(true)}
              style={({ pressed }) => [
                styles.overviewLink,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <AppText
                variant="body-md"
                color="secondary"
                style={styles.overviewLinkLabel}
              >
                {TODAY_WORKOUT_COPY.linkLabel}
              </AppText>
            </Pressable>
            <PrimaryButton
              testID="start-empty-bar-button"
              label={ACTIVE_SET_COPY.startFirstSet}
              onPress={startEmptyBar}
            />
          </View>
        }
      >
        <View testID="launch-header-top-row" style={styles.topRow}>
          <View testID="launch-header-brand" style={styles.brandColumn}>
            <BrandWordmark />
            <AppText
              testID="launch-greeting"
              variant="body-md"
              color="secondary"
            >
              {ACTIVE_SET_COPY.launchSubtitle}
            </AppText>
          </View>
          <SettingsEntryButton />
        </View>

        <ReentryCard />

        <UnfinishedWorkoutCard />

        <RunwayChecklist />

        <BatterySelector value={battery} onChange={setBattery} />

        <SurfaceCard testID="launch-first-set-card">
          <View style={styles.cardStack}>
            <View
              testID="launch-first-set-header"
              style={styles.firstSetHeader}
            >
              <AppText
                testID="launch-first-set-title"
                variant="h2"
                style={styles.firstSetTitle}
              >
                {formatFirstSetCardTitle(firstExercise.name, firstSet.label)}
              </AppText>
              <WorkoutPill workoutId={workoutId} />
            </View>
            <AppText variant="display-1" tabular>
              {formatRepsWeight(firstSet.reps, firstSet.weightKg)}
            </AppText>
            {firstSetPlatePlan ? (
              <BarbellSleeve
                testID="launch-barbell-sleeve"
                plan={firstSetPlatePlan}
              />
            ) : (
              <EmptyBarSleeve weightKg={barWeightKg} />
            )}
            <AppText variant="body-md" color="secondary">
              {ACTIVE_SET_COPY.firstSetContract}
            </AppText>
          </View>
        </SurfaceCard>
      </ScreenContainer>
      <TodayWorkoutSheet
        visible={todayWorkoutOpen}
        onRequestClose={handleCloseTodayWorkout}
      />
    </>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandColumn: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  firstSetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  firstSetTitle: {
    flex: 1,
    minWidth: 0,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: {
    flex: 1,
  },
  cardStack: {
    gap: 10,
  },
  warmupCue: {
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    gap: 12,
  },
  overviewLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  overviewLinkLabel: {
    fontFamily: fontFamilies.medium,
    textAlign: 'center',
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
  },
});
