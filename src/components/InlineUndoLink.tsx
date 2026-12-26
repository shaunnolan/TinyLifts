import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { AppText } from './ui';

/** Muted emerald Undo ink shared with the existing Re-entry acknowledgement link. */
export const UNDO_LINK_COLORS = {
  light: { undoInk: '#059669' },
  dark: { undoInk: '#34D399' },
} as const;

export const UNDO_LINK_MIN_TOUCH_HEIGHT = 44;

export interface InlineUndoLinkProps {
  /** Copy label from `src/copy/recoveryCopy.ts` (also the accessibility label). */
  label: string;
  onPress: () => void;
  testID: string;
}

/**
 * Quiet persistent inline Undo text link shown for the full lifetime of a
 * recovery-supported phase (never an auto-dismissing toast). Sentence case,
 * tabular numerals, muted emerald ink, no fill/border, and a >= 44px tap target.
 */
export function InlineUndoLink({ label, onPress, testID }: InlineUndoLinkProps) {
  const { mode } = useTheme();
  const palette = UNDO_LINK_COLORS[mode];

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      cancelable={false}
      hitSlop={{ top: 4, bottom: 4, left: 8, right: 8 }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.link,
        { opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <AppText
        variant="body-md"
        tabular
        style={[styles.label, { color: palette.undoInk }]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: UNDO_LINK_MIN_TOUCH_HEIGHT,
    minWidth: UNDO_LINK_MIN_TOUCH_HEIGHT,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  label: {
    fontFamily: fontFamilies.medium,
    textDecorationLine: 'none',
  },
});
