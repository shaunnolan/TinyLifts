import React from 'react';
import { BackHandler, Keyboard, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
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
  PAUSE_WORKOUT_SHEET_COLORS,
  PAUSE_WORKOUT_SHEET_RADIUS,
  PauseWorkoutSheet,
} from '../components/PauseWorkoutSheet';
import { ACTIVE_SET_COPY } from '../copy/activeSetCopy';
import {
  PAUSE_WORKOUT_COPY,
} from '../copy/recoveryCopy';
import { SESSION_COMPLETE_COPY } from '../copy/sessionCompleteCopy';
import { formatRestTime } from '../rest/restTimer';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  REST_CUE_NOTIFICATION_IDENTIFIER,
  flushRestCueNotificationQueue,
} from '../notifications/restCueNotification';
import {
  PlannedSet,
  expandPlanSets,
} from '../program/programEngine';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  selectSessionPlan,
  selectSessionStateForWidget,
  selectUnfinishedWorkoutSession,
  useSessionStore,
} from '../store/sessionStore';
import {
  flushActiveSessionPersistence,
  loadActiveSession,
} from '../storage/activeSessionStorage';
import {
  flushLedgerPersistence,
  loadLifetimeLedger,
} from '../storage/ledgerStorage';
import { flushProgressionPersistence } from '../storage/progressionStorage';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  lightPalette,
  radii,
  touchTargets,
} from '../theme/tokens';
import {
  buildDefaultWidgetSnapshot,
  buildWidgetSnapshot,
} from '../widget/widgetNextAction';

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');
const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);

type BackPressHandler = () => boolean | null | undefined;
let backHandlers: BackPressHandler[] = [];

function installBackHandlerSpy() {
  backHandlers = [];
  jest
    .spyOn(BackHandler, 'addEventListener')
    .mockImplementation(((_eventName: string, handler: BackPressHandler) => {
      backHandlers.push(handler);
      return {
        remove: () => {
          backHandlers = backHandlers.filter((entry) => entry !== handler);
        },
      };
    }) as never);
}

async function pressHardwareBack(): Promise<boolean> {
  let handled = false;
  await act(async () => {
    for (let index = backHandlers.length - 1; index >= 0; index -= 1) {
      if (backHandlers[index]()) {
        handled = true;
        return;
      }
    }
  });
  return handled;
}

async function renderScreen(theme: 'light' | 'dark' = 'light', width = 390) {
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

async function renderPauseSheet(options: {
  theme?: 'light' | 'dark';
  width?: number;
  visible?: boolean;
  onRequestClose?: () => void;
  onSaveAndLeave?: () => void;
  onDiscard?: () => void;
}) {
  const onRequestClose = jest.fn(options.onRequestClose ?? (() => {}));
  const onSaveAndLeave = jest.fn(options.onSaveAndLeave ?? (() => {}));
  const onDiscard = jest.fn(options.onDiscard ?? (() => {}));
  const screen = await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: options.width ?? 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider initialPreference={options.theme ?? 'light'}>
        <PauseWorkoutSheet
          visible={options.visible ?? true}
          onRequestClose={onRequestClose}
          onSaveAndLeave={onSaveAndLeave}
          onDiscard={onDiscard}
        />
      </ThemeProvider>
    </SafeAreaProvider>
  );
  return { screen, onRequestClose, onSaveAndLeave, onDiscard };
}

function resetStore(overrides: Record<string, unknown> = {}) {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    targetWeightKg: 20,
    liftWeights: {},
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
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    sessionEffort: DEFAULT_EFFORT_LEVEL,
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

function firstWorkSetIndexFor(liftId: PlannedSet['liftId']) {
  return plannedSets().findIndex(
    (set) => set.liftId === liftId && set.role === 'work' && set.ordinal === 1
  );
}

function lastLiftSetIndex(liftId: PlannedSet['liftId']) {
  const sets = plannedSets()
    .map((set, index) => ({ set, index }))
    .filter(({ set }) => set.liftId === liftId);
  return sets[sets.length - 1].index;
}

function finalWarmupIndexFor(liftId: PlannedSet['liftId']) {
  const sets = plannedSets()
    .map((set, index) => ({ set, index }))
    .filter(({ set }) => set.liftId === liftId && set.role === 'warmup');
  return sets[sets.length - 1].index;
}

async function flushAll() {
  await act(async () => {
    await flushActiveSessionPersistence();
    await flushRestCueNotificationQueue();
    await flushLedgerPersistence();
    await flushProgressionPersistence();
  });
  await act(async () => {
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
  });
}

async function seedRestAfterWorkSet(reps = 5) {
  usePreferencesStore.setState({
    cueMode: 'sound-and-haptics',
    preworkBreatherEnabled: false,
  });
  resetStore({ battery: 'half' });
  useSessionStore.getState().startEmptyBar();
  advanceToSetIndex(firstWorkSetIndexFor('squat'));
  const screen = await renderScreen('light');
  if (reps === 5) {
    await fireEvent.press(screen.getByTestId('done-reps-button'));
  } else {
    await fireEvent.press(screen.getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(screen.getByTestId(`rep-option-${reps}`));
  }
  await flushAll();
  return screen;
}

describe('Pause workout sheet component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders nothing when hidden', async () => {
    const { screen } = await renderPauseSheet({ visible: false });
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.queryByTestId('pause-workout-sheet')).toBeNull();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'matches WeightAdjustSheet chrome, tokens, accessibility, and 44px targets in %s at %spx',
    async (theme, width) => {
      const { screen } = await renderPauseSheet({ theme, width });
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const sheetColors = PAUSE_WORKOUT_SHEET_COLORS[theme];

      const modal = screen.getByTestId('pause-workout-modal');
      expect(modal.props.visible).toBe(true);
      expect(modal.props.transparent).toBe(true);
      const sheet = screen.getByTestId('pause-workout-sheet');
      expect(sheet.props.accessibilityViewIsModal).toBe(true);
      expect(flattenedStyle(sheet)).toMatchObject({
        backgroundColor: sheetColors.surface,
        borderTopLeftRadius: PAUSE_WORKOUT_SHEET_RADIUS,
        borderTopRightRadius: PAUSE_WORKOUT_SHEET_RADIUS,
      });
      expect(PAUSE_WORKOUT_SHEET_RADIUS).toBe(24);
      expect(
        flattenedStyle(screen.getByTestId('pause-workout-handle'))
      ).toMatchObject({ backgroundColor: sheetColors.handle });
      expect(
        flattenedStyle(
          screen.getByTestId('pause-workout-backdrop', {
            includeHiddenElements: true,
          })
        )
      ).toMatchObject({ backgroundColor: sheetColors.scrim });

      const title = screen.getByTestId('pause-workout-title');
      expect(title).toHaveTextContent(PAUSE_WORKOUT_COPY.title);
      expect(title.props.accessibilityRole).toBe('header');
      expect(flattenedStyle(title)).toMatchObject({
        color: palette.inkPrimary,
      });

      const keepLifting = screen.getByTestId('pause-keep-lifting-button');
      expect(keepLifting.props.accessibilityRole).toBe('button');
      expect(keepLifting.props.accessibilityLabel).toBe(
        PAUSE_WORKOUT_COPY.keepLifting
      );
      expect(flattenedStyle(keepLifting)).toMatchObject({
        backgroundColor: palette.accentPrimary,
        minHeight: touchTargets.primaryButton,
        borderRadius: radii.button,
      });
      expect(
        within(keepLifting).getByText(PAUSE_WORKOUT_COPY.keepLifting)
      ).toBeTruthy();
      expect(
        flattenedStyle(
          within(keepLifting).getByText(PAUSE_WORKOUT_COPY.keepLifting)
        ).color
      ).toBe(palette.inkOnAccent);

      const saveAndLeave = screen.getByTestId('pause-save-leave-button');
      expect(saveAndLeave.props.accessibilityRole).toBe('button');
      expect(saveAndLeave.props.accessibilityLabel).toBe(
        PAUSE_WORKOUT_COPY.saveAndLeave
      );
      const saveStyle = flattenedStyle(saveAndLeave);
      expect(saveStyle).toMatchObject({
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
        minHeight: touchTargets.primaryButton,
        borderRadius: radii.button,
      });
      expect(saveStyle.backgroundColor).not.toBe(palette.accentPrimary);
      expect(
        flattenedStyle(
          within(saveAndLeave).getByText(PAUSE_WORKOUT_COPY.saveAndLeave)
        ).color
      ).toBe(palette.inkSecondary);

      const discard = screen.getByTestId('pause-discard-button');
      expect(discard.props.accessibilityRole).toBe('button');
      expect(discard.props.accessibilityLabel).toBe(
        PAUSE_WORKOUT_COPY.discardWorkout
      );
      const discardStyle = flattenedStyle(discard);
      expect(Number(discardStyle.minHeight)).toBeGreaterThanOrEqual(44);
      expect(discardStyle.backgroundColor).toBe('transparent');
      expect(
        flattenedStyle(
          within(discard).getByText(PAUSE_WORKOUT_COPY.discardWorkout)
        ).color
      ).toBe(palette.destructive);
    }
  );

  it('runs the in-sheet discard confirm step with destructive Discard and neutral Keep lifting', async () => {
    const { screen, onRequestClose, onSaveAndLeave, onDiscard } =
      await renderPauseSheet({ theme: 'light' });
    const palette = lightPalette;

    await fireEvent.press(screen.getByTestId('pause-save-leave-button'));
    expect(onSaveAndLeave).toHaveBeenCalledTimes(1);
    expect(onRequestClose).not.toHaveBeenCalled();
    expect(onDiscard).not.toHaveBeenCalled();

    onSaveAndLeave.mockClear();
    await fireEvent.press(screen.getByTestId('pause-discard-button'));
    expect(onDiscard).not.toHaveBeenCalled();
    expect(screen.queryByTestId('pause-workout-actions')).toBeNull();
    expect(
      screen.getByTestId('pause-workout-confirm-actions')
    ).toBeTruthy();
    expect(screen.getByTestId('pause-workout-title')).toHaveTextContent(
      PAUSE_WORKOUT_COPY.discardConfirmTitle
    );

    const confirmKeep = screen.getByTestId(
      'pause-confirm-keep-lifting-button'
    );
    expect(confirmKeep.props.accessibilityLabel).toBe(
      PAUSE_WORKOUT_COPY.discardConfirmKeepLifting
    );
    expect(flattenedStyle(confirmKeep)).toMatchObject({
      backgroundColor: palette.card,
      borderColor: palette.border,
      borderWidth: 1,
      minHeight: touchTargets.primaryButton,
    });
    expect(flattenedStyle(confirmKeep).backgroundColor).not.toBe(
      palette.accentPrimary
    );

    const confirmDiscard = screen.getByTestId(
      'pause-confirm-discard-button'
    );
    expect(confirmDiscard.props.accessibilityLabel).toBe(
      PAUSE_WORKOUT_COPY.discardConfirmAction
    );
    expect(
      flattenedStyle(confirmDiscard).backgroundColor
    ).not.toBe(palette.accentPrimary);
    expect(
      flattenedStyle(
        within(confirmDiscard).getByText(
          PAUSE_WORKOUT_COPY.discardConfirmAction
        )
      ).color
    ).toBe(palette.destructive);
    expect(
      Number(flattenedStyle(confirmDiscard).minHeight)
    ).toBeGreaterThanOrEqual(44);

    // Confirm-step Keep lifting closes via Keep lifting semantics.
    await fireEvent.press(confirmKeep);
    expect(onRequestClose).toHaveBeenCalledTimes(1);
    expect(onDiscard).not.toHaveBeenCalled();

    // Confirm-step Discard performs the discard callback exactly once.
    onRequestClose.mockClear();
    await fireEvent.press(screen.getByTestId('pause-discard-button'));
    await fireEvent.press(
      screen.getByTestId('pause-confirm-discard-button')
    );
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(onRequestClose).not.toHaveBeenCalled();
  });

  it('dismisses as Keep lifting via backdrop and Modal requestClose (Escape/back)', async () => {
    const { screen, onRequestClose, onSaveAndLeave, onDiscard } =
      await renderPauseSheet({ theme: 'light' });

    await fireEvent.press(
      screen.getByTestId('pause-workout-backdrop', {
        includeHiddenElements: true,
      })
    );
    expect(onRequestClose).toHaveBeenCalledTimes(1);

    await fireEvent(screen.getByTestId('pause-workout-modal'), 'requestClose');
    expect(onRequestClose).toHaveBeenCalledTimes(2);
    expect(onSaveAndLeave).not.toHaveBeenCalled();
    expect(onDiscard).not.toHaveBeenCalled();
  });
});

describe('Android back handling across session screens', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    installBackHandlerSpy();
    await flushActiveSessionPersistence();
    await flushRestCueNotificationQueue();
    await flushLedgerPersistence();
    await flushProgressionPersistence();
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

  it('keeps default Launch behavior: back is not intercepted and no sheet opens', async () => {
    const screen = await renderScreen('light');
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(backHandlers.length).toBeGreaterThan(0);

    expect(await pressHardwareBack()).toBe(false);
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(useSessionStore.getState().phase).toBe('launch');
  });

  it('returns straight from Screen 2 with 0 logged sets to Launch with no confirmation sheet', async () => {
    const screen = await renderScreen('light');
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toEqual([]);
    expect(await loadActiveSession()).not.toBeNull();
    mockedCancel.mockClear();

    expect(await pressHardwareBack()).toBe(true);
    await flushAll();

    const state = useSessionStore.getState();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.queryByTestId('active-set-screen')).toBeNull();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(state.phase).toBe('launch');
    expect(state.completedSets).toEqual([]);
    expect(state.lastSetUndo).toBeNull();
    expect(state.savedActiveSession).toBeNull();
    expect(state.workoutId).toBe('A');
    expect(state.sessionsBanked).toBe(0);
    expect(state.lifetimeBankKg).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.lastSession).toBeNull();
    expect(state.liftWeights).toEqual({});
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      buildWidgetSnapshot(
        selectSessionStateForWidget(useSessionStore.getState())
      ).nextLabel
    ).toBe(buildDefaultWidgetSnapshot().nextLabel);
  });

  it('opens the calm Pause workout sheet on Screen 2 with >=1 set; Keep lifting, backdrop, and requestClose leave state untouched', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    const completedBefore = [
      ...useSessionStore.getState().completedSets,
    ];
    const screen = await renderScreen('light');
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();

    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    expect(screen.getByTestId('pause-workout-sheet')).toBeTruthy();
    expect(
      flattenedStyle(screen.getByTestId('pause-workout-sheet'))
    ).toMatchObject({
      backgroundColor: PAUSE_WORKOUT_SHEET_COLORS.light.surface,
      borderTopLeftRadius: PAUSE_WORKOUT_SHEET_RADIUS,
      borderTopRightRadius: PAUSE_WORKOUT_SHEET_RADIUS,
    });
    expect(screen.getByTestId('pause-workout-title')).toHaveTextContent(
      PAUSE_WORKOUT_COPY.title
    );
    // Screen 2's existing Bank today exit stays separate from Save & leave.
    expect(PAUSE_WORKOUT_COPY.saveAndLeave).not.toBe(
      ACTIVE_SET_COPY.bankToday
    );
    expect(screen.getByTestId('bank-today-button')).toBeTruthy();
    const activeRoot = within(screen.getByTestId('active-set-screen'));
    expect(activeRoot.getByTestId('bank-today-button')).toBeTruthy();
    expect(
      activeRoot.getByText(ACTIVE_SET_COPY.bankToday)
    ).toBeTruthy();
    expect(
      flattenedStyle(screen.getByTestId('pause-keep-lifting-button'))
        .backgroundColor
    ).toBe(lightPalette.accentPrimary);

    // Primary Keep lifting closes and resumes where the user left off.
    await fireEvent.press(screen.getByTestId('pause-keep-lifting-button'));
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(useSessionStore.getState().completedSets).toEqual(
      completedBefore
    );
    expect(useSessionStore.getState().phase).toBe('active');

    // Backdrop dismisses as Keep lifting.
    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('pause-workout-backdrop', {
        includeHiddenElements: true,
      })
    );
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(useSessionStore.getState().completedSets).toEqual(
      completedBefore
    );

    // Escape / hardware back through Modal requestClose = Keep lifting.
    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    await fireEvent(screen.getByTestId('pause-workout-modal'), 'requestClose');
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(useSessionStore.getState().completedSets).toEqual(
      completedBefore
    );

    // Hardware back while the sheet is open also behaves as Keep lifting.
    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    expect(await pressHardwareBack()).toBe(true);
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toEqual(
      completedBefore
    );
  });

  it.each([
    ['pre-work breather', 'breather-screen', 'low', 'breather'],
    ['rest timer', 'rest-timer-screen', 'half', 'rest'],
    ['station shift', 'station-shift-screen', 'half', 'stationShift'],
    [
      'exercise transition rest card',
      'transition-rest-screen',
      'half',
      'transitionRest',
    ],
  ] as const)(
    'opens the Pause workout sheet on %s and Keep lifting returns unchanged',
    async (_label, screenTestId, battery, seedKind) => {
      if (seedKind === 'breather') {
        usePreferencesStore.setState({ preworkBreatherEnabled: true });
        resetStore({ battery: 'low', liftWeights: { squat: 70 } });
        useSessionStore.getState().startEmptyBar();
        advanceToSetIndex(finalWarmupIndexFor('squat'));
        useSessionStore.getState().completeCurrentSet();
      } else if (seedKind === 'rest') {
        usePreferencesStore.setState({ preworkBreatherEnabled: false });
        resetStore({ battery: 'half', liftWeights: { squat: 70 } });
        useSessionStore.getState().startEmptyBar();
        advanceToSetIndex(firstWorkSetIndexFor('squat'));
        useSessionStore.getState().completeCurrentSet(5);
      } else if (seedKind === 'stationShift') {
        resetStore({ battery: 'half', liftWeights: { squat: 70 } });
        useSessionStore.getState().startEmptyBar();
        advanceToSetIndex(lastLiftSetIndex('squat'));
        useSessionStore.getState().completeCurrentSet(5);
      } else {
        resetStore({ battery: 'half', liftWeights: { squat: 70 } });
        useSessionStore.getState().startEmptyBar();
        advanceToSetIndex(lastLiftSetIndex('squat'));
        useSessionStore.getState().completeCurrentSet(5);
        useSessionStore.getState().continueStationShift();
      }
      const endBefore = useSessionStore.getState();
      const completedBefore = [...endBefore.completedSets];
      const restEndsAtBefore = endBefore.restEndsAt;
      const breatherEndsAtBefore = endBefore.breatherEndsAt;

      const screen = await renderScreen('light');
      await flushAll();
      expect(screen.getByTestId(screenTestId)).toBeTruthy();

      expect(await pressHardwareBack()).toBe(true);
      expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('pause-keep-lifting-button'));

      expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
      expect(screen.getByTestId(screenTestId)).toBeTruthy();
      const state = useSessionStore.getState();
      expect(state.phase).toBe(endBefore.phase);
      expect(state.completedSets).toEqual(completedBefore);
      expect(state.restEndsAt).toBe(restEndsAtBefore);
      expect(state.breatherEndsAt).toBe(breatherEndsAtBefore);
      await screen.unmount();
    }
  );

  it('Keep lifting leaves the rest timer running from its wall-clock end timestamp', async () => {
    const screen = await seedRestAfterWorkSet(5);
    const restEndsAt = baseTime + REST_DURATION_MS;
    expect(useSessionStore.getState().restEndsAt).toBe(restEndsAt);
    expect(screen.getByTestId('rest-timer-display')).toHaveTextContent(
      formatRestTime(REST_DURATION_MS)
    );
    mockedCancel.mockClear();

    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pause-keep-lifting-button'));
    await flushAll();

    expect(useSessionStore.getState().restEndsAt).toBe(restEndsAt);
    expect(mockedCancel).not.toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );

    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(useSessionStore.getState().restEndsAt).toBe(restEndsAt);
    expect(screen.getByTestId('rest-timer-display')).toHaveTextContent(
      formatRestTime(REST_DURATION_MS - 10_000)
    );
  });

  it('Save & leave persists the active session as-is, cancels the pending T-minus cue, and returns to Launch without banking', async () => {
    const screen = await seedRestAfterWorkSet(5);
    const stateBefore = useSessionStore.getState();
    expect(stateBefore.phase).toBe('rest');
    expect(stateBefore.restCueScheduledFor).not.toBeNull();
    const completedBefore = [...stateBefore.completedSets];
    const platesBefore = [...stateBefore.loadedPlatesPerSideKg];
    mockedCancel.mockClear();

    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pause-save-leave-button'));
    await flushAll();

    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.completedSets).toEqual([]);
    expect(state.restEndsAt).toBeNull();
    expect(state.restCueScheduledFor).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(state.workoutId).toBe('A');
    expect(state.sessionsBanked).toBe(0);
    expect(state.lifetimeBankKg).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.lastSession).toBeNull();
    const saved = selectUnfinishedWorkoutSession(state);
    expect(saved).toMatchObject({
      phase: 'rest',
      completedSets: completedBefore,
      loadedPlatesPerSideKg: platesBefore,
      restCueScheduledFor: null,
    });
    expect(await loadActiveSession()).toEqual(saved);
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      buildWidgetSnapshot(
        selectSessionStateForWidget(useSessionStore.getState())
      ).nextLabel
    ).toBe(buildDefaultWidgetSnapshot().nextLabel);
  });

  it('Discard workout requires in-sheet confirmation, cancel keeps the session, and Discard clears session/cues without history or rotation change', async () => {
    const screen = await seedRestAfterWorkSet(3);
    const before = useSessionStore.getState();
    expect(before.phase).toBe('rest');
    expect(before.lastSetFeedback).not.toBeNull();
    expect(before.lastSetUndo).not.toBeNull();
    expect(before.restCueScheduledFor).not.toBeNull();
    const completedBefore = [...before.completedSets];
    const restEndsAtBefore = before.restEndsAt;
    mockedCancel.mockClear();

    expect(await pressHardwareBack()).toBe(true);
    expect(screen.getByTestId('pause-workout-modal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pause-discard-button'));
    expect(screen.getByTestId('pause-workout-title')).toHaveTextContent(
      PAUSE_WORKOUT_COPY.discardConfirmTitle
    );
    // Accidental confirm tap canceled: everything stays intact.
    await fireEvent.press(
      screen.getByTestId('pause-confirm-keep-lifting-button')
    );
    await flushAll();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('rest');
    expect(state.completedSets).toEqual(completedBefore);
    expect(state.lastSetUndo).not.toBeNull();
    expect(state.restEndsAt).toBe(restEndsAtBefore);
    expect(mockedCancel).not.toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(await loadActiveSession()).not.toBeNull();

    // Reopen and confirm Discard.
    expect(await pressHardwareBack()).toBe(true);
    await fireEvent.press(screen.getByTestId('pause-discard-button'));
    expect(screen.getByTestId('pause-workout-confirm-actions')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('pause-confirm-discard-button')
    );
    await flushAll();

    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.queryByTestId('rest-timer-screen')).toBeNull();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.completedSets).toEqual([]);
    expect(state.lastSetFeedback).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(state.restEndsAt).toBeNull();
    expect(state.restCuePlayed).toBe(false);
    expect(state.restCueScheduledFor).toBeNull();
    expect(state.savedActiveSession).toBeNull();
    expect(state.completedSets).toEqual([]);
    expect(state.workoutId).toBe('A');
    expect(state.sessionsBanked).toBe(0);
    expect(state.lifetimeBankKg).toBe(0);
    expect(state.sessionHistory).toEqual([]);
    expect(state.lastSession).toBeNull();
    expect(state.liftWeights).toEqual({});
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(
      buildWidgetSnapshot(
        selectSessionStateForWidget(useSessionStore.getState())
      ).nextLabel
    ).toBe(buildDefaultWidgetSnapshot().nextLabel);
  });

  it('keeps Bank today & head home unchanged: banks immediately when >=1 set is logged', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    const screen = await renderScreen('light');
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushAll();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('bank-today-button'));
    await flushAll();

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.queryByTestId('launch-screen')).toBeNull();
    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.lastSession).not.toBeNull();
  });

  it('Screen 5 back flushes effort/note and closes to Launch idempotently with no guard sheet or duplicate commit', async () => {
    resetStore({ battery: 'low' });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().finishReducedSession();
    await flushAll();
    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().workoutId).toBe('B');

    await fireEvent.press(screen.getByTestId('effort-chip-grind'));
    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Felt strong today'
    );
    await flushAll();
    // Blur is not needed here: the note is not focused in this test.
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();

    expect(await pressHardwareBack()).toBe(true);
    await flushAll();

    expect(screen.queryByTestId('banked-screen')).toBeNull();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.savedActiveSession).toBeNull();
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Felt strong today',
    });
    expect(await loadActiveSession()).toBeNull();
    const stored = await loadLifetimeLedger();
    expect(stored?.sessionsBanked).toBe(1);
    expect(stored?.sessionHistory).toHaveLength(1);
    expect(stored?.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Felt strong today',
    });

    // Repeated close/commit calls are idempotent: one session, one rotation step.
    useSessionStore.getState().completeSessionAndReturnToLaunch();
    await flushAll();
    state = useSessionStore.getState();
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.sessionHistory).toHaveLength(1);
    // Back on Launch keeps default behavior.
    expect(await pressHardwareBack()).toBe(false);
  });

  it('Screen 5 Done CTA matches back behavior (same flush and Launch return)', async () => {
    resetStore({ battery: 'low' });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().finishReducedSession();
    await flushAll();
    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('effort-chip-easy'));
    await fireEvent.press(screen.getByTestId('return-home-button'));
    await flushAll();

    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    const state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.lastSession).toMatchObject({ effort: 'easy' });
  });

  it('Screen 5 back dismisses an open quick-note keyboard before matching Done', async () => {
    resetStore({ battery: 'low' });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    useSessionStore.getState().finishReducedSession();
    await flushAll();
    const screen = await renderScreen('light');
    const dismissSpy = jest
      .spyOn(Keyboard, 'dismiss')
      .mockImplementation(() => {});
    const noteInput = screen.getByTestId('session-note-input');

    await fireEvent(noteInput, 'focus');
    await fireEvent.changeText(noteInput, 'Note while focused');
    expect(await pressHardwareBack()).toBe(true);
    expect(dismissSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.queryByTestId('launch-screen')).toBeNull();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    let state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');

    await fireEvent(noteInput, 'blur');
    expect(await pressHardwareBack()).toBe(true);
    await flushAll();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.queryByTestId('banked-screen')).toBeNull();
    expect(screen.queryByTestId('pause-workout-modal')).toBeNull();
    state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession).toMatchObject({
      note: 'Note while focused',
    });
    expect(SESSION_COMPLETE_COPY.cta).toBeTruthy();
  });
});
