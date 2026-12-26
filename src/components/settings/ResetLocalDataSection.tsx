import React, { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { RESET_LOCAL_DATA_COPY } from '../../copy/settingsCopy';
import { spacing } from '../../theme/tokens';
import { AppText, SurfaceCard } from '../ui';
import { ResetLocalDataSheet } from './ResetLocalDataSheet';

export const RESET_LOCAL_DATA_SECTION_TEST_ID = 'reset-local-data-section';
export const RESET_LOCAL_DATA_CARD_TEST_ID = 'reset-local-data-card';
export const RESET_LOCAL_DATA_ROW_TEST_ID = 'reset-local-data-row';

export interface ResetLocalDataSectionProps {
  onResetComplete?: () => void;
}

/**
 * Quiet Root Settings utility row that opens the Reset local data
 * confirmation sheet. Hidden entirely by the caller when the S4B feature flag
 * is disabled so no wrapper, row, or extra gap is rendered.
 */
export function ResetLocalDataSection({
  onResetComplete,
}: ResetLocalDataSectionProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const rowRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);

  const focusRow = () => {
    const target = rowRef.current;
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
      // Focus restoration is best-effort.
    }
  };

  const handleCloseSheet = () => {
    setSheetOpen(false);
    focusRow();
  };

  const handleResetComplete = () => {
    setSheetOpen(false);
    focusRow();
    onResetComplete?.();
  };

  return (
    <View testID={RESET_LOCAL_DATA_SECTION_TEST_ID}>
      <SurfaceCard
        testID={RESET_LOCAL_DATA_CARD_TEST_ID}
        style={styles.card}
      >
        <Pressable
          ref={rowRef}
          testID={RESET_LOCAL_DATA_ROW_TEST_ID}
          accessibilityRole="button"
          accessibilityLabel={RESET_LOCAL_DATA_COPY.rowAccessibilityLabel}
          cancelable={false}
          onPress={() => setSheetOpen(true)}
          style={({ pressed }) => [
            styles.row,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <AppText
            variant="body-lg"
            color="secondary"
            style={styles.rowLabel}
          >
            {RESET_LOCAL_DATA_COPY.rowLabel}
          </AppText>
        </Pressable>
      </SurfaceCard>
      <ResetLocalDataSheet
        visible={sheetOpen}
        onRequestClose={handleCloseSheet}
        onResetComplete={handleResetComplete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  row: {
    minHeight: 56,
    paddingHorizontal: spacing.cardPadding,
    paddingVertical: 12,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  rowLabel: {
    fontWeight: '600',
  },
});
