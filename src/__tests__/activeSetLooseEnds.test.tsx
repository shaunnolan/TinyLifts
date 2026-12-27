import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import {
  formatDoneButtonLabel,
  formatHitFewerRepsLabel,
  formatRepsWeight,
  formatRoundedWeightNote,
} from '../copy/format';
import {
  STATION_SHIFT_COPY,
  STATION_SHIFT_POLICY,
} from '../copy/stationShiftCopy';
import {
  expandPlanSets,
  generateSessionPlan,
  type LiftId,
  type PlannedSet,
  type WorkoutId,
} from '../program/programEngine';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { solvePlateLoading } from '../solver/plateSolver';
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

const fixtureWeights = {
  squat: 70,
  'bench-press': 60,
  'barbell-row': 55,
  'overhead-press': 45,
  deadlift: 80,
} as const;

async function renderScreen(theme: 'light' | 'dark' = 'light', width = 390) {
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

function resetStore(overrides: Record<string, unknown> = {}) {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: {},
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: 180_000,
    restCuePlayed: false,
    restCueScheduledFor: null,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function platesForSet(
  set: PlannedSet,
  config: ReturnType<typeof deriveEquipmentConfig>
): number[] {
  return solvePlateLoading({
    targetWeightKg: set.weightKg,
    barWeightKg: config.barWeightKg,
    availablePlatesKg: config.availablePlatesKg,
    platePairLimits: config.platePairLimits,
    mode: set.role === 'warmup' ? 'warmup' : 'workset',
  }).targetPlatesPerSideKg;
}

function seedActiveLift(
  liftId: LiftId,
  workoutId: WorkoutId,
  role: 'warmup' | 'work',
  liftWeights: Record<string, number> = { ...fixtureWeights }
) {
  resetStore();
  const config = deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment);
  const plan = generateSessionPlan(
    'stronglifts-5x5',
    workoutId,
    'full',
    {
      barWeightKg: config.barWeightKg,
      availablePlatesKg: config.availablePlatesKg,
      platePairLimits: config.platePairLimits,
      maxLoadKg: config.maxLoadKg,
    },
    liftWeights
  );
  const sets = expandPlanSets(plan, liftWeights);
  const targetIndex = sets.findIndex(
    (set) => set.liftId === liftId && set.role === role
  );
  expect(targetIndex).toBeGreaterThanOrEqual(0);
  const completedSets = sets.slice(0, targetIndex).map((set) => ({
    liftId: set.liftId,
    role: set.role,
    ordinal: set.ordinal,
    reps: set.reps,
    targetReps: set.reps,
    targetWeightKg: set.weightKg,
  }));
  const previousSet = sets[targetIndex - 1];
  const loadedPlatesPerSideKg = previousSet
    ? platesForSet(previousSet, config)
    : [];
  useSessionStore.setState({
    phase: 'active',
    programId: 'stronglifts-5x5',
    workoutId,
    battery: 'full',
    liftWeights,
    completedSets,
    loadedPlatesPerSideKg,
    equipmentConfig: config,
  });
  return { config, plan, sets, targetSet: sets[targetIndex] };
}

function collectTestIds(node: unknown, ids: string[] = []): string[] {
  if (!node) {
    return ids;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      collectTestIds(child, ids);
    }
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

function allRenderedText(screen: Awaited<ReturnType<typeof renderScreen>>) {
  return screen
    .queryAllByText(/./)
    .map((node) => String(node.props.children))
    .join(' ');
}

async function finishRest() {
  await act(async () => {
    useSessionStore.getState().finishRest();
  });
}

describe('Active set loose ends', () => {
  beforeEach(() => {
    resetStore();
    jest.clearAllMocks();
  });

  it.each([
    ['squat', 'A'],
    ['bench-press', 'A'],
    ['barbell-row', 'A'],
    ['overhead-press', 'B'],
    ['deadlift', 'B'],
  ] as const)(
    'renders no rack, platform, or hardware setup notes for %s on Screen 2',
    async (liftId, workoutId) => {
      for (const role of ['warmup', 'work'] as const) {
        seedActiveLift(liftId, workoutId, role);
        const screen = await renderScreen();
        const copy = allRenderedText(screen);

        expect(copy).not.toMatch(STATION_SHIFT_POLICY.bannedHardwarePattern);
        expect(copy).not.toMatch(/\b(?:rack|floor|platform|setup)\b/i);
        expect(copy).not.toContain(STATION_SHIFT_COPY.setup.rollBenchIntoRack);
        expect(copy).not.toContain(
          STATION_SHIFT_COPY.directives.floorPlatform
        );
        expect(copy).not.toContain(STATION_SHIFT_COPY.setup.clearStandingSpace);
        await screen.unmount();
      }
    }
  );

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'places the rounding caption between the sleeve SVG and the plate-change readout in %s at %spx',
    async (theme, width) => {
      const { config } = seedActiveLift('squat', 'A', 'work', { squat: 73 });
      const screen = await renderScreen(theme, width);
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const state = useSessionStore.getState();
      const currentTarget = solvePlateLoading({
        targetWeightKg: 73,
        barWeightKg: config.barWeightKg,
        availablePlatesKg: config.availablePlatesKg,
        platePairLimits: config.platePairLimits,
        currentPlatesPerSideKg: state.loadedPlatesPerSideKg,
        mode: 'workset',
      });

      expect(currentTarget.note).toBe(formatRoundedWeightNote(72.5, 73));
      expect(screen.getByText(formatRepsWeight(5, 73))).toBeTruthy();
      expect(screen.getAllByTestId('active-set-rounded-note')).toHaveLength(1);
      expect(screen.queryByTestId('sleeve-note')).toBeNull();
      const note = screen.getByTestId('active-set-rounded-note');
      expect(note).toHaveTextContent(currentTarget.note!);
      expect(flattenedStyle(note)).toMatchObject({
        color: palette.inkSecondary,
        fontSize: typography.caption.fontSize,
        lineHeight: typography.caption.lineHeight,
        fontFamily: fontFamilies.medium,
        fontVariant: ['tabular-nums'],
      });

      const ids = collectTestIds(screen.toJSON());
      const svgIndex = ids.indexOf('barbell-svg');
      const noteIndex = ids.indexOf('active-set-rounded-note');
      const stripIndex = ids.indexOf('plate-change-strip');
      expect(svgIndex).toBeGreaterThanOrEqual(0);
      expect(noteIndex).toBeGreaterThan(svgIndex);
      expect(stripIndex).toBeGreaterThan(noteIndex);

      await screen.unmount();
    }
  );

  it('hides the rounding caption with no empty slot when the exact target is loadable', async () => {
    seedActiveLift('squat', 'A', 'work', { squat: 70 });
    const screen = await renderScreen();

    expect(screen.queryByTestId('active-set-rounded-note')).toBeNull();
    expect(screen.queryByTestId('sleeve-note')).toBeNull();
    expect(allRenderedText(screen)).not.toMatch(/Loading .* instead of/);
    expect(screen.getByTestId('plate-change-strip')).toBeTruthy();

    await screen.unmount();
  });

  it('toggles the rep picker collapsed/expanded without logging and exposes expanded state', async () => {
    seedActiveLift('squat', 'A', 'work');
    const screen = await renderScreen();
    const toggle = screen.getByTestId('hit-fewer-reps-button');

    expect(toggle).toHaveTextContent(formatHitFewerRepsLabel(5));
    expect(toggle.props.accessibilityState).toMatchObject({
      expanded: false,
    });
    expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();
    expect(screen.getByTestId('done-reps-button')).toHaveTextContent(
      formatDoneButtonLabel(5, false)
    );

    await fireEvent.press(toggle);
    expect(toggle.props.accessibilityState).toMatchObject({
      expanded: true,
    });
    expect(screen.getByTestId('neutral-rep-grid')).toBeTruthy();
    expect(screen.getByTestId('done-reps-button')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets.every((set) => set.role === 'warmup')).toBe(true);

    await fireEvent.press(screen.getByTestId('hit-fewer-reps-button'));
    expect(
      screen.getByTestId('hit-fewer-reps-button').props.accessibilityState
    ).toMatchObject({ expanded: false });
    expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();
    expect(screen.getByTestId('done-reps-button')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('active');
  });

  it('logs 5 reps immediately from Done while expanded and resets the picker collapsed', async () => {
    seedActiveLift('squat', 'A', 'work');
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('hit-fewer-reps-button'));
    expect(screen.getByTestId('neutral-rep-grid')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(useSessionStore.getState().completedSets.at(-1)).toMatchObject({
      role: 'work',
      ordinal: 1,
      reps: 5,
    });

    await finishRest();
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();
    expect(
      screen.getByTestId('hit-fewer-reps-button').props.accessibilityState
    ).toMatchObject({ expanded: false });
    await screen.unmount();
  });

  it('logs a tapped rep option immediately in one tap, collapses on return, and stays collapsed after Undo', async () => {
    seedActiveLift('squat', 'A', 'work');
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(screen.getByTestId('rep-option-3'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(useSessionStore.getState().completedSets.at(-1)).toMatchObject({
      role: 'work',
      ordinal: 1,
      reps: 3,
    });

    await fireEvent.press(screen.getByTestId('rest-undo-button'));
    expect(useSessionStore.getState().phase).toBe('active');
    expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();
    expect(
      screen.getByTestId('hit-fewer-reps-button').props.accessibilityState
    ).toMatchObject({ expanded: false });
    await screen.unmount();
  });

  it('resets the rep picker to collapsed after applying an adjusted weight', async () => {
    seedActiveLift('squat', 'A', 'work');
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('hit-fewer-reps-button'));
    expect(screen.getByTestId('neutral-rep-grid')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('adjust-weight-button'));
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    await fireEvent.press(screen.getByTestId('weight-adjust-apply-button'));

    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();
    expect(
      screen.getByTestId('hit-fewer-reps-button').props.accessibilityState
    ).toMatchObject({ expanded: false });
    await screen.unmount();
  });

  it('omits the rep picker toggle and grid entirely on warm-up sets', async () => {
    seedActiveLift('squat', 'A', 'warmup');
    const screen = await renderScreen();

    expect(screen.queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();
    expect(screen.getByTestId('done-reps-button')).toHaveTextContent(
      formatDoneButtonLabel(5, true)
    );
    expect(screen.getByText(PLATE_CHANGE_COPY.eachSide)).toBeTruthy();
    await screen.unmount();
  });
});
