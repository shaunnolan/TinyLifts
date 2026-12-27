import React, { useEffect, useMemo, useRef } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatWorkoutLabel } from '../copy/format';
import {
  TODAY_WORKOUT_COPY,
  formatTodayWorkoutProgramContext,
  formatTodayWorkoutTargetLine,
} from '../copy/todayWorkoutCopy';
import { buildTodayWorkoutOverview } from '../program/todayWorkoutOverview';
import { BATTERY_META } from '../program/programEngine';
import { useSessionStore } from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
  touchTargets,
} from '../theme/tokens';
import { BatteryCellIcon } from './BatterySelector';
import { MaintenanceCue } from './MaintenanceCue';
import {
  WEIGHT_ADJUST_SHEET_COLORS,
  WEIGHT_ADJUST_SHEET_RADIUS,
} from './WeightAdjustSheet';
import { AppText, STATUS_PILL_COLORS } from './ui';

export const TODAY_WORKOUT_SHEET_RADIUS = WEIGHT_ADJUST_SHEET_RADIUS;
export const TODAY_WORKOUT_SHEET_COLORS = WEIGHT_ADJUST_SHEET_COLORS;

export const TODAY_WORKOUT_TEST_IDS = {
  modal: 'today-workout-modal',
  backdrop: 'today-workout-backdrop',
  sheet: 'today-workout-sheet',
  handle: 'today-workout-handle',
  title: 'today-workout-title',
  closeIcon: 'today-workout-close-icon',
  contextRow: 'today-workout-context-row',
  batteryPill: 'today-workout-battery-pill',
  programLabel: 'today-workout-program-label',
  maintenanceCue: 'today-workout-maintenance-cue',
  card: 'today-workout-card',
  cardTitle: 'today-workout-card-title',
  readOnlyNote: 'today-workout-readonly-note',
  footer: 'today-workout-footer',
  closeButton: 'today-workout-close-button',
} as const;

export interface TodayWorkoutSheetProps {
  visible: boolean;
  onRequestClose: () => void;
}

export function TodayWorkoutSheet(props: TodayWorkoutSheetProps) {
  if (!props.visible) {
    return null;
  }
  return <TodayWorkoutSheetContent {...props} />;
}

function TodayWorkoutSheetContent({ onRequestClose }: TodayWorkoutSheetProps) {
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const palette = TODAY_WORKOUT_SHEET_COLORS[mode];
  const closeButtonRef = useRef<React.ComponentRef<typeof Pressable> | null>(
    null
  );
  const { programId, workoutId, battery, liftWeights, equipmentConfig } =
    useSessionStore();
  const overview = useMemo(
    () =>
      buildTodayWorkoutOverview({
        programId,
        workoutId,
        battery,
        liftWeights,
        equipmentConfig,
      }),
    [programId, workoutId, battery, liftWeights, equipmentConfig]
  );
  const batteryMeta = BATTERY_META[battery];
  const pillColors = STATUS_PILL_COLORS[mode].passive;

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
  // onRequestClose prop.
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
      return undefined;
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
      testID={TODAY_WORKOUT_TEST_IDS.modal}
      visible
      transparent
      animationType="fade"
      onRequestClose={onRequestClose}
    >
      <View style={styles.overlay}>
        <Pressable
          testID={TODAY_WORKOUT_TEST_IDS.backdrop}
          accessible={false}
          onPress={onRequestClose}
          style={[styles.backdrop, { backgroundColor: palette.scrim }]}
        />
        <View
          testID={TODAY_WORKOUT_TEST_IDS.sheet}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: palette.surface }]}
        >
          <View
            testID={TODAY_WORKOUT_TEST_IDS.handle}
            style={[styles.handle, { backgroundColor: palette.handle }]}
          />
          <View style={styles.headerRow}>
            <AppText
              testID={TODAY_WORKOUT_TEST_IDS.title}
              accessibilityRole="header"
              variant="h2"
              color="primary"
              style={styles.title}
            >
              {TODAY_WORKOUT_COPY.title}
            </AppText>
            <Pressable
              ref={closeButtonRef}
              testID={TODAY_WORKOUT_TEST_IDS.closeIcon}
              accessibilityRole="button"
              accessibilityLabel={TODAY_WORKOUT_COPY.closeAccessibilityLabel}
              cancelable={false}
              onPress={onRequestClose}
              style={({ pressed }) => [
                styles.closeIconButton,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <AppText
                variant="body-lg"
                color="secondary"
                accessibilityElementsHidden
                style={styles.closeGlyph}
              >
                {TODAY_WORKOUT_COPY.closeGlyph}
              </AppText>
            </Pressable>
          </View>

          <ScrollView
            testID="today-workout-scroll"
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            <View
              testID={TODAY_WORKOUT_TEST_IDS.contextRow}
              style={styles.contextRow}
            >
              <View
                testID={TODAY_WORKOUT_TEST_IDS.batteryPill}
                style={[
                  styles.batteryPill,
                  { backgroundColor: pillColors.backgroundColor },
                ]}
              >
                <BatteryCellIcon
                  filled={batteryMeta.segments}
                  color={pillColors.color}
                  emptyColor={colors.border}
                />
                <AppText
                  style={[
                    styles.batteryPillLabel,
                    { color: pillColors.color },
                  ]}
                >
                  {batteryMeta.label}
                </AppText>
              </View>
              <AppText
                testID={TODAY_WORKOUT_TEST_IDS.programLabel}
                color="secondary"
                style={[styles.programLabel, { color: colors.inkSecondary }]}
              >
                {formatTodayWorkoutProgramContext(
                  overview.programName,
                  battery
                )}
              </AppText>
            </View>

            {battery !== 'full' ? (
              <MaintenanceCue
                batteryMode={battery}
                testID={TODAY_WORKOUT_TEST_IDS.maintenanceCue}
              />
            ) : null}

            <View
              testID={TODAY_WORKOUT_TEST_IDS.card}
              style={[
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <AppText
                testID={TODAY_WORKOUT_TEST_IDS.cardTitle}
                color="primary"
                style={[styles.cardTitle, { color: colors.inkPrimary }]}
              >
                {formatWorkoutLabel(workoutId)}
              </AppText>
              {overview.rows.map((row, rowIndex) => (
                <View key={row.liftId}>
                  {rowIndex > 0 ? (
                    <View
                      testID={`today-workout-divider-${row.liftId}`}
                      style={[
                        styles.divider,
                        { backgroundColor: colors.divider },
                      ]}
                    />
                  ) : null}
                  <View
                    testID={`today-workout-row-${row.liftId}`}
                    style={styles.row}
                  >
                    <View style={styles.rowLeft}>
                      <AppText
                        testID={`today-workout-row-name-${row.liftId}`}
                        color="primary"
                        style={[
                          styles.rowName,
                          { color: colors.inkPrimary },
                        ]}
                      >
                        {row.liftName}
                      </AppText>
                      {row.exceptions.map((line, exceptionIndex) => (
                        <AppText
                          key={`${row.liftId}-exception-${exceptionIndex}`}
                          testID={`today-workout-exception-${row.liftId}-${exceptionIndex}`}
                          variant="caption"
                          color="secondary"
                          style={[
                            styles.rowException,
                            { color: colors.inkSecondary },
                          ]}
                        >
                          {line}
                        </AppText>
                      ))}
                    </View>
                    <AppText
                      testID={`today-workout-target-${row.liftId}`}
                      color="primary"
                      tabular
                      numberOfLines={1}
                      style={[styles.rowTarget, { color: colors.inkPrimary }]}
                    >
                      {formatTodayWorkoutTargetLine(
                        row.sets,
                        row.reps,
                        row.targetWeightKg
                      )}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>

            <AppText
              testID={TODAY_WORKOUT_TEST_IDS.readOnlyNote}
              color="secondary"
              style={[styles.readOnlyNote, { color: colors.inkSecondary }]}
            >
              {TODAY_WORKOUT_COPY.readOnlyNote}
            </AppText>
          </ScrollView>

          <View
            testID={TODAY_WORKOUT_TEST_IDS.footer}
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, spacing.outerMargin) },
            ]}
          >
            <Pressable
              testID={TODAY_WORKOUT_TEST_IDS.closeButton}
              accessibilityRole="button"
              accessibilityLabel={TODAY_WORKOUT_COPY.close}
              cancelable={false}
              onPress={onRequestClose}
              style={({ pressed }) => [
                styles.closeButton,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <AppText variant="body-lg" color="primary">
                {TODAY_WORKOUT_COPY.close}
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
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
    borderTopLeftRadius: TODAY_WORKOUT_SHEET_RADIUS,
    borderTopRightRadius: TODAY_WORKOUT_SHEET_RADIUS,
    paddingHorizontal: 16,
    paddingTop: 10,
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
  title: {
    flex: 1,
    fontFamily: fontFamilies.bold,
  },
  closeIconButton: {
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
  body: {
    flexShrink: 1,
  },
  bodyContent: {
    gap: spacing.sectionGap,
    paddingBottom: 8,
  },
  contextRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  batteryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 9999,
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  batteryPillLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  programLabel: {
    flexShrink: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    width: '100%',
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.cardPadding,
  },
  cardTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 4,
  },
  divider: {
    width: '100%',
    height: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  rowLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
    lineHeight: 20,
  },
  rowException: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  rowTarget: {
    flexShrink: 0,
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
    lineHeight: 20,
    textAlign: 'right',
  },
  readOnlyNote: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    paddingTop: 12,
  },
  closeButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
