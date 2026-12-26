import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { sentenceCaseLiftName } from '../copy/format';
import {
  WEIGHT_ADJUST_COPY,
  formatDecreaseWeightAccessibilityLabel,
  formatEachSideCaption,
  formatIncreaseWeightAccessibilityLabel,
  formatResetAccessibilityLabel,
  formatWasWeightLabel,
  formatWeightValueKg,
  formatWorkoutEyebrow,
} from '../copy/weightAdjustCopy';
import { getWorkingWeightKg, type WorkingWeightsKg } from '../program/liftWeights';
import type { LiftId, ProgramId } from '../program/programEngine';
import {
  getReentryLiftSuggestion,
  getReentryWorkoutLiftGroups,
} from '../program/reentryLifts';
import { getWeightAdjustStepsKg } from '../program/reentry';
import type { EquipmentConfig } from '../settings/settings';
import { solvePlateLoading, type PlateLoadPlan } from '../solver/plateSolver';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { BarbellSleeve, BUMPER_PLATE_HEIGHT } from './BarbellSleeve';
import { EmptyBarSleeve } from './EmptyBarSleeve';
import { AppText, PrimaryButton } from './ui';

const WEIGHT_EPSILON = 1e-9;

export const WEIGHT_ADJUST_SHEET_RADIUS = 24;

export const WEIGHT_ADJUST_STEPPER_SIZE = {
  row: 44,
  hero: 56,
} as const;

export const WEIGHT_ADJUST_SHEET_COLORS = {
  light: {
    surface: '#FFFFFF',
    scrim: 'rgba(15, 23, 42, 0.45)',
    hairline: '#EEF2F5',
    stepperFill: '#F1F5F9',
    stepperIcon: '#334155',
    handle: '#CBD5E1',
    resetInk: '#059669',
  },
  dark: {
    surface: '#1B232C',
    scrim: 'rgba(0, 0, 0, 0.6)',
    hairline: '#26303B',
    stepperFill: '#1E2630',
    stepperIcon: '#CBD5E1',
    handle: '#475569',
    resetInk: '#34D399',
  },
} as const;

/**
 * Progression seam: the sheet currently walks the sorted unique loadable
 * weights from getWeightAdjustStepsKg for the active Plate Profile. Future
 * per-lift custom progression increments (e.g. +1 kg / +2 kg) or custom plans
 * can supply an alternate sorted step array here without changing the sheet UI.
 */
function getAdjustStepsForCurrentWeight(
  equipmentConfig: EquipmentConfig,
  currentWeightKg: number
): number[] {
  return getWeightAdjustStepsKg({
    environment: equipmentConfig.environment,
    barWeightKg: equipmentConfig.barWeightKg,
    availablePlatesKg: equipmentConfig.availablePlatesKg,
    platePairLimits: equipmentConfig.platePairLimits,
    maxLoadKg: equipmentConfig.maxLoadKg,
    currentWeightKg,
  });
}

function findAdjacentStepWeight(
  steps: readonly number[],
  weightKg: number,
  direction: -1 | 1
): number | null {
  if (direction < 0) {
    for (let index = steps.length - 1; index >= 0; index -= 1) {
      if (steps[index] < weightKg - WEIGHT_EPSILON) {
        return steps[index];
      }
    }
    return null;
  }
  for (let index = 0; index < steps.length; index += 1) {
    if (steps[index] > weightKg + WEIGHT_EPSILON) {
      return steps[index];
    }
  }
  return null;
}

export interface WeightAdjustSheetBaseProps {
  visible: boolean;
  onRequestClose: () => void;
}

export interface WeightAdjustMultiProps {
  mode: 'multi';
  programId: ProgramId;
  liftWeights: WorkingWeightsKg;
  equipmentConfig: EquipmentConfig;
  dropPct: number;
  onSave: (weights: WorkingWeightsKg) => void;
}

export interface WeightAdjustSingleProps {
  mode: 'single';
  liftId: LiftId;
  initialWeightKg: number;
  baselineKg: number;
  equipmentConfig: EquipmentConfig;
  onApply: (weightKg: number) => void;
}

export type WeightAdjustSheetProps =
  | (WeightAdjustSheetBaseProps & WeightAdjustMultiProps)
  | (WeightAdjustSheetBaseProps & WeightAdjustSingleProps);

export function WeightAdjustSheet(props: WeightAdjustSheetProps) {
  if (!props.visible) {
    return null;
  }
  if (props.mode === 'multi') {
    return <WeightAdjustMultiSheet {...props} />;
  }
  return <WeightAdjustSingleSheet {...props} />;
}

interface SheetShellProps {
  title: string;
  subtitle: string;
  onRequestClose: () => void;
  primaryLabel: string;
  primaryTestID: string;
  onPrimary: () => void;
  children: React.ReactNode;
}

/**
 * Shared bottom-sheet chrome: scrim, 24px top corners, centered handle, close
 * icon, pinned primary/cancel footer, backdrop tap + requestClose dismissal
 * (Android hardware back / Escape), modal accessibility, and initial focus.
 */
function SheetShell({
  title,
  subtitle,
  onRequestClose,
  primaryLabel,
  primaryTestID,
  onPrimary,
  children,
}: SheetShellProps) {
  const { colors, mode } = useTheme();
  const palette = WEIGHT_ADJUST_SHEET_COLORS[mode];
  const closeButtonRef = useRef<React.ComponentRef<typeof Pressable> | null>(
    null
  );

  useEffect(() => {
    const target = closeButtonRef.current;
    if (!target) {
      return;
    }
    try {
      const focusable = target as unknown as { focus?: () => void };
      if (typeof focusable.focus === 'function') {
        focusable.focus();
      }
      const node = findNodeHandle(target);
      if (
        node != null &&
        typeof AccessibilityInfo.setAccessibilityFocus === 'function'
      ) {
        AccessibilityInfo.setAccessibilityFocus(node);
      }
    } catch {
      // Focus management is best-effort and never blocks opening the sheet.
    }
  }, []);

  // Web keyboard dismissal; native Escape/hardware back flows through Modal's
  // onRequestClose prop above.
  useEffect(() => {
    const globalTarget = globalThis as unknown as {
      addEventListener?: (
        type: string,
        listener: (event: { key?: string; keyCode?: number }) => void
      ) => void;
      removeEventListener?: (
        type: string,
        listener: (event: { key?: string; keyCode?: number }) => void
      ) => void;
    };
    if (typeof globalTarget.addEventListener !== 'function') {
      return;
    }
    const handleKeyDown = (event: { key?: string; keyCode?: number }) => {
      if (event.key === 'Escape' || event.keyCode === 27) {
        onRequestClose();
      }
    };
    globalTarget.addEventListener('keydown', handleKeyDown);
    return () => globalTarget.removeEventListener?.('keydown', handleKeyDown);
  }, [onRequestClose]);

  return (
    <Modal
      testID="weight-adjust-modal"
      visible
      transparent
      animationType="fade"
      onRequestClose={onRequestClose}
    >
      <View style={styles.overlay}>
        <Pressable
          testID="weight-adjust-backdrop"
          accessible={false}
          onPress={onRequestClose}
          style={[styles.backdrop, { backgroundColor: palette.scrim }]}
        />
        <View
          testID="weight-adjust-sheet"
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: palette.surface }]}
        >
          <View
            testID="weight-adjust-handle"
            style={[styles.handle, { backgroundColor: palette.handle }]}
          />
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <AppText
                testID="weight-adjust-title"
                accessibilityRole="header"
                variant="h2"
                color="primary"
                style={styles.title}
              >
                {title}
              </AppText>
              <AppText
                testID="weight-adjust-subtitle"
                variant="body-md"
                color="secondary"
                style={styles.subtitle}
              >
                {subtitle}
              </AppText>
            </View>
            <Pressable
              ref={closeButtonRef}
              testID="weight-adjust-close-button"
              accessibilityRole="button"
              accessibilityLabel={WEIGHT_ADJUST_COPY.closeAccessibilityLabel}
              cancelable={false}
              onPress={onRequestClose}
              style={({ pressed }) => [
                styles.closeButton,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <AppText
                variant="body-lg"
                color="secondary"
                accessibilityElementsHidden
                style={styles.closeGlyph}
              >
                {WEIGHT_ADJUST_COPY.closeGlyph}
              </AppText>
            </Pressable>
          </View>

          {children}

          <View testID="weight-adjust-footer" style={styles.footer}>
            <PrimaryButton
              testID={primaryTestID}
              label={primaryLabel}
              onPress={onPrimary}
            />
            <Pressable
              testID="weight-adjust-cancel-button"
              accessibilityRole="button"
              accessibilityLabel={WEIGHT_ADJUST_COPY.cancel}
              cancelable={false}
              onPress={onRequestClose}
              style={({ pressed }) => [
                styles.cancelButton,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <AppText variant="body-md" color="secondary">
                {WEIGHT_ADJUST_COPY.cancel}
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function StepButton({
  direction,
  onPress,
  disabled,
  accessibilityLabel,
  testID,
  size,
}: {
  direction: 'decrement' | 'increment';
  onPress: () => void;
  disabled: boolean;
  accessibilityLabel: string;
  testID: string;
  size: 'row' | 'hero';
}) {
  const { mode } = useTheme();
  const palette = WEIGHT_ADJUST_SHEET_COLORS[mode];
  const dimension = WEIGHT_ADJUST_STEPPER_SIZE[size];
  const glyph =
    direction === 'decrement'
      ? WEIGHT_ADJUST_COPY.decrementGlyph
      : WEIGHT_ADJUST_COPY.incrementGlyph;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      cancelable={false}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepButton,
        {
          width: dimension,
          height: dimension,
          minWidth: dimension,
          minHeight: dimension,
          borderRadius: size === 'hero' ? 14 : 12,
          backgroundColor: palette.stepperFill,
          borderWidth: 0,
          opacity: disabled ? 0.35 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <AppText
        style={[
          styles.stepGlyph,
          size === 'hero' ? styles.stepGlyphHero : null,
          { color: palette.stepperIcon },
        ]}
      >
        {glyph}
      </AppText>
    </Pressable>
  );
}

function WeightAdjustMultiSheet(
  props: WeightAdjustSheetBaseProps & WeightAdjustMultiProps
) {
  const { colors, mode } = useTheme();
  const palette = WEIGHT_ADJUST_SHEET_COLORS[mode];
  const barWeightKg = props.equipmentConfig.barWeightKg;
  const groups = useMemo(
    () => getReentryWorkoutLiftGroups(props.programId),
    [props.programId]
  );
  const liftIds = useMemo(
    () => groups.flatMap((group) => group.liftIds),
    [groups]
  );
  const baselines = useMemo(() => {
    const result: Partial<Record<LiftId, number>> = {};
    for (const liftId of liftIds) {
      result[liftId] = Math.max(
        getWorkingWeightKg(liftId, props.liftWeights, {
          programId: props.programId,
          barWeightKg,
        }),
        barWeightKg
      );
    }
    return result;
  }, [liftIds, props.liftWeights, barWeightKg]);
  const [drafts, setDrafts] = useState<Partial<Record<LiftId, number>>>(() => {
    const initial: Partial<Record<LiftId, number>> = {};
    for (const liftId of liftIds) {
      initial[liftId] = getReentryLiftSuggestion(liftId, {
        liftWeights: props.liftWeights,
        equipmentConfig: props.equipmentConfig,
        dropPct: props.dropPct,
        programId: props.programId,
      }).suggestedWeightKg;
    }
    return initial;
  });
  const stepsByLift = useMemo(() => {
    const result: Partial<Record<LiftId, number[]>> = {};
    for (const liftId of liftIds) {
      result[liftId] = getAdjustStepsForCurrentWeight(
        props.equipmentConfig,
        baselines[liftId] ?? barWeightKg
      );
    }
    return result;
  }, [liftIds, baselines, props.equipmentConfig, barWeightKg]);

  const adjustDraft = (liftId: LiftId, direction: -1 | 1) => {
    setDrafts((current) => {
      const baseline = baselines[liftId] ?? barWeightKg;
      const currentWeight = current[liftId] ?? baseline;
      const steps = stepsByLift[liftId] ?? [];
      const next = findAdjacentStepWeight(steps, currentWeight, direction);
      if (next === null) {
        return current;
      }
      return { ...current, [liftId]: next };
    });
  };

  const handleSave = () => {
    const weights: WorkingWeightsKg = {};
    for (const liftId of liftIds) {
      weights[liftId] =
        drafts[liftId] ?? baselines[liftId] ?? barWeightKg;
    }
    props.onSave(weights);
    props.onRequestClose();
  };

  return (
    <SheetShell
      title={WEIGHT_ADJUST_COPY.multiTitle}
      subtitle={WEIGHT_ADJUST_COPY.multiSubtitle}
      onRequestClose={props.onRequestClose}
      primaryLabel={WEIGHT_ADJUST_COPY.saveWeights}
      primaryTestID="weight-adjust-save-button"
      onPrimary={handleSave}
    >
      <ScrollView
        testID="weight-adjust-list"
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {groups.map((group) => (
          <View
            key={group.workoutId}
            testID={`weight-adjust-group-${group.workoutId}`}
            style={styles.group}
          >
            <AppText
              testID={`weight-adjust-group-label-${group.workoutId}`}
              variant="body-sm"
              color="muted"
              style={[styles.groupEyebrow, { color: colors.inkMuted }]}
            >
              {formatWorkoutEyebrow(group.workoutId)}
            </AppText>
            {group.liftIds.map((liftId, rowIndex) => {
              const baselineKg = baselines[liftId] ?? barWeightKg;
              const weightKg = drafts[liftId] ?? baselineKg;
              const steps = stepsByLift[liftId] ?? [barWeightKg];
              const liftName = sentenceCaseLiftName(liftId);
              const isDirty =
                Math.abs(weightKg - baselineKg) > WEIGHT_EPSILON;
              const minusDisabled =
                findAdjacentStepWeight(steps, weightKg, -1) === null;
              const plusDisabled =
                findAdjacentStepWeight(steps, weightKg, 1) === null;

              return (
                <View key={liftId}>
                  <View
                    testID={`weight-adjust-row-${liftId}`}
                    style={styles.row}
                  >
                    <View style={styles.rowInfo}>
                      <AppText
                        style={[styles.rowName, { color: colors.inkPrimary }]}
                      >
                        {liftName}
                      </AppText>
                      {isDirty ? (
                        <AppText
                          testID={`weight-adjust-was-${liftId}`}
                          tabular
                          style={[styles.rowWas, { color: colors.inkMuted }]}
                        >
                          {formatWasWeightLabel(baselineKg)}
                        </AppText>
                      ) : null}
                    </View>
                    <View style={styles.rowControls}>
                      <StepButton
                        direction="decrement"
                        size="row"
                        testID={`weight-adjust-minus-${liftId}`}
                        accessibilityLabel={formatDecreaseWeightAccessibilityLabel(
                          liftName
                        )}
                        disabled={minusDisabled}
                        onPress={() => adjustDraft(liftId, -1)}
                      />
                      <AppText
                        testID={`weight-adjust-value-${liftId}`}
                        tabular
                        style={[styles.rowValue, { color: colors.inkPrimary }]}
                      >
                        {formatWeightValueKg(weightKg)}
                      </AppText>
                      <StepButton
                        direction="increment"
                        size="row"
                        testID={`weight-adjust-plus-${liftId}`}
                        accessibilityLabel={formatIncreaseWeightAccessibilityLabel(
                          liftName
                        )}
                        disabled={plusDisabled}
                        onPress={() => adjustDraft(liftId, 1)}
                      />
                    </View>
                  </View>
                  {rowIndex < group.liftIds.length - 1 ? (
                    <View
                      testID={`weight-adjust-divider-${liftId}`}
                      style={[
                        styles.divider,
                        { backgroundColor: palette.hairline },
                      ]}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SheetShell>
  );
}

function WeightAdjustSingleSheet(
  props: WeightAdjustSheetBaseProps & WeightAdjustSingleProps
) {
  const { colors, mode } = useTheme();
  const palette = WEIGHT_ADJUST_SHEET_COLORS[mode];
  const barWeightKg = props.equipmentConfig.barWeightKg;
  const baselineKg = props.baselineKg;
  const [weightKg, setWeightKg] = useState(props.initialWeightKg);

  const steps = useMemo(
    () =>
      getAdjustStepsForCurrentWeight(
        props.equipmentConfig,
        Math.max(baselineKg, props.initialWeightKg)
      ),
    [props.equipmentConfig, baselineKg, props.initialWeightKg]
  );
  const isDirty = Math.abs(weightKg - baselineKg) > WEIGHT_EPSILON;
  const minusDisabled =
    findAdjacentStepWeight(steps, weightKg, -1) === null;
  const plusDisabled = findAdjacentStepWeight(steps, weightKg, 1) === null;

  const preview = useMemo(() => {
    const solved = solvePlateLoading({
      targetWeightKg: weightKg,
      barWeightKg,
      availablePlatesKg: props.equipmentConfig.availablePlatesKg,
      platePairLimits: props.equipmentConfig.platePairLimits,
      currentPlatesPerSideKg: [],
      mode: 'workset',
    });
    const targetPlates = solved.targetPlatesPerSideKg;
    // Render the target stack as settled/unchanged: no loading arrow and no
    // emerald new-plate span bracket in the compact preview.
    const previewPlan: PlateLoadPlan = {
      ...solved,
      currentPlatesPerSideKg: [...targetPlates],
      sharedPrefix: [...targetPlates],
      toRemove: [],
      toAdd: [],
      addPerSideKg: 0,
      removePerSideKg: 0,
      netPerSideKg: 0,
      rounded: false,
      note: null,
      instruction: WEIGHT_ADJUST_COPY.sleevePreviewInstruction,
    };
    return { previewPlan, targetPlates };
  }, [weightKg, barWeightKg, props.equipmentConfig]);

  const isEmptyBar =
    weightKg <= barWeightKg + WEIGHT_EPSILON ||
    preview.targetPlates.length === 0;

  const decrease = () => {
    const next = findAdjacentStepWeight(steps, weightKg, -1);
    if (next !== null) {
      setWeightKg(next);
    }
  };
  const increase = () => {
    const next = findAdjacentStepWeight(steps, weightKg, 1);
    if (next !== null) {
      setWeightKg(next);
    }
  };
  const handleApply = () => {
    props.onApply(weightKg);
    props.onRequestClose();
  };

  return (
    <SheetShell
      title={sentenceCaseLiftName(props.liftId)}
      subtitle={WEIGHT_ADJUST_COPY.singleSubtitle}
      onRequestClose={props.onRequestClose}
      primaryLabel={WEIGHT_ADJUST_COPY.applyWeight}
      primaryTestID="weight-adjust-apply-button"
      onPrimary={handleApply}
    >
      <View style={styles.singleContent}>
        <View testID="weight-adjust-stepper" style={styles.heroStepper}>
          <View testID="weight-adjust-minus-track" style={styles.heroTrack}>
            <StepButton
              direction="decrement"
              size="hero"
              testID="weight-adjust-minus"
              accessibilityLabel={formatDecreaseWeightAccessibilityLabel()}
              disabled={minusDisabled}
              onPress={decrease}
            />
          </View>
          <View
            testID="weight-adjust-readout-track"
            style={styles.heroReadoutTrack}
          >
            <AppText
              testID="weight-adjust-hero-weight"
              tabular
              numberOfLines={1}
              style={[styles.heroWeight, { color: colors.inkPrimary }]}
            >
              {formatWeightValueKg(weightKg)}
            </AppText>
          </View>
          <View testID="weight-adjust-plus-track" style={styles.heroTrack}>
            <StepButton
              direction="increment"
              size="hero"
              testID="weight-adjust-plus"
              accessibilityLabel={formatIncreaseWeightAccessibilityLabel()}
              disabled={plusDisabled}
              onPress={increase}
            />
          </View>
        </View>

        <View testID="weight-adjust-was-row" style={styles.wasRow}>
          <AppText
            testID="weight-adjust-was"
            tabular
            style={[styles.wasText, { color: colors.inkSecondary }]}
          >
            {formatWasWeightLabel(baselineKg)}
          </AppText>
          {isDirty ? (
            <>
              <AppText
                style={[styles.wasText, { color: colors.inkSecondary }]}
              >
                {WEIGHT_ADJUST_COPY.dirtySeparator}
              </AppText>
              <Pressable
                testID="weight-adjust-reset"
                accessibilityRole="button"
                accessibilityLabel={formatResetAccessibilityLabel(baselineKg)}
                cancelable={false}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                onPress={() => setWeightKg(baselineKg)}
                style={({ pressed }) => [
                  styles.resetButton,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <AppText
                  style={[styles.resetText, { color: palette.resetInk }]}
                >
                  {WEIGHT_ADJUST_COPY.reset}
                </AppText>
              </Pressable>
            </>
          ) : null}
        </View>

        <View testID="weight-adjust-sleeve-preview" style={styles.sleevePreview}>
          {isEmptyBar ? (
            <EmptyBarSleeve weightKg={barWeightKg} />
          ) : (
            <BarbellSleeve
              testID="weight-adjust-sleeve"
              plan={preview.previewPlan}
              unchangedCount={preview.targetPlates.length}
            />
          )}
        </View>
        <View
          testID="weight-adjust-sleeve-caption-container"
          style={styles.sleeveCaptionContainer}
        >
          <AppText
            testID="weight-adjust-sleeve-caption"
            tabular
            style={[styles.sleeveCaption, { color: colors.inkSecondary }]}
          >
            {formatEachSideCaption(preview.targetPlates)}
          </AppText>
        </View>

        <AppText
          testID="weight-adjust-note"
          style={[styles.note, { color: colors.inkMuted }]}
        >
          {WEIGHT_ADJUST_COPY.note}
        </AppText>
      </View>
    </SheetShell>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    width: '100%',
    maxHeight: '88%',
    borderTopLeftRadius: WEIGHT_ADJUST_SHEET_RADIUS,
    borderTopRightRadius: WEIGHT_ADJUST_SHEET_RADIUS,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 9999,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 10,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fontFamilies.bold,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  closeButton: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  closeGlyph: {
    fontSize: 22,
    lineHeight: 24,
  },
  list: {
    flexShrink: 1,
  },
  listContent: {
    paddingBottom: 4,
  },
  group: {
    marginBottom: 8,
  },
  groupEyebrow: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  rowWas: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  rowControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowValue: {
    minWidth: 66,
    textAlign: 'center',
    fontFamily: fontFamilies.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  divider: {
    width: '100%',
    height: 1,
  },
  stepButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepGlyph: {
    fontFamily: fontFamilies.bold,
    fontSize: 20,
    lineHeight: 22,
    textAlign: 'center',
  },
  stepGlyphHero: {
    fontSize: 24,
    lineHeight: 26,
  },
  footer: {
    paddingTop: 12,
    gap: 2,
  },
  cancelButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  singleContent: {
    alignItems: 'center',
    paddingBottom: 4,
  },
  heroStepper: {
    width: '100%',
    height: WEIGHT_ADJUST_STEPPER_SIZE.hero,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  heroTrack: {
    width: WEIGHT_ADJUST_STEPPER_SIZE.hero,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroReadoutTrack: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWeight: {
    width: '100%',
    textAlign: 'center',
    fontFamily: fontFamilies.bold,
    fontSize: 32,
    lineHeight: 38,
  },
  wasRow: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  wasText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  resetButton: {
    minHeight: 0,
    paddingVertical: 0,
    paddingHorizontal: 0,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  resetText: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
    textDecorationLine: 'none',
  },
  sleevePreview: {
    width: '100%',
    height: BUMPER_PLATE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 4,
  },
  sleeveCaptionContainer: {
    width: '100%',
    minHeight: 36,
    marginTop: 4,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  sleeveCaption: {
    width: '100%',
    minHeight: 36,
    textAlign: 'center',
    fontFamily: fontFamilies.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  note: {
    marginTop: 8,
    textAlign: 'center',
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
  },
});
