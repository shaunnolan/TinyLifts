import React from 'react';
import { StyleSheet } from 'react-native';
import {
  act,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { DELTA_BADGE_COLORS } from '../components/BarbellSleeve';
import { STATUS_PILL_COLORS } from '../components/ui';
import { ACTIVE_SET_COPY } from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatAddPerSide,
  formatRepsWeight,
  formatSetRoleLabel,
} from '../copy/format';
import { LIFT_NAMES } from '../program/programEngine';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  typography,
} from '../theme/tokens';

const warmupSetOne = {
  role: 'warmup' as const,
  ordinal: 1,
  totalInRole: 4,
};

const workSetOne = {
  role: 'work' as const,
  ordinal: 1,
  totalInRole: 1,
};

async function renderScreen(
  theme: 'light' | 'dark' = 'light',
  width = 390
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function resetStore(overrides: Record<string, unknown> = {}) {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'low',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 0,
    completedSets: [],
    restEndsAt: null,
    restCuePlayed: false,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

async function skipBreather() {
  await act(async () => {
    useSessionStore.getState().skipBreather();
  });
}

describe('Active set card polish', () => {
  beforeEach(() => {
    resetStore();
    jest.clearAllMocks();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'uses borderless passive pills and quiet cues in %s at %spx',
    async (theme, width) => {
      const screen = await renderScreen(theme, width);
      const palette = theme === 'light' ? lightPalette : darkPalette;
      await fireEvent.press(screen.getByTestId('start-empty-bar-button'));

      const expectedLabel = formatSetRoleLabel(warmupSetOne);
      expect(expectedLabel).toBe('Warm-up • Set 1 of 4');
      expect(
        formatActiveSetPill(LIFT_NAMES.squat, warmupSetOne)
      ).toBe(expectedLabel);
      expect(screen.getByText(expectedLabel)).toBeTruthy();
      expect(screen.queryByText(/Squat • Warm-up/)).toBeNull();

      const pill = screen.getByTestId('active-set-status-pill');
      expect(flattenedStyle(pill)).toMatchObject({
        backgroundColor: STATUS_PILL_COLORS[theme].passive.backgroundColor,
        borderWidth: 0,
        borderRadius: 9999,
        paddingHorizontal: 10,
        paddingVertical: 3,
      });
      const pillText = within(pill).getByText(expectedLabel);
      expect(flattenedStyle(pillText)).toMatchObject({
        color: STATUS_PILL_COLORS[theme].passive.color,
        fontSize: typography['body-sm'].fontSize,
        fontFamily: fontFamilies.medium,
        fontVariant: ['tabular-nums'],
      });

      const cue = screen.getByTestId('warmup-set-cue');
      expect(cue).toHaveTextContent(ACTIVE_SET_COPY.warmupCue);
      expect(flattenedStyle(cue)).toMatchObject({
        color: palette.inkSecondary,
        fontSize: 13,
        lineHeight: 18,
      });
      expect(screen.queryByText(/Target:/)).toBeNull();

      const addBadge = screen.getByTestId('delta-badge-add');
      expect(flattenedStyle(addBadge)).toMatchObject({
        backgroundColor: DELTA_BADGE_COLORS[theme].backgroundColor,
        borderWidth: 0,
      });
      const addText = within(addBadge).getByText(formatAddPerSide(5));
      expect(flattenedStyle(addText)).toMatchObject({
        color: DELTA_BADGE_COLORS[theme].color,
        fontSize: typography['body-sm'].fontSize,
        fontFamily: fontFamilies.semibold,
        fontVariant: ['tabular-nums'],
      });
      expect(screen.getByTestId('delta-add-arrow')).toBeTruthy();
    }
  );

  it('uses a borderless mint work-set pill with no echoed rep target', async () => {
    const screen = await renderScreen('dark');
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    for (let ordinal = 0; ordinal < 4; ordinal += 1) {
      await fireEvent.press(screen.getByTestId('done-reps-button'));
    }

    const preview = within(screen.getByTestId('breather-delta-preview'));
    for (const testID of ['delta-badge-remove', 'delta-badge-add']) {
      expect(flattenedStyle(preview.getByTestId(testID))).toMatchObject({
        backgroundColor: DELTA_BADGE_COLORS.dark.backgroundColor,
        borderWidth: 0,
      });
    }
    await skipBreather();

    const expectedLabel = formatSetRoleLabel(workSetOne);
    expect(expectedLabel).toBe('Work set • Set 1 of 1');
    expect(screen.getByText(expectedLabel)).toBeTruthy();
    const pill = screen.getByTestId('active-set-status-pill');
    expect(flattenedStyle(pill)).toMatchObject({
      backgroundColor: STATUS_PILL_COLORS.dark.work.backgroundColor,
      borderWidth: 0,
    });
    expect(flattenedStyle(pill).borderColor).toBeUndefined();
    const pillText = within(pill).getByText(expectedLabel);
    expect(flattenedStyle(pillText)).toMatchObject({
      color: STATUS_PILL_COLORS.dark.work.color,
      fontVariant: ['tabular-nums'],
    });
    expect(screen.queryByTestId('warmup-set-cue')).toBeNull();
    expect(screen.queryByText(/Target:/)).toBeNull();
    expect(screen.queryByTestId('delta-badges')).toBeNull();

    const settle = useSessionStore.getState();
    expect(settle.loadedPlatesPerSideKg).toEqual([25]);
    expect(settle.phase).toBe('active');
    expect(screen.getByText(formatRepsWeight(5, 70))).toBeTruthy();
  });
});
