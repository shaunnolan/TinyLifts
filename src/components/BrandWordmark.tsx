import React from 'react';
import { StyleSheet } from 'react-native';
import { APP_BRAND_COPY } from '../copy/activeSetCopy';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { AppText } from './ui';

/** Emerald ink matching the splash logo wordmark. */
export const BRAND_WORDMARK_COLORS = {
  light: { accent: '#059669' },
  dark: { accent: '#34D399' },
} as const;

export const BRAND_WORDMARK_FONTS = {
  primary: fontFamilies.medium,
  accent: fontFamilies.bold,
} as const;

export const BRAND_WORDMARK_TEST_IDS = {
  root: 'launch-wordmark',
  primary: 'launch-wordmark-primary',
  accent: 'launch-wordmark-accent',
} as const;

/**
 * Launch-only text wordmark matching the logo lettering minus the weight-bar
 * icon: lowercase "tiny" in primary ink medium weight and "lifts" in bold
 * emerald.
 */
export function BrandWordmark() {
  const { mode, colors } = useTheme();

  return (
    <AppText
      variant="h1"
      testID={BRAND_WORDMARK_TEST_IDS.root}
      accessibilityRole="header"
      accessibilityLabel={APP_BRAND_COPY.name}
      style={styles.wordmark}
    >
      <AppText
        variant="h1"
        testID={BRAND_WORDMARK_TEST_IDS.primary}
        style={[styles.primary, { color: colors.inkPrimary }]}
      >
        {APP_BRAND_COPY.firstWord}
      </AppText>
      {' '}
      <AppText
        variant="h1"
        testID={BRAND_WORDMARK_TEST_IDS.accent}
        style={[
          styles.accent,
          { color: BRAND_WORDMARK_COLORS[mode].accent },
        ]}
      >
        {APP_BRAND_COPY.secondWord}
      </AppText>
    </AppText>
  );
}

const styles = StyleSheet.create({
  wordmark: {
    alignSelf: 'flex-start',
  },
  primary: {
    fontFamily: BRAND_WORDMARK_FONTS.primary,
  },
  accent: {
    fontFamily: BRAND_WORDMARK_FONTS.accent,
  },
});
