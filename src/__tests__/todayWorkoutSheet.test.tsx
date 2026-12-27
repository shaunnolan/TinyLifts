import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  TODAY_WORKOUT_SHEET_COLORS,
  TODAY_WORKOUT_SHEET_RADIUS,
  TODAY_WORKOUT_TEST_IDS,
} from '../components/TodayWorkoutSheet';
import {
  TODAY_WORKOUT_COPY,
  TODAY_WORKOUT_POLICY,
  allTodayWorkoutCopy,
  formatTodayWorkoutProgramContext,
  formatTodayWorkoutTargetLine,
} from '../copy/todayWorkoutCopy';
import {
  findDateSuppressionViolations,
} from '../copy/dateSuppressionPolicy';
import { sentenceCaseLiftName } from '../copy/format';
import { formatRoundedWeightNote } from '../copy/format';
import {
  STATION_SHIFT_POLICY,
} from '../copy/stationShiftCopy';
import { getMaintenanceCue } from '../copy/progressionCopy';
import {
  buildTodayWorkoutOverview,
} from '../program/todayWorkoutOverview';
import {
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import { useSessionStore } from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  touchTargets,
  typography,
} from '../theme/tokens';
import { STATUS_PILL_COLORS } from '../components/ui';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const baseWeights = {
  squat: 70,
  'bench-press': 50,
  'barbell-row': 45,
  'overhead-press': 40,
  deadlift: 85,
} as const;

async function renderLaunch(
  theme: 'light' | 'dark' = 'light',
  width = 390
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        ...initialMetrics,
        frame: { ...initialMetrics.frame, width },
      }}
    >
      <ThemeProvider initialPreference={theme}>
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function setEquipment(equipment: EquipmentSettings) {
  useSettingsStore.setState({
    theme: 'system',
    feedback: 'sound_and_haptics',
    equipment,
    hydrated: true,
  });
  useSessionStore.setState({
    equipmentConfig: deriveEquipmentConfig(equipment),
  });
}

function resetLaunch(options: {
  equipment?: Partial<EquipmentSettings>;
  state?: Record<string, unknown>;
} = {}) {
  const defaults = cloneDefaultSettings();
  const equipment = { ...defaults.equipment, ...options.equipment };
  setEquipment(equipment);
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: { ...baseWeights },
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restCuePlayed: false,
    restCueScheduledFor: null,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    equipmentConfig: deriveEquipmentConfig(equipment),
    ...options.state,
  });
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function expectContains(
  node: Parameters<typeof flattenedStyle>[0],
  text: string
) {
  expect(node).toHaveTextContent(text, { exact: false });
}

function expectNotContains(
  node: Parameters<typeof flattenedStyle>[0],
  text: string
) {
  expect(node).not.toHaveTextContent(text, { exact: false });
}

function collectTestIds(node: unknown, ids: string[] = []): string[] {
  if (!node) {
    return ids;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectTestIds(child, ids));
    return ids;
  }
  if (typeof node !== 'object') {
    return ids;
  }
  const element = node as {
    props?: { testID?: string };
    children?: unknown;
  };
  if (element.props?.testID) {
    ids.push(element.props.testID);
  }
  collectTestIds(element.children, ids);
  return ids;
}

function collectText(node: unknown, texts: string[] = []): string[] {
  if (typeof node === 'string' || typeof node === 'number') {
    texts.push(String(node));
    return texts;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectText(child, texts));
    return texts;
  }
  if (!node || typeof node !== 'object') {
    return texts;
  }
  collectText((node as { children?: unknown }).children, texts);
  return texts;
}

function sheetText(screen: Awaited<ReturnType<typeof renderLaunch>>) {
  return collectText(
    screen.getByTestId(TODAY_WORKOUT_TEST_IDS.sheet).children ?? ''
  ).join(' ');
}

function renderedText(screen: Awaited<ReturnType<typeof renderLaunch>>) {
  return collectText(screen.toJSON()).join(' ');
}

async function openSheet(screen: Awaited<ReturnType<typeof renderLaunch>>) {
  await fireEvent.press(screen.getByTestId('launch-today-overview-link'));
  expect(screen.getByTestId(TODAY_WORKOUT_TEST_IDS.modal)).toBeTruthy();
  return screen.getByTestId(TODAY_WORKOUT_TEST_IDS.sheet);
}

function expectNoPolicyViolations(text: string) {
  expect(findDateSuppressionViolations(text)).toEqual([]);
  expect(text).not.toMatch(STATION_SHIFT_POLICY.bannedHardwarePattern);
  expect(text).not.toMatch(TODAY_WORKOUT_POLICY.hiddenStallCounterPattern);
  for (const retired of TODAY_WORKOUT_POLICY.retiredArtifacts) {
    expect(text).not.toContain(retired);
  }
  for (const term of TODAY_WORKOUT_POLICY.bannedToneTerms) {
    expect(text.toLowerCase()).not.toContain(term);
  }
}

describe("Today's workout sheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetLaunch();
  });

  it("renders the quiet See today's workout link above Start first set without stale artifacts", async () => {
    const screen = await renderLaunch();
    const link = screen.getByTestId('launch-today-overview-link');
    const palette = lightPalette;

    expect(link.props.accessibilityRole).toBe('button');
    expect(link.props.accessibilityLabel).toBe(
      TODAY_WORKOUT_COPY.linkAccessibilityLabel
    );
    expect(within(link).getByText(TODAY_WORKOUT_COPY.linkLabel)).toBeTruthy();
    const linkStyle = flattenedStyle(link);
    expect(linkStyle.minHeight).toBeGreaterThanOrEqual(44);
    expect(linkStyle.alignItems).toBe('center');
    expect(linkStyle.justifyContent).toBe('center');
    expect(linkStyle.backgroundColor).toBeUndefined();
    expect(linkStyle.borderWidth).toBeUndefined();
    const labelStyle = flattenedStyle(
      within(link).getByText(TODAY_WORKOUT_COPY.linkLabel)
    );
    expect(labelStyle).toMatchObject({
      color: palette.inkSecondary,
      fontSize: typography['body-md'].fontSize,
      fontFamily: fontFamilies.medium,
      textAlign: 'center',
    });

    const ids = collectTestIds(screen.toJSON());
    const overviewLinkIndex = ids.indexOf('launch-today-overview-link');
    const startButtonIndex = ids.indexOf('start-empty-bar-button');
    expect(overviewLinkIndex).toBeGreaterThanOrEqual(0);
    expect(startButtonIndex).toBeGreaterThan(overviewLinkIndex);
    expect(ids[ids.length - 1]).toBe('start-empty-bar-button');
    const scroll = screen.getByTestId('launch-screen-scroll');
    expect(within(scroll).queryByTestId('launch-today-overview-link')).toBeNull();
    expect(within(scroll).queryByTestId('start-empty-bar-button')).toBeNull();
    expect(renderedText(screen)).not.toContain('View full overview');
    expect(renderedText(screen)).not.toContain(
      'Squat first • Bench next • Row last'
    );
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
    expect(screen.queryByText(/StrongLifts 5x5 • Workout/)).toBeNull();
    expect(
      within(screen.getByTestId('launch-first-set-card')).getByText('Workout A')
    ).toBeTruthy();
    await screen.unmount();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'matches bottom-sheet chrome, tokens, and layout in %s at %spx',
    async (theme, width) => {
      const screen = await renderLaunch(theme, width);
      const sheet = await openSheet(screen);
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const sheetColors = TODAY_WORKOUT_SHEET_COLORS[theme];

      expect(sheet.props.accessibilityViewIsModal).toBe(true);
      const sheetStyle = flattenedStyle(sheet);
      expect(sheetStyle).toMatchObject({
        backgroundColor: sheetColors.surface,
        borderTopLeftRadius: TODAY_WORKOUT_SHEET_RADIUS,
        borderTopRightRadius: TODAY_WORKOUT_SHEET_RADIUS,
      });
      expect(TODAY_WORKOUT_SHEET_RADIUS).toBe(24);
      expect(
        flattenedStyle(
          screen.getByTestId(TODAY_WORKOUT_TEST_IDS.backdrop, {
            includeHiddenElements: true,
          })
        )
      ).toMatchObject({ backgroundColor: sheetColors.scrim });
      const handle = screen.getByTestId(TODAY_WORKOUT_TEST_IDS.handle);
      expect(flattenedStyle(handle)).toMatchObject({
        width: 40,
        height: 4,
        backgroundColor: sheetColors.handle,
      });
      const title = screen.getByTestId(TODAY_WORKOUT_TEST_IDS.title);
      expect(title.props.accessibilityRole).toBe('header');
      expect(title).toHaveTextContent(TODAY_WORKOUT_COPY.title);

      const closeIcon = screen.getByTestId(TODAY_WORKOUT_TEST_IDS.closeIcon);
      expect(closeIcon.props.accessibilityRole).toBe('button');
      expect(closeIcon.props.accessibilityLabel).toBe(
        TODAY_WORKOUT_COPY.closeAccessibilityLabel
      );
      expect(flattenedStyle(closeIcon)).toMatchObject({
        width: 44,
        height: 44,
        minWidth: 44,
        minHeight: 44,
      });

      const batteryPill = screen.getByTestId(
        TODAY_WORKOUT_TEST_IDS.batteryPill
      );
      expect(flattenedStyle(batteryPill)).toMatchObject({
        backgroundColor: STATUS_PILL_COLORS[theme].passive.backgroundColor,
        borderWidth: 0,
        borderRadius: 9999,
      });

      const card = screen.getByTestId(TODAY_WORKOUT_TEST_IDS.card);
      expect(flattenedStyle(card)).toMatchObject({
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: 12,
        padding: 14,
      });
      const target = screen.getByTestId('today-workout-target-squat');
      expect(target.props.numberOfLines).toBe(1);
      expect(flattenedStyle(target)).toMatchObject({
        color: palette.inkPrimary,
        fontSize: 15,
        fontFamily: fontFamilies.semibold,
        fontVariant: ['tabular-nums'],
        textAlign: 'right',
      });
      const row = screen.getByTestId('today-workout-row-squat');
      expect(flattenedStyle(row)).toMatchObject({
        flexDirection: 'row',
        justifyContent: 'space-between',
      });

      const footer = screen.getByTestId(TODAY_WORKOUT_TEST_IDS.footer);
      expect(flattenedStyle(footer).paddingBottom).toBeGreaterThanOrEqual(
        initialMetrics.insets.bottom
      );
      const closeButton = screen.getByTestId(
        TODAY_WORKOUT_TEST_IDS.closeButton
      );
      expect(closeButton).toHaveTextContent(TODAY_WORKOUT_COPY.close);
      expect(flattenedStyle(closeButton)).toMatchObject({
        minHeight: touchTargets.primaryButton,
        borderRadius: 8,
        borderWidth: 1,
        backgroundColor: palette.card,
        borderColor: palette.border,
      });
      expect(
        flattenedStyle(within(closeButton).getByText(TODAY_WORKOUT_COPY.close))
      ).toMatchObject({
        color: palette.inkPrimary,
        fontFamily: fontFamilies.semibold,
      });
      expect(flattenedStyle(closeButton).backgroundColor).not.toBe(
        palette.accentPrimary
      );

      await screen.unmount();
    }
  );

  it('shows only the currently scheduled workout, never the next workout', async () => {
    const screen = await renderLaunch();
    const sheet = await openSheet(screen);

    expectContains(
      within(sheet).getByTestId('today-workout-row-squat'),
      sentenceCaseLiftName('squat')
    );
    expectContains(
      within(sheet).getByTestId('today-workout-row-bench-press'),
      sentenceCaseLiftName('bench-press')
    );
    expectContains(
      within(sheet).getByTestId('today-workout-row-barbell-row'),
      sentenceCaseLiftName('barbell-row')
    );
    expectContains(sheet, 'Workout A');
    expect(within(sheet).queryByTestId('today-workout-row-overhead-press')).toBeNull();
    expect(within(sheet).queryByTestId('today-workout-row-deadlift')).toBeNull();
    expect(sheetText(screen)).not.toContain('Overhead press');
    expect(sheetText(screen)).not.toContain('Deadlift');
    await screen.unmount();

    resetLaunch({ state: { workoutId: 'B' } });
    const workoutB = await renderLaunch();
    const sheetB = await openSheet(workoutB);
    expect(
      within(sheetB).getByTestId('today-workout-row-squat')
    ).toBeTruthy();
    expect(
      within(sheetB).getByTestId('today-workout-row-overhead-press')
    ).toBeTruthy();
    expect(
      within(sheetB).getByTestId('today-workout-row-deadlift')
    ).toBeTruthy();
    expectContains(sheetB, 'Workout B');
    expect(
      within(sheetB).queryByTestId('today-workout-row-bench-press')
    ).toBeNull();
    expect(
      within(sheetB).queryByTestId('today-workout-row-barbell-row')
    ).toBeNull();
    expect(sheetText(workoutB)).not.toContain('Bench press');
    expect(sheetText(workoutB)).not.toContain('Barbell row');
    await workoutB.unmount();
  });

  it('renders Full Battery rows, context, and no maintenance cue', async () => {
    const screen = await renderLaunch();
    const sheet = await openSheet(screen);

    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.batteryPill)
    ).toHaveTextContent('Full Battery');
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.programLabel)
    ).toHaveTextContent(
      formatTodayWorkoutProgramContext('StrongLifts 5x5', 'full')
    );
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.programLabel)
    ).toHaveTextContent('StrongLifts 5×5');
    expect(
      screen.queryByTestId(TODAY_WORKOUT_TEST_IDS.maintenanceCue)
    ).toBeNull();
    for (const [liftId, weightKg] of [
      ['squat', 70],
      ['bench-press', 50],
      ['barbell-row', 45],
    ] as const) {
      const row = within(sheet).getByTestId(`today-workout-row-${liftId}`);
      expectContains(
        row,
        formatTodayWorkoutTargetLine(5, 5, weightKg)
      );
      expectNotContains(row, TODAY_WORKOUT_COPY.emptyBarException);
      expectNotContains(
        row,
        TODAY_WORKOUT_COPY.halfUnchangedException
      );
    }
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.readOnlyNote)
    ).toHaveTextContent(TODAY_WORKOUT_COPY.readOnlyNote);
    expectNoPolicyViolations(sheetText(screen));
    expectNoPolicyViolations(allTodayWorkoutCopy().join(' '));
    await screen.unmount();
  });

  it('renders Half Battery reduced sets, maintenance cue, and Deadlift Stays 1 × 5 exception', async () => {
    resetLaunch({
      state: { workoutId: 'B', battery: 'half' },
    });
    const screen = await renderLaunch('dark');
    const sheet = await openSheet(screen);

    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.batteryPill)
    ).toHaveTextContent('Half Battery');
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.programLabel)
    ).toHaveTextContent(
      formatTodayWorkoutProgramContext('StrongLifts 5x5', 'half')
    );
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.programLabel)
    ).toHaveTextContent('StrongLifts 5×5 adjusted for today.');
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.maintenanceCue)
    ).toHaveTextContent(getMaintenanceCue('half')!);

    expectContains(
      within(sheet).getByTestId('today-workout-row-squat'),
      formatTodayWorkoutTargetLine(3, 5, 70)
    );
    expectContains(
      within(sheet).getByTestId('today-workout-row-overhead-press'),
      formatTodayWorkoutTargetLine(3, 5, 40)
    );
    const deadliftRow = within(sheet).getByTestId(
      'today-workout-row-deadlift'
    );
    expectContains(
      deadliftRow,
      formatTodayWorkoutTargetLine(1, 5, 85)
    );
    expectContains(
      deadliftRow,
      TODAY_WORKOUT_COPY.halfUnchangedException
    );
    expectNoPolicyViolations(sheetText(screen));
    await screen.unmount();
  });

  it('renders Low Battery with only the single primary lift and maintenance cue', async () => {
    resetLaunch({ state: { battery: 'low' } });
    const screen = await renderLaunch();
    const sheet = await openSheet(screen);

    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.batteryPill)
    ).toHaveTextContent('Low Battery');
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.programLabel)
    ).toHaveTextContent(
      formatTodayWorkoutProgramContext('StrongLifts 5x5', 'low')
    );
    expect(
      screen.getByTestId(TODAY_WORKOUT_TEST_IDS.maintenanceCue)
    ).toHaveTextContent(getMaintenanceCue('low')!);
    expectContains(
      within(sheet).getByTestId('today-workout-row-squat'),
      formatTodayWorkoutTargetLine(1, 5, 70)
    );
    expect(within(sheet).queryByTestId('today-workout-row-bench-press')).toBeNull();
    expect(within(sheet).queryByTestId('today-workout-row-barbell-row')).toBeNull();
    await screen.unmount();
  });

  it('syncs live solver overrides, bar-weight Empty bar exception, and nearest-available rounding caption', async () => {
    resetLaunch({
      equipment: {
        barWeightKg: 25,
        barWeightPreset: 'custom',
        customBarWeightKg: 25,
      },
      state: {
        liftWeights: {
          squat: 20,
          'bench-press': 50,
          'barbell-row': 45,
        },
      },
    });
    const screen = await renderLaunch();
    const sheet = await openSheet(screen);

    const squatRow = within(sheet).getByTestId('today-workout-row-squat');
    expectContains(squatRow, formatTodayWorkoutTargetLine(5, 5, 25));
    expectContains(squatRow, TODAY_WORKOUT_COPY.emptyBarException);
    const benchRow = within(sheet).getByTestId(
      'today-workout-row-bench-press'
    );
    expectContains(
      benchRow,
      formatTodayWorkoutTargetLine(5, 5, 50)
    );
    expectNotContains(
      benchRow,
      TODAY_WORKOUT_COPY.emptyBarException
    );
    await screen.unmount();

    resetLaunch({ state: { liftWeights: { squat: 73 } } });
    const rounded = await renderLaunch();
    const roundedSheet = await openSheet(rounded);
    const overview = buildTodayWorkoutOverview({
      programId: useSessionStore.getState().programId,
      workoutId: useSessionStore.getState().workoutId,
      battery: useSessionStore.getState().battery,
      liftWeights: useSessionStore.getState().liftWeights,
      equipmentConfig: useSessionStore.getState().equipmentConfig,
    });
    const roundedSquat = overview.rows.find((row) => row.liftId === 'squat');
    expect(roundedSquat?.roundingNote).toBe(formatRoundedWeightNote(72.5, 73));
    expect(roundedSquat?.achievedWeightKg).toBe(72.5);
    const roundedRow = within(roundedSheet).getByTestId(
      'today-workout-row-squat'
    );
    expectContains(roundedRow, formatTodayWorkoutTargetLine(5, 5, 73));
    expectContains(roundedRow, formatRoundedWeightNote(72.5, 73));
    expectNotContains(
      roundedRow,
      TODAY_WORKOUT_COPY.emptyBarException
    );
    expectNoPolicyViolations(sheetText(rounded));
    await rounded.unmount();
  });

  it('stacks multiple quiet exception sub-lines without overflow', async () => {
    resetLaunch({
      equipment: {
        barWeightKg: 25,
        barWeightPreset: 'custom',
        customBarWeightKg: 25,
      },
      state: {
        workoutId: 'B',
        battery: 'half',
        liftWeights: { squat: 20, 'overhead-press': 20, deadlift: 20 },
      },
    });
    const screen = await renderLaunch();
    const sheet = await openSheet(screen);
    const row = within(sheet).getByTestId('today-workout-row-deadlift');

    expectContains(
      row,
      formatTodayWorkoutTargetLine(1, 5, 25)
    );
    expectContains(
      row,
      TODAY_WORKOUT_COPY.halfUnchangedException
    );
    expectContains(row, TODAY_WORKOUT_COPY.emptyBarException);
    expect(within(row).getAllByTestId(/^today-workout-exception-/)).toHaveLength(2);
    await screen.unmount();
  });

  it.each(['close-icon', 'close-button', 'backdrop', 'request-close'] as const)(
    'dismisses via %s with zero state, session, rotation, or storage side effects',
    async (dismissMode) => {
      resetLaunch({
        state: {
          workoutId: 'B',
          battery: 'half',
          sessionsBanked: 4,
          completedSets: [
            {
              liftId: 'squat',
              role: 'work',
              ordinal: 1,
              reps: 5,
              targetReps: 5,
              targetWeightKg: 70,
            },
          ],
        },
      });
      const screen = await renderLaunch();
      const before = useSessionStore.getState();
      const snapshotBefore = {
        phase: before.phase,
        workoutId: before.workoutId,
        battery: before.battery,
        liftWeights: before.liftWeights,
        completedSets: before.completedSets,
        sessionsBanked: before.sessionsBanked,
        sessionHistory: before.sessionHistory,
        lastSession: before.lastSession,
        savedActiveSession: before.savedActiveSession,
        equipmentConfig: before.equipmentConfig,
        targetWeightKg: before.targetWeightKg,
      };
      const setItemSpy = jest.spyOn(AsyncStorage, 'setItem');

      await openSheet(screen);
      expect(useSessionStore.getState()).toMatchObject(snapshotBefore);

      if (dismissMode === 'close-icon') {
        await fireEvent.press(
          screen.getByTestId(TODAY_WORKOUT_TEST_IDS.closeIcon)
        );
      } else if (dismissMode === 'close-button') {
        await fireEvent.press(
          screen.getByTestId(TODAY_WORKOUT_TEST_IDS.closeButton)
        );
      } else if (dismissMode === 'backdrop') {
        await fireEvent.press(
          screen.getByTestId(TODAY_WORKOUT_TEST_IDS.backdrop, {
            includeHiddenElements: true,
          })
        );
      } else {
        await fireEvent(
          screen.getByTestId(TODAY_WORKOUT_TEST_IDS.modal),
          'requestClose'
        );
      }

      expect(screen.queryByTestId(TODAY_WORKOUT_TEST_IDS.modal)).toBeNull();
      expect(screen.getByTestId('launch-screen')).toBeTruthy();
      expect(useSessionStore.getState()).toMatchObject(snapshotBefore);
      expect(setItemSpy).not.toHaveBeenCalled();
      setItemSpy.mockRestore();
      await screen.unmount();
    }
  );
});
