import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  cleanup,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { PauseWorkoutSheet } from '../components/PauseWorkoutSheet';
import { ReentryCard } from '../components/ReentryCard';
import { ResetLocalDataSheet } from '../components/settings/ResetLocalDataSheet';
import { UnfinishedWorkoutCard } from '../components/UnfinishedWorkoutCard';
import { WeightAdjustSheet } from '../components/WeightAdjustSheet';
import { TODAY_WORKOUT_COPY } from '../copy/todayWorkoutCopy';
import { DEFAULT_EFFORT_LEVEL, type BankedSessionLog } from '../ledger/ledgerMath';
import {
  flushRestCueNotificationQueue,
} from '../notifications/restCueNotification';
import {
  expandPlanSets,
  getCurrentPlannedSet,
  type CompletedSetRecord,
  type PlannedSet,
} from '../program/programEngine';
import { REST_DURATION_MS } from '../rest/restTimer';
import type { PersistedActiveSession } from '../session/activeSession';
import {
  cloneDefaultSettings,
  deriveEquipmentConfig,
} from '../settings/settings';
import { flushActiveSessionPersistence } from '../storage/activeSessionStorage';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  lightPalette,
  spacing,
  touchTargets,
} from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};
const baseTime = Date.parse('2026-01-01T00:00:00.000Z');
const DAY_MS = 86_400_000;

async function renderWithProviders(
  ui: React.ReactElement,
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
      <ThemeProvider initialPreference={theme}>{ui}</ThemeProvider>
    </SafeAreaProvider>
  );
}

async function renderApp(
  theme: 'light' | 'dark' = 'light',
  width = 390
) {
  return renderWithProviders(<EmptyBarSmokeScreen />, theme, width);
}

function resetStore(overrides: Record<string, unknown> = {}) {
  const settings = cloneDefaultSettings();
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
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(settings.equipment),
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    ...overrides,
  });
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function collectTestIds(node: unknown, ids: string[] = []): string[] {
  if (!node || typeof node !== 'object') {
    return ids;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectTestIds(child, ids));
    return ids;
  }
  const element = node as {
    props?: { testID?: string };
    children?: unknown;
  };
  if (element.props?.testID) {
    ids.push(String(element.props.testID));
  }
  collectTestIds(element.children, ids);
  return ids;
}

function expectIdsInOrder(ids: string[], expectedIds: string[]) {
  let previousIndex = -1;
  for (const id of expectedIds) {
    const index = ids.indexOf(id);
    expect(index).toBeGreaterThan(previousIndex);
    previousIndex = index;
  }
}

function findAncestorWithStyle(
  node: any,
  predicate: (style: Record<string, any>) => boolean
) {
  let current = node?.parent;
  for (let depth = 0; current && depth < 20; depth += 1) {
    if (current.props?.style) {
      const style = flattenedStyle(current);
      if (predicate(style)) {
        return current;
      }
    }
    current = current.parent;
  }
  return null;
}

function expectPinnedFooterGeometry(
  screen: { getByTestId: (testID: string) => any },
  primaryTestId: string,
  scrollTestId: string
) {
  const primary = screen.getByTestId(primaryTestId);
  const footer = findAncestorWithStyle(
    primary,
    (style) =>
      style.paddingHorizontal === spacing.outerMargin &&
      style.paddingTop === spacing.sectionGap &&
      style.paddingBottom === spacing.outerMargin
  );
  expect(footer).not.toBeNull();
  expect(flattenedStyle(footer!)).toMatchObject({
    paddingHorizontal: spacing.outerMargin,
    paddingTop: spacing.sectionGap,
    paddingBottom: spacing.outerMargin,
  });
  expect(
    within(screen.getByTestId(scrollTestId)).queryByTestId(primaryTestId)
  ).toBeNull();

  // The final action stack must follow natural top-to-bottom layout so visual
  // order matches TalkBack/focus order.
  const stack =
    findAncestorWithStyle(primary, (style) => typeof style.gap === 'number') ??
    primary.parent;
  expect(stack).not.toBeNull();
  expect(flattenedStyle(stack!).flexDirection).not.toBe('column-reverse');
  expect(flattenedStyle(stack!).paddingBottom).toBeUndefined();
  return { primary, footer, stack };
}

function plannedSets(): PlannedSet[] {
  const state = useSessionStore.getState();
  return expandPlanSets(selectSessionPlan(state), state.liftWeights);
}

function advanceToSetIndex(index: number) {
  for (let guard = 0; guard < 200; guard += 1) {
    const state = useSessionStore.getState();
    if (state.phase === 'rest') {
      state.finishRest();
      continue;
    }
    if (state.phase === 'breather') {
      state.skipBreather();
      continue;
    }
    if (state.phase === 'stationShift') {
      state.continueStationShift();
      continue;
    }
    if (state.phase !== 'active') {
      break;
    }
    if (state.completedSets.length === index) {
      return;
    }
    state.completeCurrentSet();
  }
  throw new Error(`Could not advance to planned set index ${index}`);
}

async function flushSessionAsync() {
  await act(async () => {
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
  });
}

function startSquatSession(battery: 'low' | 'half') {
  resetStore({
    battery,
    liftWeights: { squat: 70 },
  });
  useSessionStore.getState().startEmptyBar();
}

const defaultEquipmentConfig = () =>
  deriveEquipmentConfig(cloneDefaultSettings().equipment);

describe('Workflow footer CTA placement (#88)', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    await AsyncStorage.clear();
    usePreferencesStore.setState({
      cueMode: 'sound-and-haptics',
      preworkBreatherEnabled: false,
    });
    resetStore();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([
    [390, false],
    [360, true],
  ] as const)(
    'pins the Launch overview link above Start first set in the shared footer at %spx (Quick prep expanded: %s)',
    async (width, runwayExpanded) => {
      resetStore({ phase: 'launch', runwayExpanded });
      const screen = await renderApp('light', width);
      const ids = collectTestIds(screen.toJSON());

      expectIdsInOrder(ids, [
        'launch-today-overview-link',
        'start-empty-bar-button',
      ]);
      expect(ids[ids.length - 1]).toBe('start-empty-bar-button');
      if (runwayExpanded) {
        expect(screen.getByTestId('runway-grid')).toBeTruthy();
      }
      const link = screen.getByTestId('launch-today-overview-link');
      const linkStyle = flattenedStyle(link);
      expect(linkStyle.minHeight).toBeGreaterThanOrEqual(44);
      expect(linkStyle.backgroundColor).toBeUndefined();
      expect(linkStyle.borderWidth).toBeUndefined();
      expect(
        flattenedStyle(
          within(link).getByText(TODAY_WORKOUT_COPY.linkLabel)
        ).color
      ).toBe(lightPalette.inkSecondary);

      const start = screen.getByTestId('start-empty-bar-button');
      expect(flattenedStyle(start).minHeight).toBe(
        touchTargets.primaryButton
      );
      const { footer, stack } = expectPinnedFooterGeometry(
        screen,
        'start-empty-bar-button',
        'launch-screen-scroll'
      );
      expect(flattenedStyle(stack).gap).toBeGreaterThanOrEqual(8);
      expect(flattenedStyle(stack).gap).toBeLessThanOrEqual(12);
      expect(
        within(footer).getByTestId('launch-today-overview-link')
      ).toBeTruthy();

      const scroll = screen.getByTestId('launch-screen-scroll');
      const contentStyle = StyleSheet.flatten(
        scroll.props.contentContainerStyle as never
      ) as Record<string, any>;
      expect(contentStyle.padding).toBe(spacing.outerMargin);
      expect(
        within(scroll).queryByTestId('launch-today-overview-link')
      ).toBeNull();
      expect(within(scroll).queryByTestId('start-empty-bar-button')).toBeNull();
      await screen.unmount();
    }
  );

  it('orders the Screen 2 warm-up footer Bank today above Done', async () => {
    startSquatSession('low');
    const state = useSessionStore.getState();
    const firstSet = getCurrentPlannedSet(
      selectSessionPlan(state),
      state.completedSets,
      state.liftWeights
    );
    expect(firstSet?.role).toBe('warmup');

    const screen = await renderApp();
    const ids = collectTestIds(screen.toJSON());
    expectIdsInOrder(ids, ['bank-today-button', 'done-reps-button']);
    expect(ids[ids.length - 1]).toBe('done-reps-button');
    expect(screen.queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();

    const bank = screen.getByTestId('bank-today-button');
    expect(flattenedStyle(bank).minHeight).toBeGreaterThanOrEqual(44);
    expect(flattenedStyle(bank).minHeight).toBeLessThanOrEqual(48);
    expect(flattenedStyle(bank).backgroundColor).toBeUndefined();
    expect(flattenedStyle(bank).borderWidth).toBeUndefined();

    const { primary, stack } = expectPinnedFooterGeometry(
      screen,
      'done-reps-button',
      'active-set-screen-scroll'
    );
    expect(flattenedStyle(primary).minHeight).toBe(
      touchTargets.primaryButton
    );
    expect(flattenedStyle(stack).gap).toBeGreaterThanOrEqual(12);
    expect(flattenedStyle(stack).gap).toBeLessThanOrEqual(16);
    await screen.unmount();
  });

  it.each([360, 390] as const)(
    'orders the Screen 2 work-set footer and keeps the expanded rep grid above Done at %spx',
    async (width) => {
      startSquatSession('half');
      const plan = plannedSets();
      const workSetIndex = plan.findIndex(
        (set) =>
          set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1
      );
      advanceToSetIndex(workSetIndex);

      const screen = await renderApp('light', width);
      const collapsedIds = collectTestIds(screen.toJSON());
      expectIdsInOrder(collapsedIds, [
        'bank-today-button',
        'hit-fewer-reps-button',
        'done-reps-button',
      ]);
      expect(collapsedIds[collapsedIds.length - 1]).toBe('done-reps-button');
      expect(screen.queryByTestId('neutral-rep-grid')).toBeNull();

      const { primary, stack } = expectPinnedFooterGeometry(
        screen,
        'done-reps-button',
        'active-set-screen-scroll'
      );
      expect(flattenedStyle(stack).gap).toBeGreaterThanOrEqual(12);
      expect(flattenedStyle(stack).gap).toBeLessThanOrEqual(16);
      expect(flattenedStyle(primary).minHeight).toBe(
        touchTargets.primaryButton
      );
      const hitFewer = screen.getByTestId('hit-fewer-reps-button');
      expect(flattenedStyle(hitFewer).minHeight).toBe(48);

      await fireEvent.press(hitFewer);
      expect(
        screen.getByTestId('hit-fewer-reps-button').props.accessibilityState
      ).toMatchObject({ expanded: true });
      expect(screen.getByTestId('done-reps-button')).toBeTruthy();

      const expandedIds = collectTestIds(screen.toJSON());
      expectIdsInOrder(expandedIds, [
        'bank-today-button',
        'hit-fewer-reps-button',
        'rep-option-1',
        'rep-option-2',
        'rep-option-3',
        'rep-option-4',
        'done-reps-button',
      ]);
      expect(expandedIds[expandedIds.length - 1]).toBe('done-reps-button');

      const grid = screen.getByTestId('neutral-rep-grid');
      expect(flattenedStyle(grid).flexDirection).toBe('row');
      const gridGap = flattenedStyle(grid).gap;
      const optionMinWidths = [1, 2, 3, 4].map((reps) =>
        Number(flattenedStyle(screen.getByTestId(`rep-option-${reps}`)).minWidth)
      );
      expect(Math.max(...optionMinWidths)).toBeLessThanOrEqual(48);
      expect(
        4 * Math.max(...optionMinWidths) + 3 * gridGap
      ).toBeLessThanOrEqual(width - spacing.outerMargin * 2);
      await screen.unmount();
    }
  );

  it('orders the intra-lift Breather Undo above its primary CTA', async () => {
    startSquatSession('low');
    const plan = plannedSets();
    const squatWarmups = plan
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => set.liftId === 'squat' && set.role === 'warmup');
    const finalWarmup = squatWarmups[squatWarmups.length - 1];
    advanceToSetIndex(finalWarmup.index);

    const screen = await renderApp();
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(screen.getByTestId('breather-screen')).toBeTruthy();
    const ids = collectTestIds(screen.toJSON());
    expectIdsInOrder(ids, ['breather-undo-button', 'breather-skip-button']);
    expect(ids[ids.length - 1]).toBe('breather-skip-button');
    const undo = screen.getByTestId('breather-undo-button');
    expect(flattenedStyle(undo).minHeight).toBeGreaterThanOrEqual(44);
    const { primary, stack } = expectPinnedFooterGeometry(
      screen,
      'breather-skip-button',
      'breather-screen-scroll'
    );
    expect(flattenedStyle(primary).minHeight).toBe(
      touchTargets.primaryButton
    );
    expect(flattenedStyle(stack).gap).toBeGreaterThanOrEqual(8);
    expect(flattenedStyle(stack).gap).toBeLessThanOrEqual(12);
    await screen.unmount();
  });

  it('orders Station Shift Undo above Continue and keeps transition rest single-CTA', async () => {
    startSquatSession('half');
    const plan = plannedSets();
    const squatSets = plan
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => set.liftId === 'squat');
    const finalSquatSet = squatSets[squatSets.length - 1];
    advanceToSetIndex(finalSquatSet.index);

    const screen = await renderApp();
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('stationShift');
    expect(screen.getByTestId('station-shift-screen')).toBeTruthy();
    const stationIds = collectTestIds(screen.toJSON());
    expectIdsInOrder(stationIds, [
      'station-shift-undo-button',
      'continue-station-shift-button',
    ]);
    expect(stationIds[stationIds.length - 1]).toBe(
      'continue-station-shift-button'
    );
    const {
      primary: continueButton,
      stack: stationStack,
    } = expectPinnedFooterGeometry(
      screen,
      'continue-station-shift-button',
      'station-shift-screen-scroll'
    );
    expect(flattenedStyle(continueButton).minHeight).toBe(
      touchTargets.primaryButton
    );
    expect(flattenedStyle(stationStack).gap).toBeGreaterThanOrEqual(8);
    expect(flattenedStyle(stationStack).gap).toBeLessThanOrEqual(12);
    expect(
      flattenedStyle(screen.getByTestId('station-shift-undo-button')).minHeight
    ).toBeGreaterThanOrEqual(44);

    await fireEvent.press(continueButton);
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(screen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(screen.queryByTestId('breather-undo-button')).toBeNull();
    const transitionIds = collectTestIds(screen.toJSON());
    expect(transitionIds[transitionIds.length - 1]).toBe(
      'breather-skip-button'
    );
    const { primary: transitionCta, stack: transitionStack } =
      expectPinnedFooterGeometry(
        screen,
        'breather-skip-button',
        'transition-rest-screen-scroll'
      );
    expect(flattenedStyle(transitionCta).minHeight).toBe(
      touchTargets.primaryButton
    );
    expect(transitionStack.children).toHaveLength(1);
    await screen.unmount();
  });

  it('orders Battery Choice Keep going above Finish & bank with an 8px gap', async () => {
    resetStore({
      phase: 'batteryChoice',
      battery: 'low',
      completedSets: [
        {
          liftId: 'squat',
          role: 'work',
          ordinal: 1,
          reps: 5,
          targetWeightKg: 20,
        },
      ],
    });
    const screen = await renderApp();
    expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
    const ids = collectTestIds(screen.toJSON());
    expectIdsInOrder(ids, [
      'battery-choice-keep-going-button',
      'battery-choice-finish-button',
    ]);
    expect(ids[ids.length - 1]).toBe('battery-choice-finish-button');
    const actions = screen.getByTestId('battery-choice-actions');
    expect(flattenedStyle(actions).gap).toBe(8);
    expect(flattenedStyle(actions).flexDirection).not.toBe('column-reverse');
    expect(
      flattenedStyle(screen.getByTestId('battery-choice-keep-going-button'))
        .minHeight
    ).toBe(touchTargets.primaryButton);
    const finish = screen.getByTestId('battery-choice-finish-button');
    expect(flattenedStyle(finish).minHeight).toBe(touchTargets.primaryButton);
    expectPinnedFooterGeometry(
      screen,
      'battery-choice-finish-button',
      'battery-choice-screen-scroll'
    );
    await screen.unmount();
  });

  it('keeps the Screen 5 Done button as the sole pinned footer action', async () => {
    const completedSets: CompletedSetRecord[] = [
      { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
    ];
    const bankedSession: BankedSessionLog = {
      id: 'session-1',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      completedSets,
      addedKg: 100,
      effort: null,
      note: '',
      nextUpWorkoutId: 'B',
      nextUpLabel: 'up-next',
      bankedAt: '2026-01-01T10:00:00.000Z',
    };
    resetStore({
      phase: 'banked',
      workoutId: 'B',
      liftWeights: {},
      sessionsBanked: 1,
      lifetimeBankKg: 100,
      completedSets,
      lastSession: bankedSession,
      sessionHistory: [bankedSession],
    });
    const screen = await renderApp();
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    const ids = collectTestIds(screen.toJSON());
    expect(ids[ids.length - 1]).toBe('return-home-button');
    const { primary } = expectPinnedFooterGeometry(
      screen,
      'return-home-button',
      'banked-screen-scroll'
    );
    expect(flattenedStyle(primary).height).toBe(touchTargets.primaryButton);
    await screen.unmount();
  });

  it('keeps modal sheet and Launch card action orders unchanged', async () => {
    const equipmentConfig = defaultEquipmentConfig();
    const multiSheet = await renderWithProviders(
      <WeightAdjustSheet
        visible
        mode="multi"
        programId="stronglifts-5x5"
        liftWeights={{ squat: 70 }}
        equipmentConfig={equipmentConfig}
        dropPct={0.1}
        onSave={jest.fn()}
        onRequestClose={jest.fn()}
      />
    );
    expectIdsInOrder(collectTestIds(multiSheet.toJSON()), [
      'weight-adjust-save-button',
      'weight-adjust-cancel-button',
    ]);
    expect(
      within(multiSheet.getByTestId('weight-adjust-footer')).getByTestId(
        'weight-adjust-save-button'
      )
    ).toBeTruthy();
    await multiSheet.unmount();

    const singleSheet = await renderWithProviders(
      <WeightAdjustSheet
        visible
        mode="single"
        liftId="squat"
        initialWeightKg={70}
        baselineKg={70}
        equipmentConfig={equipmentConfig}
        onApply={jest.fn()}
        onRequestClose={jest.fn()}
      />
    );
    expectIdsInOrder(collectTestIds(singleSheet.toJSON()), [
      'weight-adjust-apply-button',
      'weight-adjust-cancel-button',
    ]);
    await singleSheet.unmount();

    const pauseSheet = await renderWithProviders(
      <PauseWorkoutSheet
        visible
        onRequestClose={jest.fn()}
        onSaveAndLeave={jest.fn()}
        onDiscard={jest.fn()}
      />
    );
    expectIdsInOrder(collectTestIds(pauseSheet.toJSON()), [
      'pause-keep-lifting-button',
      'pause-save-leave-button',
      'pause-discard-button',
    ]);
    await fireEvent.press(pauseSheet.getByTestId('pause-discard-button'));
    expectIdsInOrder(collectTestIds(pauseSheet.toJSON()), [
      'pause-confirm-keep-lifting-button',
      'pause-confirm-discard-button',
    ]);
    await pauseSheet.unmount();

    const resetSheet = await renderWithProviders(
      <ResetLocalDataSheet
        visible
        onRequestClose={jest.fn()}
        onResetComplete={jest.fn()}
      />
    );
    expectIdsInOrder(collectTestIds(resetSheet.toJSON()), [
      'reset-local-data-cancel-button',
      'reset-local-data-confirm-button',
    ]);
    await resetSheet.unmount();

    const bankedAt = new Date(baseTime - 21 * DAY_MS).toISOString();
    const lastSession: BankedSessionLog = {
      id: 'session-2',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      completedSets: [],
      addedKg: 0,
      effort: 'solid',
      note: '',
      nextUpWorkoutId: 'B',
      nextUpLabel: 'up-next',
      bankedAt,
    };
    resetStore({
      sessionsBanked: 1,
      lastSession,
      sessionHistory: [lastSession],
      liftWeights: { squat: 70 },
    });
    const reentryCard = await renderWithProviders(<ReentryCard />);
    expect(reentryCard.getByTestId('reentry-card')).toBeTruthy();
    expectIdsInOrder(collectTestIds(reentryCard.toJSON()), [
      'reentry-ease-button',
      'reentry-keep-button',
      'reentry-pick-own-button',
    ]);
    await reentryCard.unmount();

    const savedActiveSession: PersistedActiveSession = {
      version: 1,
      lastActiveAt: baseTime - 25 * 60 * 60 * 1000,
      phase: 'active',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'half',
      targetWeightKg: 20,
      liftWeights: {},
      completedSets: [],
      loadedPlatesPerSideKg: [],
      restEndsAt: null,
      breatherEndsAt: null,
      restDurationMs: REST_DURATION_MS,
      restCuePlayed: false,
      restCueScheduledFor: null,
      pendingStationShift: null,
      lastSetFeedback: null,
      lastSetUndo: null,
      sessionEffort: null,
      sessionNote: '',
      safeBonusEnabled: false,
    };
    resetStore({ savedActiveSession });
    const unfinishedCard = await renderWithProviders(<UnfinishedWorkoutCard />);
    expect(unfinishedCard.getByTestId('unfinished-workout-card')).toBeTruthy();
    expectIdsInOrder(collectTestIds(unfinishedCard.toJSON()), [
      'unfinished-workout-resume-button',
      'unfinished-workout-discard-button',
    ]);
    await unfinishedCard.unmount();
  });

  it('keeps Screen 3 controls beneath the timer and Undo below the timer card', async () => {
    startSquatSession('half');
    const plan = plannedSets();
    const workSetIndex = plan.findIndex(
      (set) =>
        set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1
    );
    advanceToSetIndex(workSetIndex);

    const screen = await renderApp();
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('rest');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    const ids = collectTestIds(screen.toJSON());
    expectIdsInOrder(ids, [
      'rest-timer-card',
      'rest-timer-display',
      'rest-controls-row',
      'rest-extend-button',
      'rest-skip-button',
      'rest-undo-button',
      'delta-preview',
    ]);
    expect(
      within(screen.getByTestId('rest-timer-card')).getByTestId(
        'rest-extend-button'
      )
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('rest-timer-card')).getByTestId(
        'rest-skip-button'
      )
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('rest-timer-card')).queryByTestId(
        'rest-undo-button'
      )
    ).toBeNull();
    expect(
      within(screen.getByTestId('rest-timer-screen-scroll')).getByTestId(
        'rest-undo-button'
      )
    ).toBeTruthy();
    await screen.unmount();
  });
});
