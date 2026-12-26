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
import { PLATE_CHANGE_COLORS } from '../components/PlateChangeStrip';
import { STATUS_PILL_COLORS } from '../components/ui';
import { ACTIVE_SET_COPY, PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatRepsWeight,
  formatSetRoleLabel,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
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
  spacing,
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
    // Explicit 70 kg Squat so the ramp/clearBar sleeve scenarios stay loaded.
    liftWeights: { squat: 70 },
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    completedSets: [],
    restEndsAt: null,
    restCuePlayed: false,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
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
      expect(
        flattenedStyle(screen.getByTestId('active-set-card'))
      ).toMatchObject({ padding: spacing.cardPadding });
      expect(screen.queryByTestId('sleeve-instruction')).toBeNull();
      expect(screen.queryByText(/Keep the .* on the bar/)).toBeNull();

      expect(screen.getByTestId('plate-change-each-side')).toHaveTextContent(
        PLATE_CHANGE_COPY.eachSide
      );
      expect(screen.queryByTestId('plate-change-remove')).toBeNull();
      const addStrip = screen.getByTestId('plate-change-add');
      expect(flattenedStyle(addStrip)).toMatchObject({
        backgroundColor: PLATE_CHANGE_COLORS[theme].addStrip,
        borderWidth: 0,
      });
      expect(
        within(addStrip).getByText(PLATE_CHANGE_COPY.add)
      ).toBeTruthy();
      const addToken = screen.getByTestId('plate-change-add-token-0');
      expect(within(addToken).getByText(formatWeightKg(5))).toBeTruthy();
      expect(flattenedStyle(addToken)).toMatchObject({
        backgroundColor: PLATE_CHANGE_COLORS[theme].addChipFill,
        borderColor: PLATE_CHANGE_COLORS[theme].addChipBorder,
      });
      expect(screen.getByTestId('delta-add-span')).toBeTruthy();
      expect(screen.queryByTestId('delta-badge-add')).toBeNull();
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
    const clearBar = preview.getByTestId('plate-change-clear-bar');
    expect(clearBar).toHaveTextContent(PLATE_CHANGE_COPY.clearBar);
    expect(flattenedStyle(clearBar)).toMatchObject({
      backgroundColor: PLATE_CHANGE_COLORS.dark.removeStrip,
      borderWidth: 0,
    });
    expect(
      preview.getByTestId('plate-change-each-side')
    ).toHaveTextContent(PLATE_CHANGE_COPY.eachSide);
    expect(preview.queryByTestId('plate-change-remove')).toBeNull();
    expect(
      flattenedStyle(preview.getByTestId('plate-change-add'))
    ).toMatchObject({
      backgroundColor: PLATE_CHANGE_COLORS.dark.addStrip,
      borderWidth: 0,
    });
    expect(
      preview.queryAllByTestId(/^plate-change-remove-token-/)
    ).toHaveLength(0);
    expect(
      within(preview.getByTestId('plate-change-add-token-0')).getByText(
        formatWeightKg(25)
      )
    ).toBeTruthy();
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
    expect(
      flattenedStyle(screen.getByTestId('active-set-card'))
    ).toMatchObject({ padding: spacing.cardPadding });
    expect(screen.getByTestId('plate-change-none')).toHaveTextContent(
      PLATE_CHANGE_COPY.noChange
    );
    expect(screen.queryByTestId('plate-change-each-side')).toBeNull();
    expect(screen.queryByTestId('sleeve-instruction')).toBeNull();
    expect(screen.queryByText(/Keep the .* on the bar/)).toBeNull();
    expect(screen.queryByTestId('plate-change-remove')).toBeNull();
    expect(screen.queryByTestId('plate-change-add')).toBeNull();
    expect(screen.queryByTestId('delta-add-arrow')).toBeNull();
    expect(screen.queryByTestId('delta-add-span')).toBeNull();

    const settle = useSessionStore.getState();
    expect(settle.loadedPlatesPerSideKg).toEqual([25]);
    expect(settle.phase).toBe('active');
    expect(screen.getByText(formatRepsWeight(5, 70))).toBeTruthy();
  });
});
