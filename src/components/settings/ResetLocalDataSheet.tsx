import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { RESET_LOCAL_DATA_COPY } from '../../copy/settingsCopy';
import { resetLocalData } from '../../store/resetLocalData';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  touchTargets,
} from '../../theme/tokens';
import {
  WEIGHT_ADJUST_SHEET_COLORS,
  WEIGHT_ADJUST_SHEET_RADIUS,
} from '../WeightAdjustSheet';
import { AppText } from '../ui';

export const RESET_LOCAL_DATA_SHEET_RADIUS = WEIGHT_ADJUST_SHEET_RADIUS;

export const RESET_LOCAL_DATA_SHEET_COLORS = {
  light: {
    ...WEIGHT_ADJUST_SHEET_COLORS.light,
    destructive: '#EF4444',
  },
  dark: {
    ...WEIGHT_ADJUST_SHEET_COLORS.dark,
    destructive: '#EF4444',
  },
} as const;

export const RESET_LOCAL_DATA_TEST_IDS = {
  modal: 'reset-local-data-modal',
  backdrop: 'reset-local-data-backdrop',
  sheet: 'reset-local-data-sheet',
  handle: 'reset-local-data-handle',
  title: 'reset-local-data-title',
  body: 'reset-local-data-body',
  closeButton: 'reset-local-data-close-button',
  footer: 'reset-local-data-footer',
  cancelButton: 'reset-local-data-cancel-button',
  confirmButton: 'reset-local-data-confirm-button',
} as const;

export interface ResetLocalDataSheetProps {
  visible: boolean;
  onRequestClose: () => void;
  onResetComplete?: () => void;
}

/**
 * Confirmation bottom sheet for Reset local data. Matches WeightAdjustSheet
 * chrome/tokens: dim scrim, 24px top corners, drag handle, Light #FFFFFF /
 * Dark #1B232C surface, modal accessibility, Escape/backdrop/hardware-back
 * dismissal, and initial focus on the close control. Cancel carries primary
 * visual weight; Reset data is a restrained destructive outline action.
 */
export function ResetLocalDataSheet(props: ResetLocalDataSheetProps) {
  if (!props.visible) {
    return null;
  }
  return <ResetLocalDataSheetContent {...props} />;
}

function ResetLocalDataSheetContent({
  onRequestClose,
  onResetComplete,
}: ResetLocalDataSheetProps) {
  const { colors, mode } = useTheme();
  const palette = RESET_LOCAL_DATA_SHEET_COLORS[mode];
  const closeButtonRef = useRef<React.ComponentRef<typeof Pressable> | null>(
    null
  );
  const resetLockRef = useRef(false);
  const [isResetting, setIsResetting] = useState(false);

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
  // onRequestClose prop below.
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
        if (resetLockRef.current) {
          return;
        }
        onRequestClose();
      }
    };
    globalTarget.addEventListener('keydown', handleKeyDown);
    return () => globalTarget.removeEventListener?.('keydown', handleKeyDown);
  }, [onRequestClose]);

  const requestClose = () => {
    if (resetLockRef.current) {
      return;
    }
    onRequestClose();
  };

  const handleConfirm = () => {
    if (resetLockRef.current) {
      return;
    }
    resetLockRef.current = true;
    setIsResetting(true);
    void (async () => {
      try {
        await resetLocalData();
        onResetComplete?.();
      } catch {
        resetLockRef.current = false;
        setIsResetting(false);
      }
    })();
  };

  return (
    <Modal
      testID={RESET_LOCAL_DATA_TEST_IDS.modal}
      visible
      transparent
      animationType="fade"
      onRequestClose={requestClose}
    >
      <View style={styles.overlay}>
        <Pressable
          testID={RESET_LOCAL_DATA_TEST_IDS.backdrop}
          accessible={false}
          disabled={isResetting}
          onPress={requestClose}
          style={[styles.backdrop, { backgroundColor: palette.scrim }]}
        />
        <View
          testID={RESET_LOCAL_DATA_TEST_IDS.sheet}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: palette.surface }]}
        >
          <View
            testID={RESET_LOCAL_DATA_TEST_IDS.handle}
            style={[styles.handle, { backgroundColor: palette.handle }]}
          />
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <AppText
                testID={RESET_LOCAL_DATA_TEST_IDS.title}
                accessibilityRole="header"
                variant="h2"
                color="primary"
                style={styles.title}
              >
                {RESET_LOCAL_DATA_COPY.title}
              </AppText>
              <AppText
                testID={RESET_LOCAL_DATA_TEST_IDS.body}
                variant="body-md"
                color="secondary"
                style={styles.body}
              >
                {RESET_LOCAL_DATA_COPY.body}
              </AppText>
            </View>
            <Pressable
              ref={closeButtonRef}
              testID={RESET_LOCAL_DATA_TEST_IDS.closeButton}
              accessibilityRole="button"
              accessibilityLabel={
                RESET_LOCAL_DATA_COPY.closeAccessibilityLabel
              }
              accessibilityState={{ disabled: isResetting }}
              disabled={isResetting}
              cancelable={false}
              onPress={requestClose}
              style={({ pressed }) => [
                styles.closeButton,
                {
                  opacity: isResetting ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <AppText
                variant="body-lg"
                color="secondary"
                accessibilityElementsHidden
                style={styles.closeGlyph}
              >
                {RESET_LOCAL_DATA_COPY.closeGlyph}
              </AppText>
            </Pressable>
          </View>

          <View testID={RESET_LOCAL_DATA_TEST_IDS.footer} style={styles.footer}>
            <Pressable
              testID={RESET_LOCAL_DATA_TEST_IDS.cancelButton}
              accessibilityRole="button"
              accessibilityLabel={RESET_LOCAL_DATA_COPY.cancel}
              accessibilityState={{ disabled: isResetting }}
              disabled={isResetting}
              cancelable={false}
              onPress={requestClose}
              style={({ pressed }) => [
                styles.cancelButton,
                {
                  backgroundColor: colors.accentPrimary,
                  opacity: isResetting ? 0.5 : pressed ? 0.9 : 1,
                },
              ]}
            >
              <AppText
                variant="body-lg"
                color="onAccent"
                style={styles.cancelLabel}
              >
                {RESET_LOCAL_DATA_COPY.cancel}
              </AppText>
            </Pressable>
            <Pressable
              testID={RESET_LOCAL_DATA_TEST_IDS.confirmButton}
              accessibilityRole="button"
              accessibilityLabel={RESET_LOCAL_DATA_COPY.confirm}
              accessibilityState={{
                disabled: isResetting,
                busy: isResetting,
              }}
              disabled={isResetting}
              cancelable={false}
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.confirmButton,
                {
                  borderColor: palette.destructive,
                  opacity: isResetting ? 0.5 : pressed ? 0.75 : 1,
                },
              ]}
            >
              <AppText
                variant="body-lg"
                style={[styles.confirmLabel, { color: palette.destructive }]}
              >
                {RESET_LOCAL_DATA_COPY.confirm}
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
    borderTopLeftRadius: RESET_LOCAL_DATA_SHEET_RADIUS,
    borderTopRightRadius: RESET_LOCAL_DATA_SHEET_RADIUS,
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
    gap: 4,
  },
  title: {
    fontFamily: fontFamilies.bold,
  },
  body: {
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
  footer: {
    paddingTop: 12,
    gap: 8,
  },
  cancelButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  cancelLabel: {
    fontFamily: fontFamilies.semibold,
  },
  confirmButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
  },
  confirmLabel: {
    fontFamily: fontFamilies.semibold,
  },
});
