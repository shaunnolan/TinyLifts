import React from 'react';
import { StyleSheet } from 'react-native';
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
  UNDO_LINK_COLORS,
  UNDO_LINK_MIN_TOUCH_HEIGHT,
} from '../components/InlineUndoLink';
import {
  formatDoneButtonLabel,
  formatSetRoleLabel,
} from '../copy/format';
import {
  UNDO_COPY,
  formatUndoLinkForSet,
  formatUndoWorkSetLink,
} from '../copy/recoveryCopy';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  REST_CUE_NOTIFICATION_IDENTIFIER,
  flushRestCueNotificationQueue,
} from '../notifications/restCueNotification';
import {
  PlannedSet,
  expandPlanSets,
  getCurrentPlannedSet,
} from '../program/programEngine';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  selectSessionPlan,
  selectUndoableSet,
  useSessionStore,
} from '../store/sessionStore';
import {
  flushActiveSessionPersistence,
  loadActiveSession,
} from '../storage/activeSessionStorage';
import { ThemeProvider } from '../theme/ThemeProvider';

const baseTime = Date.parse('2026-01-01T00:00:00.000Z');
const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);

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

async function flushSessionAsync() {
  await act(async () => {
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
  });
}

describe('Recovery Undo links in rendered UI', () => {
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
  });

  it('shows persistent Undo on Screen 3 for a 5-rep work set and undoes straight back to Screen 2', async () => {
    resetStore({ battery: 'half' });
    useSessionStore.getState().startEmptyBar();
    const plan = plannedSets();
    const workSetIndex = plan.findIndex(
      (set) => set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1
    );
    advanceToSetIndex(workSetIndex);
    const preSetPlates = [
      ...useSessionStore.getState().loadedPlatesPerSideKg,
    ];
    const completedBefore = [
      ...useSessionStore.getState().completedSets,
    ];
    const screen = await renderScreen('light');
    const activeSet = getCurrentPlannedSet(
      selectSessionPlan(useSessionStore.getState()),
      useSessionStore.getState().completedSets,
      useSessionStore.getState().liftWeights
    );
    expect(activeSet?.role).toBe('work');

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('rest');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    const undoLink = screen.getByTestId('rest-undo-button');
    const expectedLabel = formatUndoLinkForSet({ role: 'work', reps: 5 });
    expect(expectedLabel).toBe(formatUndoWorkSetLink(5));
    expect(undoLink.props.accessibilityRole).toBe('button');
    expect(undoLink.props.accessibilityLabel).toBe(expectedLabel);
    expect(screen.getByText(expectedLabel)).toBeTruthy();

    const linkStyle = flattenedStyle(undoLink);
    expect(Number(linkStyle.minHeight)).toBeGreaterThanOrEqual(
      UNDO_LINK_MIN_TOUCH_HEIGHT
    );
    const labelStyle = flattenedStyle(screen.getByText(expectedLabel));
    expect(labelStyle.color).toBe(UNDO_LINK_COLORS.light.undoInk);
    expect(labelStyle.fontVariant).toContain('tabular-nums');
    expect(labelStyle.textDecorationLine).toBe('none');

    // Persistent for the whole phase (not a transient toast): still present
    // after time passes and snacks rotate.
    await act(async () => {
      jest.advanceTimersByTime(20_000);
      await flushRestCueNotificationQueue();
    });
    expect(screen.getByTestId('rest-undo-button')).toBeTruthy();
    expect(screen.getByTestId('rest-undo-button').props.accessibilityLabel).toBe(
      expectedLabel
    );

    mockedCancel.mockClear();
    await fireEvent.press(screen.getByTestId('rest-undo-button'));
    await flushSessionAsync();

    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('rest-timer-screen')).toBeNull();
    expect(screen.queryByTestId('rest-undo-button')).toBeNull();
    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toEqual(completedBefore);
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preSetPlates);
    expect(afterUndo.restEndsAt).toBeNull();
    expect(afterUndo.restCuePlayed).toBe(false);
    expect(afterUndo.restCueScheduledFor).toBeNull();
    expect(afterUndo.lastSetFeedback).toBeNull();
    expect(afterUndo.lastSetUndo).toBeNull();
    expect(selectUndoableSet(afterUndo)).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );

    // Screen 2 is restored for that exact work set with its rep controls.
    const restored = getCurrentPlannedSet(
      selectSessionPlan(afterUndo),
      afterUndo.completedSets,
      afterUndo.liftWeights
    );
    expect(restored?.liftId).toBe('squat');
    expect(restored?.role).toBe('work');
    expect(restored?.ordinal).toBe(1);
    expect(screen.getByText(formatSetRoleLabel(restored!))).toBeTruthy();
    expect(screen.getByTestId('done-reps-button')).toBeTruthy();
    expect(
      screen.getByText(formatDoneButtonLabel(5, false))
    ).toBeTruthy();
    expect(screen.getByTestId('hit-fewer-reps-button')).toBeTruthy();

    // Persisted state reflects the undone active set.
    await flushSessionAsync();
    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      completedSets: completedBefore,
      loadedPlatesPerSideKg: preSetPlates,
      lastSetUndo: null,
      restEndsAt: null,
      restCueScheduledFor: null,
      lastSetFeedback: null,
    });

    // Double-undo cannot pop an older set.
    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().completedSets).toEqual(completedBefore);
    expect(useSessionStore.getState().phase).toBe('active');
  });

  it('shows Undo for a short work set (1–4 reps), clears the missed-rep notice, and restores Screen 2', async () => {
    resetStore({ battery: 'half' });
    useSessionStore.getState().startEmptyBar();
    const plan = plannedSets();
    const workSetIndex = plan.findIndex(
      (set) => set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1
    );
    advanceToSetIndex(workSetIndex);
    const preSetPlates = [
      ...useSessionStore.getState().loadedPlatesPerSideKg,
    ];
    const completedBefore = [
      ...useSessionStore.getState().completedSets,
    ];
    const screen = await renderScreen('light');

    await fireEvent.press(screen.getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(screen.getByTestId('rep-option-3'));
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('rest');
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(screen.getByTestId('rest-missed-rep-notice')).toBeTruthy();
    expect(useSessionStore.getState().lastSetFeedback).toMatchObject({
      actualReps: 3,
      targetReps: 5,
    });
    const expectedLabel = formatUndoWorkSetLink(3);
    expect(
      screen.getByTestId('rest-undo-button').props.accessibilityLabel
    ).toBe(expectedLabel);
    expect(screen.getByText(expectedLabel)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('rest-undo-button'));
    await flushSessionAsync();

    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(screen.queryByTestId('rest-undo-button')).toBeNull();
    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toEqual(completedBefore);
    expect(afterUndo.lastSetFeedback).toBeNull();
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preSetPlates);
    expect(afterUndo.restEndsAt).toBeNull();
    expect(afterUndo.lastSetUndo).toBeNull();
    expect(screen.getByTestId('done-reps-button')).toBeTruthy();
    expect(screen.getByTestId('hit-fewer-reps-button')).toBeTruthy();

    await flushSessionAsync();
    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      completedSets: completedBefore,
      lastSetFeedback: null,
      lastSetUndo: null,
    });
  });

  it('shows Undo on the intra-lift Pre-work Set Breather after the final warm-up and persists the undo', async () => {
    usePreferencesStore.setState({ preworkBreatherEnabled: true });
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    const plan = plannedSets();
    const squatWarmups = plan
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => set.liftId === 'squat' && set.role === 'warmup');
    const finalWarmup = squatWarmups[squatWarmups.length - 1];
    advanceToSetIndex(finalWarmup.index);
    const preSetPlates = [
      ...useSessionStore.getState().loadedPlatesPerSideKg,
    ];
    const completedBefore = [
      ...useSessionStore.getState().completedSets,
    ];
    const screen = await renderScreen('light');

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('breather');
    expect(screen.getByTestId('breather-screen')).toBeTruthy();
    const undoLink = screen.getByTestId('breather-undo-button');
    expect(undoLink.props.accessibilityRole).toBe('button');
    expect(undoLink.props.accessibilityLabel).toBe(UNDO_COPY.warmupLink);
    expect(
      undoLink.props.accessibilityLabel
    ).toBe(formatUndoLinkForSet({ role: 'warmup', reps: 5 }));
    expect(screen.getByText(UNDO_COPY.warmupLink)).toBeTruthy();
    expect(
      Number(flattenedStyle(undoLink).minHeight)
    ).toBeGreaterThanOrEqual(UNDO_LINK_MIN_TOUCH_HEIGHT);
    expect(
      flattenedStyle(screen.getByText(UNDO_COPY.warmupLink)).color
    ).toBe(UNDO_LINK_COLORS.light.undoInk);
    // The Undo link lives in the pinned footer, not inside the timer card.
    expect(
      within(screen.getByTestId('breather-card-body')).queryByTestId(
        'breather-undo-button'
      )
    ).toBeNull();

    // Persistent for the entire breather phase.
    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(screen.getByTestId('breather-undo-button')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('breather-undo-button'));
    await flushSessionAsync();

    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('breather-screen')).toBeNull();
    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toEqual(completedBefore);
    expect(afterUndo.breatherEndsAt).toBeNull();
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preSetPlates);
    expect(afterUndo.lastSetUndo).toBeNull();
    const restored = getCurrentPlannedSet(
      selectSessionPlan(afterUndo),
      afterUndo.completedSets,
      afterUndo.liftWeights
    );
    expect(restored?.role).toBe('warmup');
    expect(restored?.ordinal).toBe(finalWarmup.set.ordinal);
    expect(
      screen.getByText(formatDoneButtonLabel(restored!.reps, true))
    ).toBeTruthy();

    await flushSessionAsync();
    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      completedSets: completedBefore,
      breatherEndsAt: null,
      lastSetUndo: null,
    });

    useSessionStore.getState().undoLastSet();
    expect(useSessionStore.getState().completedSets).toEqual(completedBefore);
  });

  it("shows Undo on Screen 4 Station Shift for Lift N's final work set and returns to Screen 2", async () => {
    resetStore({ battery: 'half' });
    useSessionStore.getState().startEmptyBar();
    const plan = plannedSets();
    const squatSets = plan
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => set.liftId === 'squat');
    const finalSquatSet = squatSets[squatSets.length - 1];
    advanceToSetIndex(finalSquatSet.index);
    const preSetPlates = [
      ...useSessionStore.getState().loadedPlatesPerSideKg,
    ];
    const completedBefore = [
      ...useSessionStore.getState().completedSets,
    ];
    const screen = await renderScreen('light');

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushSessionAsync();

    expect(useSessionStore.getState().phase).toBe('stationShift');
    expect(screen.getByTestId('station-shift-screen')).toBeTruthy();
    expect(useSessionStore.getState().pendingStationShift).not.toBeNull();
    const undoLink = screen.getByTestId('station-shift-undo-button');
    const expectedLabel = formatUndoWorkSetLink(5);
    expect(undoLink.props.accessibilityRole).toBe('button');
    expect(undoLink.props.accessibilityLabel).toBe(expectedLabel);
    expect(screen.getByText(expectedLabel)).toBeTruthy();
    expect(
      Number(flattenedStyle(undoLink).minHeight)
    ).toBeGreaterThanOrEqual(UNDO_LINK_MIN_TOUCH_HEIGHT);
    expect(
      flattenedStyle(screen.getByText(expectedLabel)).fontVariant
    ).toContain('tabular-nums');

    await fireEvent.press(screen.getByTestId('station-shift-undo-button'));
    await flushSessionAsync();

    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('station-shift-screen')).toBeNull();
    expect(screen.queryByTestId('station-shift-undo-button')).toBeNull();
    const afterUndo = useSessionStore.getState();
    expect(afterUndo.phase).toBe('active');
    expect(afterUndo.completedSets).toEqual(completedBefore);
    expect(afterUndo.pendingStationShift).toBeNull();
    expect(afterUndo.loadedPlatesPerSideKg).toEqual(preSetPlates);
    expect(afterUndo.lastSetUndo).toBeNull();
    const restored = getCurrentPlannedSet(
      selectSessionPlan(afterUndo),
      afterUndo.completedSets,
      afterUndo.liftWeights
    );
    expect(restored?.liftId).toBe(finalSquatSet.set.liftId);
    expect(restored?.role).toBe('work');
    expect(restored?.ordinal).toBe(finalSquatSet.set.ordinal);
    expect(screen.getByTestId('done-reps-button')).toBeTruthy();
    expect(screen.getByTestId('hit-fewer-reps-button')).toBeTruthy();

    await flushSessionAsync();
    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      completedSets: completedBefore,
      pendingStationShift: null,
      loadedPlatesPerSideKg: preSetPlates,
      lastSetUndo: null,
    });
  });

  it('omits Undo on intermediate warm-ups, transition rest, and Screen 5 while keeping final-warm-up breather Undo', async () => {
    // Intermediate warm-up advances straight to Screen 2 with no Undo link.
    usePreferencesStore.setState({ preworkBreatherEnabled: false });
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    const screen = await renderScreen('light');
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushSessionAsync();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(selectUndoableSet(useSessionStore.getState())).toBeNull();
    expect(screen.queryByTestId('rest-undo-button')).toBeNull();
    expect(screen.queryByTestId('breather-undo-button')).toBeNull();
    expect(screen.queryByTestId('station-shift-undo-button')).toBeNull();
    expect(screen.queryByText(/Undo/)).toBeNull();
    await screen.unmount();

    // S3A: the final warm-up always enters the 60s breather even when the
    // legacy preference flag is false, and the breather exposes its Undo link.
    const plan = plannedSets();
    const warmupSets = plan
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => set.liftId === 'squat' && set.role === 'warmup');
    const finalWarmup = warmupSets[warmupSets.length - 1];
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    advanceToSetIndex(finalWarmup.index);
    const finalWarmupBreather = await renderScreen('light');
    await fireEvent.press(finalWarmupBreather.getByTestId('done-reps-button'));
    await flushSessionAsync();
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(finalWarmupBreather.getByTestId('breather-screen')).toBeTruthy();
    expect(selectUndoableSet(useSessionStore.getState())?.context).toBe(
      'breather'
    );
    expect(
      finalWarmupBreather.getByTestId('breather-undo-button')
    ).toBeTruthy();
    expect(finalWarmupBreather.queryByTestId('rest-undo-button')).toBeNull();
    await finalWarmupBreather.unmount();

    // Station Shift -> Exercise Transition Rest Card has no Undo link.
    resetStore({ battery: 'half' });
    useSessionStore.getState().startEmptyBar();
    const halfPlan = plannedSets();
    const squatSets = halfPlan
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => set.liftId === 'squat');
    advanceToSetIndex(squatSets[squatSets.length - 1].index);
    const shiftScreen = await renderScreen('light');
    await fireEvent.press(shiftScreen.getByTestId('done-reps-button'));
    await flushSessionAsync();
    expect(shiftScreen.getByTestId('station-shift-undo-button')).toBeTruthy();
    await fireEvent.press(
      shiftScreen.getByTestId('continue-station-shift-button')
    );
    await flushSessionAsync();
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(shiftScreen.getByTestId('transition-rest-screen')).toBeTruthy();
    expect(selectUndoableSet(useSessionStore.getState())).toBeNull();
    expect(shiftScreen.queryByTestId('breather-undo-button')).toBeNull();
    expect(shiftScreen.queryByText(/Undo/)).toBeNull();
    await shiftScreen.unmount();

    // Screen 5 session complete has no Undo affordance.
    resetStore({ battery: 'low', restCuePlayed: false });
    useSessionStore.getState().startEmptyBar();
    const screenFivePlan = plannedSets();
    const workIndex = screenFivePlan.findIndex(
      (set) => set.liftId === 'squat' && set.role === 'work'
    );
    advanceToSetIndex(workIndex);
    const bankedScreen = await renderScreen('light');
    await fireEvent.press(bankedScreen.getByTestId('done-reps-button'));
    await flushSessionAsync();
    expect(bankedScreen.getByTestId('battery-choice-screen')).toBeTruthy();
    await fireEvent.press(
      bankedScreen.getByTestId('battery-choice-finish-button')
    );
    await flushSessionAsync();
    expect(useSessionStore.getState().phase).toBe('banked');
    expect(bankedScreen.getByTestId('banked-screen')).toBeTruthy();
    expect(selectUndoableSet(useSessionStore.getState())).toBeNull();
    expect(bankedScreen.queryByTestId('rest-undo-button')).toBeNull();
    expect(bankedScreen.queryByTestId('breather-undo-button')).toBeNull();
    expect(bankedScreen.queryByTestId('station-shift-undo-button')).toBeNull();
    expect(
      within(bankedScreen.getByTestId('banked-screen')).queryByText(/Undo/)
    ).toBeNull();
  });

  it('uses Light/Dark Undo ink tokens and 44px+ touch targets at 360/390 widths', async () => {
    for (const [theme, width] of [
      ['dark', 360],
      ['light', 390],
    ] as const) {
      usePreferencesStore.setState({ preworkBreatherEnabled: false });
      resetStore({ battery: 'half' });
      useSessionStore.getState().startEmptyBar();
      const plan = plannedSets();
      const workIndex = plan.findIndex(
        (set) => set.liftId === 'squat' && set.role === 'work'
      );
      advanceToSetIndex(workIndex);
      const screen = await renderScreen(theme, width);
      await fireEvent.press(screen.getByTestId('done-reps-button'));
      await flushSessionAsync();

      const undoLink = screen.getByTestId('rest-undo-button');
      const label = formatUndoWorkSetLink(5);
      expect(undoLink.props.accessibilityLabel).toBe(label);
      const linkStyle = flattenedStyle(undoLink);
      expect(Number(linkStyle.minHeight)).toBeGreaterThanOrEqual(
        UNDO_LINK_MIN_TOUCH_HEIGHT
      );
      expect(Number(linkStyle.minWidth)).toBeGreaterThanOrEqual(
        UNDO_LINK_MIN_TOUCH_HEIGHT
      );
      const textStyle = flattenedStyle(screen.getByText(label));
      expect(textStyle.color).toBe(UNDO_LINK_COLORS[theme].undoInk);
      expect(textStyle.fontVariant).toContain('tabular-nums');
      await screen.unmount();
    }
  });
});
