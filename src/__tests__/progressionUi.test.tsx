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
import {
  formatActiveSetPill,
  formatDeloadWeightChange,
  formatRepsWeight,
  formatSessionCompletePill,
} from '../copy/format';
import {
  DELOAD_MESSAGE,
  DELOAD_NOTICE_COPY,
  MAINTENANCE_CUE_COPY,
  PROGRESSION_POLICY,
  REDUCED_SESSION_CHOICE_COPY,
  formatDeloadNotice,
  formatReducedSessionChoiceBody,
  getMaintenanceCue,
  getReducedSessionChoiceCopy,
} from '../copy/progressionCopy';
import type {
  BatteryLevel,
  CompletedSetRecord,
  WorkoutId,
} from '../program/programEngine';
import {
  BATTERY_META,
  expandPlanSets,
  generateSessionPlan,
  LIFT_NAMES,
  type PlannedSet,
} from '../program/programEngine';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  cloneDefaultSettings,
} from '../settings/settings';
import { deriveEquipmentConfig } from '../settings/settings';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
} from '../storage/progressionStorage';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
} from '../storage/ledgerStorage';
import { clearReentryDismissalStorage } from '../storage/reentryDismissalStorage';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  type ColorPalette,
} from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderScreen(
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

function resetStore(overrides: Record<string, unknown> = {}) {
  const defaults = cloneDefaultSettings();
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: true,
  });
  usePreferencesStore.setState({
    cueMode: 'sound-and-haptics',
    preworkBreatherEnabled: false,
  });
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    equipmentConfig: deriveEquipmentConfig(defaults.equipment),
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
    sessionEffort: null,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
    ...overrides,
  });
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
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
  const children = (node as { children?: unknown }).children;
  if (Array.isArray(children)) {
    children.forEach((child) => collectText(child, texts));
  } else if (children !== undefined) {
    collectText(children, texts);
  }
  return texts;
}

function renderedText(screen: Awaited<ReturnType<typeof renderScreen>>) {
  return collectText(screen.toJSON()).join(' ');
}

function expectNoPunitiveOrStallCopy(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  const text = renderedText(screen);
  expect(text).not.toMatch(PROGRESSION_POLICY.hiddenStallCounterPattern);
  expect(text).not.toMatch(PROGRESSION_POLICY.retiredDeloadRoundingPattern);
  expect(text).not.toMatch(/try\s+[12]\s+of\s+3/i);
  expect(text).not.toMatch(/consider lowering/i);
  expect(text).not.toMatch(/try bumping/i);
}

function workSet(
  liftId: CompletedSetRecord['liftId'],
  ordinal: number,
  reps: number,
  targetWeightKg: number
): CompletedSetRecord {
  return {
    liftId,
    role: 'work',
    ordinal,
    reps,
    targetReps: 5,
    targetWeightKg,
  };
}

function plannedSetsForReducedPlan(
  battery: 'half' | 'low',
  workoutId: WorkoutId,
  liftWeights: Record<string, number>
): PlannedSet[] {
  const state = useSessionStore.getState();
  const plan = selectSessionPlan({
    programId: state.programId,
    workoutId,
    battery,
    equipmentConfig: state.equipmentConfig,
    liftWeights,
  });
  return expandPlanSets(plan, liftWeights);
}

function toCompletedSets(sets: readonly PlannedSet[]): CompletedSetRecord[] {
  return sets.map((set) => ({
    liftId: set.liftId,
    role: set.role,
    ordinal: set.ordinal,
    reps: set.reps,
    targetReps: set.reps,
    targetWeightKg: set.weightKg,
  }));
}

function driveActiveSessionToBankedOrChoice(): void {
  for (let guard = 0; guard < 250; guard += 1) {
    const state = useSessionStore.getState();
    if (state.phase === 'banked' || state.phase === 'batteryChoice') {
      return;
    }
    switch (state.phase) {
      case 'active':
        state.completeCurrentSet();
        break;
      case 'rest':
        state.finishRest();
        break;
      case 'breather':
        state.skipBreather();
        break;
      case 'stationShift':
        state.continueStationShift();
        break;
      default:
        return;
    }
  }
  throw new Error('Session did not reach a terminal phase');
}

function expectPlainMaintenanceCue(
  node: { props: Record<string, any> },
  palette: ColorPalette
) {
  const style = flattenedStyle(node);
  expect(style).toMatchObject({
    color: palette.inkSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamilies.regular,
    textAlign: 'left',
  });
  for (const key of [
    'backgroundColor',
    'borderColor',
    'borderWidth',
    'borderRadius',
    'padding',
    'paddingHorizontal',
    'paddingVertical',
  ]) {
    expect(style[key]).toBeUndefined();
  }
  expect(style.color).not.toBe(palette.accentPrimary);
  expect(style.color).not.toBe(palette.selectionInk);
}

describe('Issue #63 progression UI', () => {
  beforeEach(async () => {
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    await clearReentryDismissalStorage();
    resetStore();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('quiet maintenance cue', () => {
    it('renders the maintenance cue only for half/low battery and never on full', async () => {
      const screen = await renderScreen('light');
      const { getByTestId, queryByTestId } = screen;

      expect(queryByTestId('maintenance-cue')).toBeNull();

      await fireEvent.press(getByTestId('battery-option-low'));
      expect(getByTestId('maintenance-cue')).toHaveTextContent(
        getMaintenanceCue('low') ?? ''
      );
      expect(getMaintenanceCue('low')).toBe(MAINTENANCE_CUE_COPY.low);

      await fireEvent.press(getByTestId('battery-option-half'));
      expect(getByTestId('maintenance-cue')).toHaveTextContent(
        getMaintenanceCue('half') ?? ''
      );
      expect(getMaintenanceCue('half')).toBe(MAINTENANCE_CUE_COPY.half);

      await fireEvent.press(getByTestId('battery-option-full'));
      expect(queryByTestId('maintenance-cue')).toBeNull();
      expect(MAINTENANCE_CUE_COPY.full).toBeNull();
    });

    it.each([
      ['light', 360, lightPalette],
      ['light', 390, lightPalette],
      ['dark', 360, darkPalette],
      ['dark', 390, darkPalette],
    ] as const)(
      'styles the maintenance cue as a quiet muted helper in %s at %spx',
      async (theme, width, palette) => {
        resetStore({ battery: 'half' });
        const screen = await renderScreen(theme, width);
        const cue = screen.getByTestId('maintenance-cue');
        expect(cue).toHaveTextContent(getMaintenanceCue('half') ?? '');
        expectPlainMaintenanceCue(cue, palette);
        expectNoPunitiveOrStallCopy(screen);
      }
    );

    it('shows the maintenance cue on the batteryChoice screen for half/low', async () => {
      for (const battery of ['low', 'half'] as const) {
        resetStore({
          phase: 'batteryChoice',
          battery,
          completedSets: [workSet('squat', 1, 5, 20)],
        });
        const screen = await renderScreen('light');
        expect(
          screen.getByTestId('battery-choice-maintenance-cue')
        ).toHaveTextContent(getMaintenanceCue(battery) ?? '');
        expect(getMaintenanceCue(battery)).not.toBeNull();
        await screen.unmount();
      }
    });
  });

  describe('reduced-session batteryChoice screen', () => {
    it.each(['low', 'half'] as const)(
      'appears after the final planned %s set instead of auto-banking, and Finish & bank banks exactly once',
      async (battery: BatteryLevel) => {
        const reducedBattery = battery === 'half' ? 'half' : 'low';
        const liftWeights = { squat: 100 };
        resetStore({
          phase: 'active',
          battery,
          liftWeights,
          stallCounts: { squat: 2 },
        });
        const allSets = plannedSetsForReducedPlan(
          reducedBattery,
          'A',
          liftWeights
        );
        const lastSet = allSets[allSets.length - 1];
        useSessionStore.setState({
          completedSets: toCompletedSets(allSets.slice(0, -1)),
          loadedPlatesPerSideKg: [],
        });

        const screen = await renderScreen('light');
        expect(screen.getByTestId('active-set-screen')).toBeTruthy();
        expect(
          screen.getByText(
            formatActiveSetPill(lastSet.liftName, lastSet)
          )
        ).toBeTruthy();

        await fireEvent.press(screen.getByTestId('done-reps-button'));

        let state = useSessionStore.getState();
        expect(state.phase).toBe('batteryChoice');
        expect(state.sessionsBanked).toBe(0);
        expect(state.workoutId).toBe('A');
        expect(state.lastSession).toBeNull();
        expect(state.sessionHistory).toEqual([]);
        expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
        expect(screen.queryByTestId('banked-screen')).toBeNull();

        const copy = getReducedSessionChoiceCopy(reducedBattery);
        expect(screen.getByTestId('battery-choice-title')).toHaveTextContent(
          copy.title
        );
        expect(screen.getByTestId('battery-choice-body')).toHaveTextContent(
          formatReducedSessionChoiceBody(reducedBattery)
        );
        expect(formatReducedSessionChoiceBody(reducedBattery)).toBe(
          REDUCED_SESSION_CHOICE_COPY[
            reducedBattery === 'low' ? 'lowBody' : 'halfBody'
          ]
        );

        const finish = screen.getByTestId('battery-choice-finish-button');
        const keepGoing = screen.getByTestId(
          'battery-choice-keep-going-button'
        );
        expect(
          within(finish).getByText(REDUCED_SESSION_CHOICE_COPY.finishCta)
        ).toBeTruthy();
        expect(finish.props.accessibilityLabel).toBe(
          copy.finishAccessibilityLabel
        );
        expect(
          within(keepGoing).getByText(REDUCED_SESSION_CHOICE_COPY.keepGoingCta)
        ).toBeTruthy();
        expect(keepGoing.props.accessibilityLabel).toBe(
          copy.keepGoingAccessibilityLabel
        );
        expect(flattenedStyle(finish).backgroundColor).toBe(
          lightPalette.accentPrimary
        );
        expect(flattenedStyle(keepGoing).backgroundColor).toBe(
          lightPalette.card
        );
        expect(flattenedStyle(keepGoing).borderColor).not.toBe(
          lightPalette.accentPrimary
        );
        expect(flattenedStyle(finish).minHeight).toBeGreaterThanOrEqual(44);
        expect(flattenedStyle(keepGoing).minHeight).toBeGreaterThanOrEqual(44);
        expect(screen.queryByText('✓')).toBeNull();
        expectNoPunitiveOrStallCopy(screen);

        await fireEvent.press(finish);

        state = useSessionStore.getState();
        expect(state.phase).toBe('banked');
        expect(state.sessionsBanked).toBe(1);
        expect(state.workoutId).toBe('B');
        expect(state.sessionHistory).toHaveLength(1);
        expect(state.lastSession?.battery).toBe(reducedBattery);
        expect(state.liftWeights).toEqual(liftWeights);
        expect(state.stallCounts).toEqual({ squat: 2 });
        expect(screen.getByTestId('banked-screen')).toBeTruthy();
        expect(
          screen.getByText(
            formatSessionCompletePill(
              BATTERY_META[battery].label,
              'A'
            )
          )
        ).toBeTruthy();
        expectNoPunitiveOrStallCopy(screen);

        // Finish & bank / keepGoing are idempotent no-ops once banked.
        await act(async () => {
          useSessionStore.getState().finishReducedSession();
          useSessionStore.getState().keepGoing();
          useSessionStore.getState().ensureSessionCommitted();
        });
        expect(useSessionStore.getState().sessionsBanked).toBe(1);
        expect(useSessionStore.getState().workoutId).toBe('B');
        expect(useSessionStore.getState().sessionHistory).toHaveLength(1);
      }
    );

    it('Keep going extends half battery into the remaining full plan and banks once with maintenance rules', async () => {
      const liftWeights = { squat: 100 };
      resetStore({
        phase: 'active',
        battery: 'half',
        liftWeights,
        stallCounts: { squat: 2 },
      });
      const reducedSets = plannedSetsForReducedPlan(
        'half',
        'A',
        liftWeights
      );
      const lastReduced = reducedSets[reducedSets.length - 1];
      useSessionStore.setState({
        completedSets: toCompletedSets(reducedSets.slice(0, -1)),
        loadedPlatesPerSideKg: [],
      });

      const screen = await renderScreen('light');
      await fireEvent.press(screen.getByTestId('done-reps-button'));
      expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
      expect(
        screen.getByTestId('battery-choice-body')
      ).toHaveTextContent(
        formatReducedSessionChoiceBody('half')
      );
      expect(lastReduced.liftId).toBe('barbell-row');

      await fireEvent.press(
        screen.getByTestId('battery-choice-keep-going-button')
      );

      let state = useSessionStore.getState();
      expect(state.phase).toBe('active');
      expect(state.sessionExtended).toBe(true);
      expect(state.battery).toBe('half');
      expect(screen.getByTestId('active-set-screen')).toBeTruthy();
      expect(
        screen.getByText(
          formatActiveSetPill(LIFT_NAMES.squat, {
            role: 'work',
            ordinal: 4,
            totalInRole: 5,
          })
        )
      ).toBeTruthy();
      expect(
        screen.getByText(formatRepsWeight(5, 100))
      ).toBeTruthy();
      expect(
        selectSessionPlan(state).exercises.map((exercise) => [
          exercise.liftId,
          exercise.workSets,
        ])
      ).toEqual([
        ['squat', 5],
        ['bench-press', 5],
        ['barbell-row', 5],
      ]);

      await act(async () => {
        driveActiveSessionToBankedOrChoice();
      });

      state = useSessionStore.getState();
      expect(state.phase).toBe('banked');
      expect(state.sessionExtended).toBe(false);
      expect(state.sessionsBanked).toBe(1);
      expect(state.workoutId).toBe('B');
      expect(state.lastSession?.battery).toBe('half');
      expect(state.liftWeights).toEqual(liftWeights);
      expect(state.stallCounts).toEqual({ squat: 2 });
      const squatLog = state.lastSession?.liftLogs?.find(
        (entry) => entry.liftId === 'squat'
      );
      expect(squatLog).toMatchObject({
        liftId: 'squat',
        batteryMode: 'half',
        targetWeight: 100,
        prescribedSets: 5,
        outcome: 'complete',
      });
      expect(squatLog?.completedReps).toEqual([5, 5, 5, 5, 5]);
      await flushLedgerPersistence();
      await flushProgressionPersistence();
      expect(useSessionStore.getState().sessionsBanked).toBe(1);
    });

    it.each([
      ['light', 360, lightPalette],
      ['light', 390, lightPalette],
      ['dark', 360, darkPalette],
      ['dark', 390, darkPalette],
    ] as const)(
      'renders the calm batteryChoice card and action hierarchy in %s at %spx',
      async (theme, width, palette) => {
        resetStore({
          phase: 'batteryChoice',
          battery: 'low',
          completedSets: [workSet('squat', 1, 5, 20)],
        });
        const screen = await renderScreen(theme, width);

        expect(screen.getByTestId('battery-choice-screen')).toBeTruthy();
        const card = screen.getByTestId('battery-choice-card');
        expect(flattenedStyle(card)).toMatchObject({
          backgroundColor: palette.card,
          borderColor: palette.border,
        });
        expect(
          flattenedStyle(screen.getByTestId('battery-choice-title'))
        ).toMatchObject({ color: palette.inkPrimary });
        expect(
          flattenedStyle(screen.getByTestId('battery-choice-body'))
        ).toMatchObject({ color: palette.inkSecondary });
        expect(
          flattenedStyle(screen.getByTestId('battery-choice-finish-button'))
            .backgroundColor
        ).toBe(palette.accentPrimary);
        const keepGoing = screen.getByTestId(
          'battery-choice-keep-going-button'
        );
        expect(flattenedStyle(keepGoing).backgroundColor).toBe(palette.card);
        expect(flattenedStyle(keepGoing).borderColor).toBe(palette.border);
        expect(flattenedStyle(keepGoing).minHeight).toBeGreaterThanOrEqual(44);
        expect(
          flattenedStyle(screen.getByTestId('battery-choice-actions')).gap
        ).toBe(8);
        expectNoPunitiveOrStallCopy(screen);
      }
    );
  });

  describe('deload notice', () => {
    function seedBanked(
      overrides: Record<string, unknown> = {}
    ): CompletedSetRecord[] {
      const completedSets = [workSet('squat', 1, 4, 70)];
      resetStore({
        phase: 'banked',
        battery: 'full',
        workoutId: 'A',
        completedSets,
        sessionsBanked: 1,
        lifetimeBankKg: 280,
        ...overrides,
      });
      return completedSets;
    }

    it('renders plain loadable-weight deload notice copy with the new target load only when a pending deload exists', async () => {
      seedBanked({
        pendingDeloads: [
          {
            liftId: 'squat',
            liftName: 'Squat',
            previousWeightKg: 70,
            newWeightKg: 62.5,
            message: DELOAD_MESSAGE,
          },
        ],
      });
      const screen = await renderScreen('light');

      const card = screen.getByTestId('deload-message-squat');
      expect(
        within(card).getByTestId('deload-caption-squat')
      ).toHaveTextContent(DELOAD_NOTICE_COPY.caption);
      expect(within(card).getByTestId('deload-notice-squat')).toHaveTextContent(
        formatDeloadNotice(62.5)
      );
      expect(
        within(card).getByTestId('deload-notice-squat')
      ).toHaveTextContent(new RegExp(PROGRESSION_POLICY.deloadRoundingPhrase));
      expect(within(card).getByTestId('deload-notice-squat')).toHaveTextContent(
        /62\.5 kg/
      );
      expect(
        within(card).getByTestId('deload-weight-change-squat')
      ).toHaveTextContent(
        formatDeloadWeightChange('Squat', 70, 62.5)
      );
      expect(renderedText(screen)).not.toMatch(
        PROGRESSION_POLICY.retiredDeloadRoundingPattern
      );
      expect(card).not.toHaveTextContent(/✓/);
      expect(card).not.toHaveTextContent(PROGRESSION_POLICY.bannedShameTerms[0]);
      expect(card).not.toHaveTextContent('💪');
      expect(card).not.toHaveTextContent('🎉');
    });

    it('renders a floor deload notice at the configured empty bar weight', async () => {
      seedBanked({
        pendingDeloads: [
          {
            liftId: 'squat',
            liftName: 'Squat',
            previousWeightKg: 20,
            newWeightKg: 20,
            message: DELOAD_MESSAGE,
          },
        ],
      });
      const screen = await renderScreen('dark');

      expect(screen.getByTestId('deload-notice-squat')).toHaveTextContent(
        formatDeloadNotice(20)
      );
      expect(screen.getByTestId('deload-notice-squat')).toHaveTextContent(
        /20 kg/
      );
      expect(
        screen.getByTestId('deload-weight-change-squat')
      ).toHaveTextContent(formatDeloadWeightChange('Squat', 20, 20));
    });

    it('does not render a deload notice when no deload outcome is pending', async () => {
      seedBanked({ pendingDeloads: [] });
      const screen = await renderScreen('light');

      expect(screen.queryByTestId(/^deload-message-/)).toBeNull();
      expect(screen.queryByTestId(/^deload-notice-/)).toBeNull();
      expect(renderedText(screen)).not.toMatch(
        PROGRESSION_POLICY.retiredDeloadRoundingPattern
      );
    });
  });

  describe('hidden stall counter and legacy-state safety', () => {
    it('never renders running stall counts, shortfall nudges, or retired deload wording across session phases', async () => {
      resetStore({
        phase: 'launch',
        battery: 'low',
        liftWeights: { squat: 100 },
        stallCounts: { squat: 2 },
      });
      const launch = await renderScreen('light');
      expectNoPunitiveOrStallCopy(launch);
      await launch.unmount();

      const warmupsForSquat = (battery: BatteryLevel) => {
        const state = useSessionStore.getState();
        const plan = generateSessionPlan(
          'stronglifts-5x5',
          'A',
          battery,
          {
            barWeightKg: state.equipmentConfig.barWeightKg,
            availablePlatesKg: state.equipmentConfig.availablePlatesKg,
            platePairLimits: state.equipmentConfig.platePairLimits,
            maxLoadKg: state.equipmentConfig.maxLoadKg,
          },
          state.liftWeights
        );
        return expandPlanSets(plan, state.liftWeights)
          .filter(
            (set) => set.liftId === 'squat' && set.role === 'warmup'
          )
          .map((set) => ({
            liftId: set.liftId,
            role: set.role,
            ordinal: set.ordinal,
            reps: set.reps,
            targetReps: set.reps,
            targetWeightKg: set.weightKg,
          }));
      };

      // Active low set (final planned work set up next).
      resetStore({
        phase: 'active',
        battery: 'low',
        liftWeights: { squat: 100 },
        stallCounts: { squat: 2 },
      });
      useSessionStore.setState({
        completedSets: warmupsForSquat('low'),
        loadedPlatesPerSideKg: [],
      });
      const activeLow = await renderScreen('light');
      expect(activeLow.getByTestId('active-set-screen')).toBeTruthy();
      expectNoPunitiveOrStallCopy(activeLow);
      await activeLow.unmount();

      // Rest screen after a short work set on a full session.
      resetStore({
        phase: 'rest',
        battery: 'full',
        liftWeights: { squat: 100 },
        stallCounts: { squat: 2 },
        restEndsAt: Date.now() + REST_DURATION_MS,
        restDurationMs: REST_DURATION_MS,
        completedSets: [
          ...warmupsForSquat('full'),
          workSet('squat', 1, 4, 100),
        ],
        lastSetFeedback: {
          liftId: 'squat',
          liftName: 'Squat',
          role: 'work',
          actualReps: 4,
          targetReps: 5,
          message: 'short',
        },
      });
      const rest = await renderScreen('light');
      expect(rest.getByTestId('rest-timer-screen')).toBeTruthy();
      expectNoPunitiveOrStallCopy(rest);
      await rest.unmount();

      // Pre-work breather.
      resetStore({
        phase: 'breather',
        battery: 'low',
        liftWeights: { squat: 100 },
        stallCounts: { squat: 2 },
        breatherEndsAt: Date.now() + 60_000,
        completedSets: warmupsForSquat('low'),
        loadedPlatesPerSideKg: [25, 20, 5],
      });
      const breather = await renderScreen('light');
      expect(breather.getByTestId('breather-screen')).toBeTruthy();
      expectNoPunitiveOrStallCopy(breather);
      await breather.unmount();

      // Station shift.
      resetStore({
        phase: 'stationShift',
        battery: 'half',
        liftWeights: { squat: 100 },
        stallCounts: { squat: 2 },
        loadedPlatesPerSideKg: [25, 20, 5],
        completedSets: toCompletedSets(
          plannedSetsForReducedPlan('half', 'A', { squat: 100 }).filter(
            (set) => set.liftId === 'squat'
          )
        ),
        pendingStationShift: {
          fromLiftId: 'squat',
          toLiftId: 'bench-press',
          fromWeightKg: 100,
          toWeightKg: 20,
          nextReps: 5,
        },
      });
      const shift = await renderScreen('light');
      expect(shift.getByTestId('station-shift-screen')).toBeTruthy();
      expectNoPunitiveOrStallCopy(shift);
      await shift.unmount();

      // batteryChoice.
      resetStore({
        phase: 'batteryChoice',
        battery: 'low',
        liftWeights: { squat: 100 },
        stallCounts: { squat: 2 },
        completedSets: [workSet('squat', 1, 5, 100)],
      });
      const choice = await renderScreen('light');
      expect(choice.getByTestId('battery-choice-screen')).toBeTruthy();
      expectNoPunitiveOrStallCopy(choice);
      await choice.unmount();

      // Completion summary after a full-session shortfall with an existing stall streak.
      resetStore({
        phase: 'banked',
        battery: 'full',
        liftWeights: { squat: 100 },
        stallCounts: { squat: 2 },
        completedSets: [workSet('squat', 1, 4, 100)],
        sessionsBanked: 1,
        lifetimeBankKg: 280,
      });
      const banked = await renderScreen('light');
      expect(banked.getByTestId('banked-screen')).toBeTruthy();
      expectNoPunitiveOrStallCopy(banked);
      await banked.unmount();
    });

    it('renders legacy session and progression payloads safely without crashing', async () => {
      const legacyLastSession = {
        id: 'legacy-session',
        programId: 'stronglifts-5x5',
        workoutId: 'A',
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
        addedKg: 100,
        effort: 'solid',
        note: '',
        safeBonus: false,
        nextUpWorkoutId: 'B',
        nextUpLabel: 'up-next',
        bankedAt: '2026-01-01T10:00:00.000Z',
      };
      resetStore({
        phase: 'launch',
        battery: 'low',
        liftWeights: {},
        stallCounts: undefined,
        sessionsBanked: 1,
        lastSession: legacyLastSession,
        sessionHistory: [legacyLastSession],
      });
      const launch = await renderScreen('dark');
      expect(launch.getByTestId('launch-screen')).toBeTruthy();
      expect(launch.getByTestId('maintenance-cue')).toHaveTextContent(
        getMaintenanceCue('low') ?? ''
      );
      expectNoPunitiveOrStallCopy(launch);
      await launch.unmount();

      resetStore({
        phase: 'banked',
        battery: 'low',
        liftWeights: {},
        stallCounts: undefined,
        sessionsBanked: 1,
        lifetimeBankKg: 100,
        completedSets: legacyLastSession.completedSets,
        lastSession: legacyLastSession,
        sessionHistory: [legacyLastSession],
      });
      const banked = await renderScreen('light');
      expect(banked.getByTestId('banked-screen')).toBeTruthy();
      expect(banked.queryByTestId(/^deload-message-/)).toBeNull();
      expect(banked.getByTestId('hero-lift-row-squat')).toBeTruthy();
      expectNoPunitiveOrStallCopy(banked);
    });
  });
});
