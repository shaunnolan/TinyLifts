import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies } from '../../theme/tokens';
import { AppText } from '../ui';

export interface AffirmationBannerProps {
  affirmation: string;
  testID?: string;
}

/**
 * Soft green checkmark banner shown directly beneath the page title. The
 * checkmark and affirmation are separate text nodes so the affirmation stays
 * findable as its own string, and the text column wraps without shifting the
 * checkmark.
 */
export function AffirmationBanner({
  affirmation,
  testID = 'affirmation-banner',
}: AffirmationBannerProps) {
  const { mode, colors } = useTheme();

  const borderColor =
    mode === 'light' ? '#A7F3D0' : colors.selectedBorder;
  const textColor = mode === 'light' ? '#065F46' : '#A7F3D0';

  return (
    <View
      testID={testID}
      style={[
        styles.banner,
        {
          backgroundColor: colors.selectedTint,
          borderColor,
        },
      ]}
    >
      <AppText
        testID="affirmation-checkmark"
        variant="body-sm"
        style={[styles.text, styles.checkmark, { color: textColor }]}
      >
        {SESSION_COMPLETE_COPY.checkmark}
      </AppText>
      <AppText
        testID="affirmation-text"
        variant="body-sm"
        style={[styles.text, styles.affirmation, { color: textColor }]}
      >
        {affirmation}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  text: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  checkmark: {
    flexShrink: 0,
  },
  affirmation: {
    flex: 1,
  },
});
