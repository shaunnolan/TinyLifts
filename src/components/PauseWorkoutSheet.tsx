import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { PAUSE_WORKOUT_COPY } from '../copy/recoveryCopy';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, radii, touchTargets } from '../theme/tokens';
import { AppText } from './ui';
import {
  WEIGHT_ADJUST_SHEET_COLORS,
  WEIGHT_ADJUST_SHEET_RADIUS,
} from './WeightAdjustSheet';

/** Shared bottom-sheet chrome tokens (matches `WeightAdjustSheet`). */
export const PAUSE_WORKOUT_SHEET_RADIUS = WEIGHT_ADJUST_SHEET_RADIUS;
export const PAUSE_WORKOUT_SHEET_COLORS = WEIGHT_ADJUST_SHEET_COLORS;

export interface PauseWorkoutSheetProps {
  visible: boolean;
  /**
   * Keep lifting semantics: called by the primary action, backdrop tap,
   * Escape, and Android hardware back. Closing the sheet leaves the timer
   * running undisturbed from its wall-clock end timestamp.
   */
  onRequestClose: () => void;
  /** Persists the active session as-is, cancels pending cues, returns to Launch. */
  onSaveAndLeave: () => void;
  /** Clears active session/cues/undo without recording history or rotation. */
  onDiscard: () => void;
}

/**
 * Calm Android-back interception sheet shared by Screens 2-4 (Active Set with
 * >= 1 logged set, Pre-work Set Breather, Exercise Transition Rest Card,
 * Rest Timer, Station Shift). Reuses `WeightAdjustSheet` chrome tokens:
 * dimmed scrim, 24px rounded top corners, centered drag handle, modal
 * accessibility, focus management, and backdrop/Escape/hardware-back dismissal
 * behaving as Keep lifting. Includes a lightweight in-sheet discard confirm.
 */
export function PauseWorkoutSheet({
  visible,
  onRequestClose,
  onSaveAndLeave,
  onDiscard,
}: PauseWorkoutSheetProps) {
  const { colors, mode } = useTheme();
  const palette = PAUSE_WORKOUT_SHEET_COLORS[mode];
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const primaryRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const confirmKeepRef = useRef<React.ComponentRef<typeof Pressable> | null>(
    null
  );

  useEffect(() => {
    if (!visible) {
      setConfirmingDiscard(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const target = confirmingDiscard
      ? confirmKeepRef.current
      : primaryRef.current;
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
  }, [visible, confirmingDiscard]);

  // Web keyboard dismissal; native Escape/hardware back flows through Modal's
  // onRequestClose prop.
  useEffect(() => {
    if (!visible) {
      return undefined;
    }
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
  }, [visible, onRequestClose]);

  if (!visible) {
    return null;
  }

  const handleKeepLifting = () => {
    setConfirmingDiscard(false);
    onRequestClose();
  };

  const handleSaveAndLeave = () => {
    setConfirmingDiscard(false);
    onSaveAndLeave();
  };

  const handleConfirmDiscard = () => {
    setConfirmingDiscard(false);
    onDiscard();
  };

  return (
    <Modal
      testID="pause-workout-modal"
      visible
      transparent
      animationType="fade"
      onRequestClose={handleKeepLifting}
    >
      <View style={styles.overlay}>
        <Pressable
          testID="pause-workout-backdrop"
          accessible={false}
          onPress={handleKeepLifting}
          style={[styles.backdrop, { backgroundColor: palette.scrim }]}
        />
        <View
          testID="pause-workout-sheet"
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: palette.surface }]}
        >
          <View
            testID="pause-workout-handle"
            style={[styles.handle, { backgroundColor: palette.handle }]}
          />
          <AppText
            testID="pause-workout-title"
            accessibilityRole="header"
            variant="h2"
            color="primary"
            style={styles.title}
          >
            {confirmingDiscard
              ? PAUSE_WORKOUT_COPY.discardConfirmTitle
              : PAUSE_WORKOUT_COPY.title}
          </AppText>

          {confirmingDiscard ? (
            <View testID="pause-workout-confirm-actions" style={styles.actions}>
              <Pressable
                ref={confirmKeepRef}
                testID="pause-confirm-keep-lifting-button"
                accessibilityRole="button"
                accessibilityLabel={
                  PAUSE_WORKOUT_COPY.discardConfirmKeepLifting
                }
                cancelable={false}
                onPress={handleKeepLifting}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <AppText variant="body-lg" color="primary">
                  {PAUSE_WORKOUT_COPY.discardConfirmKeepLifting}
                </AppText>
              </Pressable>
              <Pressable
                testID="pause-confirm-discard-button"
                accessibilityRole="button"
                accessibilityLabel={PAUSE_WORKOUT_COPY.discardConfirmAction}
                cancelable={false}
                onPress={handleConfirmDiscard}
                style={({ pressed }) => [
                  styles.destructiveTextButton,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <AppText
                  variant="body-md"
                  style={[
                    styles.destructiveText,
                    { color: colors.destructive },
                  ]}
                >
                  {PAUSE_WORKOUT_COPY.discardConfirmAction}
                </AppText>
              </Pressable>
            </View>
          ) : (
            <View testID="pause-workout-actions" style={styles.actions}>
              <Pressable
                ref={primaryRef}
                testID="pause-keep-lifting-button"
                accessibilityRole="button"
                accessibilityLabel={PAUSE_WORKOUT_COPY.keepLifting}
                cancelable={false}
                onPress={handleKeepLifting}
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: colors.accentPrimary,
                    opacity: pressed ? 0.9 : 1,
                  },
                ]}
              >
                <AppText variant="body-lg" color="onAccent">
                  {PAUSE_WORKOUT_COPY.keepLifting}
                </AppText>
              </Pressable>
              <Pressable
                testID="pause-save-leave-button"
                accessibilityRole="button"
                accessibilityLabel={PAUSE_WORKOUT_COPY.saveAndLeave}
                cancelable={false}
                onPress={handleSaveAndLeave}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <AppText variant="body-lg" color="secondary">
                  {PAUSE_WORKOUT_COPY.saveAndLeave}
                </AppText>
              </Pressable>
              <Pressable
                testID="pause-discard-button"
                accessibilityRole="button"
                accessibilityLabel={PAUSE_WORKOUT_COPY.discardWorkout}
                cancelable={false}
                onPress={() => setConfirmingDiscard(true)}
                style={({ pressed }) => [
                  styles.destructiveTextButton,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <AppText
                  variant="body-md"
                  style={[
                    styles.destructiveText,
                    { color: colors.destructive },
                  ]}
                >
                  {PAUSE_WORKOUT_COPY.discardWorkout}
                </AppText>
              </Pressable>
            </View>
          )}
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
    borderTopLeftRadius: PAUSE_WORKOUT_SHEET_RADIUS,
    borderTopRightRadius: PAUSE_WORKOUT_SHEET_RADIUS,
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
  title: {
    fontFamily: fontFamilies.bold,
    marginBottom: 12,
  },
  actions: {
    gap: 8,
    paddingTop: 2,
  },
  primaryButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  destructiveTextButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  destructiveText: {
    fontFamily: fontFamilies.medium,
    textDecorationLine: 'none',
  },
});
