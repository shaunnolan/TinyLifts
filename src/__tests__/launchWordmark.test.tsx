import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  BRAND_WORDMARK_COLORS,
  BRAND_WORDMARK_FONTS,
  BRAND_WORDMARK_TEST_IDS,
} from '../components/BrandWordmark';
import { ACTIVE_SET_COPY, APP_BRAND_COPY } from '../copy/activeSetCopy';
import { formatProgramWorkoutPill } from '../copy/format';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  typography,
} from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function resetLaunch() {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    completedSets: [],
    savedActiveSession: null,
  });
}

async function renderLaunch(theme: 'light' | 'dark' = 'light') {
  resetLaunch();
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    unknown
  >;
}

describe('Launch brand wordmark', () => {
  it('renders the shared brand copy as an accessible header', async () => {
    const { getByRole, getByTestId, getByText } = await renderLaunch();
    const wordmark = getByTestId(BRAND_WORDMARK_TEST_IDS.root);
    const primary = getByTestId(BRAND_WORDMARK_TEST_IDS.primary);
    const accent = getByTestId(BRAND_WORDMARK_TEST_IDS.accent);

    expect(APP_BRAND_COPY.name).toBe(
      `${APP_BRAND_COPY.firstWord} ${APP_BRAND_COPY.secondWord}`
    );
    expect(APP_BRAND_COPY.name).toBe(APP_BRAND_COPY.name.toLowerCase());
    expect(APP_BRAND_COPY.firstWord).toBe(APP_BRAND_COPY.firstWord.toLowerCase());
    expect(APP_BRAND_COPY.secondWord).toBe(
      APP_BRAND_COPY.secondWord.toLowerCase()
    );
    expect(ACTIVE_SET_COPY.appName).toBe(APP_BRAND_COPY.name);
    expect(wordmark.props.accessibilityRole).toBe('header');
    expect(wordmark.props.accessibilityLabel).toBe(APP_BRAND_COPY.name);
    expect(getByRole('header', { name: APP_BRAND_COPY.name })).toBeTruthy();
    expect(getByText(APP_BRAND_COPY.name)).toBeTruthy();
    expect(primary.props.children).toBe(APP_BRAND_COPY.firstWord);
    expect(accent.props.children).toBe(APP_BRAND_COPY.secondWord);
  });

  it('styles tiny in primary ink medium and lifts in bold emerald in light theme', async () => {
    const { getByTestId } = await renderLaunch('light');
    const primaryStyle = flattenedStyle(
      getByTestId(BRAND_WORDMARK_TEST_IDS.primary)
    );
    const accentStyle = flattenedStyle(
      getByTestId(BRAND_WORDMARK_TEST_IDS.accent)
    );

    expect(BRAND_WORDMARK_FONTS.primary).toBe(fontFamilies.medium);
    expect(BRAND_WORDMARK_FONTS.accent).toBe(fontFamilies.bold);
    expect(primaryStyle).toMatchObject({
      fontFamily: fontFamilies.medium,
      color: lightPalette.inkPrimary,
      fontSize: typography.h1.fontSize,
      lineHeight: typography.h1.lineHeight,
    });
    expect(accentStyle).toMatchObject({
      fontFamily: fontFamilies.bold,
      color: BRAND_WORDMARK_COLORS.light.accent,
      fontSize: typography.h1.fontSize,
      lineHeight: typography.h1.lineHeight,
    });
    expect(accentStyle.fontFamily).not.toBe(primaryStyle.fontFamily);
  });

  it('keeps the wordmark legible in dark theme', async () => {
    const { getByTestId } = await renderLaunch('dark');
    const primaryStyle = flattenedStyle(
      getByTestId(BRAND_WORDMARK_TEST_IDS.primary)
    );
    const accentStyle = flattenedStyle(
      getByTestId(BRAND_WORDMARK_TEST_IDS.accent)
    );

    expect(primaryStyle.color).toBe(darkPalette.inkPrimary);
    expect(accentStyle).toMatchObject({
      fontFamily: fontFamilies.bold,
      color: BRAND_WORDMARK_COLORS.dark.accent,
    });
  });

  it('places the wordmark inline with settings and the greeting directly beneath', async () => {
    const { getByTestId, queryByText } = await renderLaunch('light');
    const row = getByTestId('launch-header-top-row');
    const brand = getByTestId('launch-header-brand');
    const greeting = getByTestId('launch-greeting');

    expect(flattenedStyle(row)).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    });
    expect(row.children).toHaveLength(2);
    expect(
      (row.children[0] as { props?: { testID?: string } }).props?.testID
    ).toBe('launch-header-brand');
    expect(
      (row.children[1] as { props?: { testID?: string } }).props?.testID
    ).toBe('settings-entry-button');
    expect(flattenedStyle(brand)).toMatchObject({
      flex: 1,
      minWidth: 0,
    });
    expect(
      (brand.children[0] as { props?: { testID?: string } }).props?.testID
    ).toBe(BRAND_WORDMARK_TEST_IDS.root);
    expect(brand.children[1]).toBe(greeting);
    expect(greeting.props.children).toBe(ACTIVE_SET_COPY.launchSubtitle);
    expect(flattenedStyle(greeting)).toMatchObject({
      color: lightPalette.inkSecondary,
      fontFamily: fontFamilies.regular,
      fontSize: typography['body-md'].fontSize,
      lineHeight: typography['body-md'].lineHeight,
    });
    expect(
      queryByText(formatProgramWorkoutPill('StrongLifts 5x5', 'A'))
    ).toBeNull();
  });
});
