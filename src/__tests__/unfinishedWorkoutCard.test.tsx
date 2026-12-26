import React from 'react';
import { StyleSheet, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoAudio from 'expo-audio';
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
import { UNFINISHED_WORKOUT_CARD_MIN_TOUCH_HEIGHT } from '../components/UnfinishedWorkoutCard';
import {
  RECOVERY_COPY_POLICY,
  UNFINISHED_WORKOUT_COPY,
} from '../copy/recoveryCopy';
import { formatRestTime } from '../rest/restTimer';
import {
  DEFAULT_EFFORT_LEVEL,
  type BankedSessionLog,
} from '../ledger/ledgerMath';
import {
  REST_CUE_NOTIFICATION_IDENTIFIER,
  flushRestCueNotificationQueue,
} from '../notifications/restCueNotification';
import {
  expandPlanSets,
  generateSessionPlan,
  type BatteryLevel,
  type CompletedSetRecord,
  type PlannedSet,
} from '../program/programEngine';
import { REST_MISSED_REP_HEADLINE } from '../program/progression';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  buildActiveSessionSnapshot,
  type PersistedActiveSession,
} from '../session/activeSession';
import { usePreferencesStore } from '../store/preferencesStore';
import type { WorkingWeightsKg } from '../program/liftWeights';
import {
  hydrateActiveSessionFromStorage,
  selectSessionStateForWidget,
  selectUnfinishedWorkoutSession,
  useSessionStore,
} from '../store/sessionStore';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  clearActiveSessionStorage,
  flushActiveSessionPersistence,
  loadActiveSession,
} from '../storage/activeSessionStorage';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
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
const DAY_MS = 86_400_000;
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;
const mockedCancel = jest.mocked(
  Notifications.cancelScheduledNotificationAsync
);

async function renderLaunch(theme: 'light' | 'dark' = 'light', width = 390) {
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

function plannedSets(
  battery: BatteryLevel = 'half',
  workingWeights: WorkingWeightsKg = {}
): PlannedSet[] {
  return expandPlanSets(
    generateSessionPlan('stronglifts-5x5', 'A', battery, undefined, workingWeights),
    workingWeights
  );
}

function completedThrough(
  predicate: (set: PlannedSet) => boolean,
  battery: BatteryLevel = 'half',
  workingWeights: WorkingWeightsKg = {}
): CompletedSetRecord[] {
  const result: CompletedSetRecord[] = [];
  for (const set of plannedSets(battery, workingWeights)) {
    result.push({
      liftId: set.liftId,
      role: set.role,
      ordinal: set.ordinal,
      reps: set.reps,
      targetReps: set.reps,
      targetWeightKg: set.weightKg,
    });
    if (predicate(set)) {
      break;
    }
  }
  return result;
}

function makeSnapshot(
  overrides: Partial<PersistedActiveSession> = {}
): PersistedActiveSession {
  return {
    version: 1,
    lastActiveAt: baseTime - 60_000,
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
    ...overrides,
  };
}

function staleRestSnapshot(
  overrides: Partial<PersistedActiveSession> = {}
): PersistedActiveSession {
  const completedSets = completedThrough(
    (set) =>
      set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1,
    'half'
  );
  const lastSet = completedSets[completedSets.length - 1];
  return makeSnapshot({
    phase: 'rest',
    lastActiveAt: baseTime - 25 * 60 * 60 * 1000,
    completedSets,
    loadedPlatesPerSideKg: [25],
    restEndsAt: baseTime + 60_000,
    lastSetUndo: {
      context: 'rest',
      set: lastSet,
      previousLoadedPlatesPerSideKg: [5, 5, 5, 5],
      liveProgressionDelta: null,
    },
    ...overrides,
  });
}

async function flushAll() {
  await act(async () => {
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    await flushLedgerPersistence();
    await flushProgressionPersistence();
  });
}

function collectOrder(node: any, entries: string[] = []): string[] {
  if (node == null) {
    return entries;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      collectOrder(child, entries);
    }
    return entries;
  }
  if (typeof node === 'string') {
    if (node.trim().length > 0) {
      entries.push(node);
    }
    return entries;
  }
  if (typeof node === 'object') {
    if (typeof node.props?.testID === 'string') {
      entries.push(`#${node.props.testID}`);
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        collectOrder(child, entries);
      }
    }
  }
  return entries;
}

function collectCardText(
  node: any,
  insideCard = false,
  entries: string[] = []
): string[] {
  if (node == null) {
    return entries;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      collectCardText(child, insideCard, entries);
    }
    return entries;
  }
  if (typeof node === 'string') {
    if (insideCard) {
      entries.push(node);
    }
    return entries;
  }
  if (typeof node === 'object') {
    const nextInside =
      insideCard || node.props?.testID === 'unfinished-workout-card';
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        collectCardText(child, nextInside, entries);
      }
    }
  }
  return entries;
}

const bannedTonePattern = new RegExp(
  `\\b(?:${RECOVERY_COPY_POLICY.bannedToneTerms.join('|')})\\b`,
  'i'
);

function expectRecoveryTonePolicy(text: string) {
  expect(RECOVERY_COPY_POLICY.exactDayCountPattern.test(text)).toBe(false);
  expect(bannedTonePattern.test(text)).toBe(false);
  for (const label of RECOVERY_COPY_POLICY.bannedStatusLabels) {
    expect(text).not.toContain(label);
  }
}

function sampleBankedSession(overrides: Partial<BankedSessionLog> = {}): BankedSessionLog {
  return {
    id: 'session-2',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'half',
    completedSets: [
      {
        liftId: 'squat',
        role: 'warmup',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 30,
      },
    ],
    addedKg: 150,
    effort: 'solid',
    note: '',
    safeBonus: false,
    nextUpWorkoutId: 'B',
    nextUpLabel: 'Workout B',
    bankedAt: new Date(baseTime - 3 * DAY_MS).toISOString(),
    ...overrides,
  };
}

describe('Launch Unfinished workout card & hydration', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    await flushRestCueNotificationQueue();
    await flushActiveSessionPersistence();
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    await AsyncStorage.clear();
    await clearActiveSessionStorage();
    await clearLifetimeLedgerStorage();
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

  it('hydrates a stale (>=24h) snapshot onto Launch with the neutral Unfinished workout card and no day counts', async () => {
    const snapshot = staleRestSnapshot();
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(snapshot)
    );
    resetStore();
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('stale');
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(selectUnfinishedWorkoutSession(useSessionStore.getState())).not.toBeNull();

    const screen = await renderLaunch('light');
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    const card = screen.getByTestId('unfinished-workout-card');
    expect(card).toBeTruthy();
    expect(flattenedStyle(card)).toMatchObject({
      backgroundColor: lightPalette.card,
      borderColor: lightPalette.border,
      borderWidth: 1,
      borderRadius: radii.card,
    });
    expect(flattenedStyle(card).borderColor).not.toBe(
      lightPalette.accentPrimary
    );
    expect(flattenedStyle(card).borderColor).not.toBe(
      lightPalette.selectedBorder
    );
    expect(flattenedStyle(card).backgroundColor).not.toBe(
      lightPalette.selectedTint
    );

    expect(screen.getByTestId('unfinished-workout-title')).toHaveTextContent(
      UNFINISHED_WORKOUT_COPY.title
    );
    expect(screen.getByTestId('unfinished-workout-body')).toHaveTextContent(
      UNFINISHED_WORKOUT_COPY.body
    );
    expect(flattenedStyle(screen.getByTestId('unfinished-workout-title')).color).toBe(
      lightPalette.inkPrimary
    );
    expect(flattenedStyle(screen.getByTestId('unfinished-workout-body')).color).toBe(
      lightPalette.inkSecondary
    );

    const resume = screen.getByTestId('unfinished-workout-resume-button');
    expect(resume.props.accessibilityRole).toBe('button');
    expect(resume.props.accessibilityLabel).toBe(
      UNFINISHED_WORKOUT_COPY.resume
    );
    expect(flattenedStyle(resume)).toMatchObject({
      backgroundColor: lightPalette.accentPrimary,
      minHeight: touchTargets.primaryButton,
      borderRadius: radii.button,
    });
    expect(
      within(resume).getByText(UNFINISHED_WORKOUT_COPY.resume)
    ).toBeTruthy();

    const discard = screen.getByTestId('unfinished-workout-discard-button');
    expect(discard.props.accessibilityRole).toBe('button');
    expect(discard.props.accessibilityLabel).toBe(
      UNFINISHED_WORKOUT_COPY.discard
    );
    expect(Number(flattenedStyle(discard).minHeight)).toBeGreaterThanOrEqual(
      UNFINISHED_WORKOUT_CARD_MIN_TOUCH_HEIGHT
    );
    expect(flattenedStyle(discard).backgroundColor).toBe('transparent');
    expect(
      flattenedStyle(
        within(discard).getByText(UNFINISHED_WORKOUT_COPY.discard)
      ).color
    ).toBe(lightPalette.inkSecondary);
    expect(
      flattenedStyle(
        within(discard).getByText(UNFINISHED_WORKOUT_COPY.discard)
      ).color
    ).not.toBe(lightPalette.accentPrimary);

    // Copy policy on the rendered card: no exact elapsed day counts or shame terms.
    const cardText = collectCardText(screen.toJSON()).join(' ');
    expect(cardText).toContain(UNFINISHED_WORKOUT_COPY.title);
    expect(cardText).toContain(UNFINISHED_WORKOUT_COPY.body);
    expect(cardText).toContain(UNFINISHED_WORKOUT_COPY.resume);
    expect(cardText).toContain(UNFINISHED_WORKOUT_COPY.discard);
    expectRecoveryTonePolicy(cardText);

    // Quiet slot directly below the greeting and above Quick prep.
    const order = collectOrder(screen.toJSON());
    const greetingIndex = order.indexOf('Welcome back. Zero pressure today.');
    const cardIndex = order.indexOf('#unfinished-workout-card');
    const runwayIndex = order.indexOf('#runway-pill');
    expect(greetingIndex).toBeGreaterThanOrEqual(0);
    expect(cardIndex).toBeGreaterThan(greetingIndex);
    expect(runwayIndex).toBeGreaterThan(cardIndex);
    await screen.unmount();
  });

  it('places the card below the Shame-Free Re-entry Card and above Quick prep, and renders nothing when absent', async () => {
    const lastSession = sampleBankedSession({
      id: 'session-reentry',
      bankedAt: new Date(baseTime - 21 * DAY_MS).toISOString(),
    });
    resetStore({
      sessionsBanked: 1,
      lifetimeBankKg: lastSession.addedKg,
      lastSession,
      sessionHistory: [lastSession],
    });
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(staleRestSnapshot())
    );
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('stale');

    const both = await renderLaunch('light');
    expect(both.getByTestId('reentry-card')).toBeTruthy();
    expect(both.getByTestId('unfinished-workout-card')).toBeTruthy();
    const order = collectOrder(both.toJSON());
    const greetingIndex = order.indexOf('Welcome back. Zero pressure today.');
    const reentryIndex = order.indexOf('#reentry-card');
    const unfinishedIndex = order.indexOf('#unfinished-workout-card');
    const runwayIndex = order.indexOf('#runway-pill');
    expect(reentryIndex).toBeGreaterThan(greetingIndex);
    expect(unfinishedIndex).toBeGreaterThan(reentryIndex);
    expect(runwayIndex).toBeGreaterThan(unfinishedIndex);
    await both.unmount();

    // Hidden card contributes no wrapper or gap.
    resetStore();
    const hidden = await renderLaunch('light');
    expect(hidden.queryByTestId('unfinished-workout-card')).toBeNull();
    const hiddenOrder = collectOrder(hidden.toJSON());
    expect(hiddenOrder.indexOf('#unfinished-workout-card')).toBe(-1);
    expect(hiddenOrder.indexOf('#reentry-card')).toBe(-1);
    expect(hiddenOrder.indexOf('#runway-pill')).toBeGreaterThan(
      hiddenOrder.indexOf('Welcome back. Zero pressure today.')
    );
    await hidden.unmount();
  });

  it('Resume restores the exact saved phase, set, undo marker, and remaining countdown', async () => {
    const snapshot = staleRestSnapshot();
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(snapshot)
    );
    resetStore();
    expect((await hydrateActiveSessionFromStorage({ now: baseTime })).status).toBe(
      'stale'
    );
    const screen = await renderLaunch('light');
    expect(screen.getByTestId('unfinished-workout-card')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('unfinished-workout-resume-button')
    );
    await flushAll();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('rest');
    expect(state.savedActiveSession).toBeNull();
    expect(state.completedSets).toEqual(snapshot.completedSets);
    expect(state.loadedPlatesPerSideKg).toEqual([25]);
    expect(state.restEndsAt).toBe(baseTime + 60_000);
    expect(state.lastSetUndo).not.toBeNull();
    expect(selectUnfinishedWorkoutSession(state)).toBeNull();
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(screen.getByTestId('rest-timer-display')).toHaveTextContent(
      formatRestTime(60_000)
    );
    expect(screen.getByTestId('rest-undo-button')).toBeTruthy();

    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'rest',
      restEndsAt: baseTime + 60_000,
      lastActiveAt: baseTime,
      completedSets: snapshot.completedSets,
      loadedPlatesPerSideKg: [25],
    });
    await screen.unmount();
  });

  it('Resume applies silent catch-up when the saved timer expired while closed', async () => {
    const completedSets = completedThrough(
      (set) =>
        set.liftId === 'squat' && set.role === 'work' && set.ordinal === 1,
      'half'
    );
    const lastSet = completedSets[completedSets.length - 1];
    const expired = staleRestSnapshot({
      restEndsAt: baseTime - 10_000,
      restCuePlayed: false,
      restCueScheduledFor: null,
      lastSetFeedback: {
        liftId: 'squat',
        liftName: 'Squat',
        role: 'work',
        actualReps: 3,
        targetReps: 5,
        message: REST_MISSED_REP_HEADLINE,
      },
      lastSetUndo: {
        context: 'rest',
        set: lastSet,
        previousLoadedPlatesPerSideKg: [5, 5, 5, 5],
        liveProgressionDelta: null,
      },
    });
    const vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(expired)
    );
    resetStore();
    expect((await hydrateActiveSessionFromStorage({ now: baseTime })).status).toBe(
      'stale'
    );
    const screen = await renderLaunch('light');
    createAudioPlayerMock.mockClear();

    await fireEvent.press(
      screen.getByTestId('unfinished-workout-resume-button')
    );
    await flushAll();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.savedActiveSession).toBeNull();
    expect(state.completedSets).toEqual(completedSets);
    expect(state.restEndsAt).toBeNull();
    expect(state.lastSetFeedback).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    expect(state.loadedPlatesPerSideKg).toEqual([25]);
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('rest-timer-screen')).toBeNull();
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    // Silent catch-up: no retroactive chime, haptic, or rest cue scheduling.
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      restEndsAt: null,
      lastSetFeedback: null,
      lastSetUndo: null,
      completedSets,
    });
    await screen.unmount();
  });

  it('Discard clears the persisted session, cues, and card without touching history, weights, or rotation', async () => {
    const lastSession = sampleBankedSession();
    resetStore({
      workoutId: 'B',
      sessionsBanked: 2,
      lifetimeBankKg: 450,
      lastSession,
      sessionHistory: [lastSession],
      liftWeights: { squat: 60 },
    });
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(staleRestSnapshot())
    );
    expect((await hydrateActiveSessionFromStorage({ now: baseTime })).status).toBe(
      'stale'
    );
    const screen = await renderLaunch('light');
    expect(screen.getByTestId('unfinished-workout-card')).toBeTruthy();
    mockedCancel.mockClear();

    await fireEvent.press(
      screen.getByTestId('unfinished-workout-discard-button')
    );
    await flushAll();

    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    const state = useSessionStore.getState();
    expect(state.phase).toBe('launch');
    expect(state.savedActiveSession).toBeNull();
    expect(selectUnfinishedWorkoutSession(state)).toBeNull();
    expect(await loadActiveSession()).toBeNull();
    expect(mockedCancel).toHaveBeenCalledWith(
      REST_CUE_NOTIFICATION_IDENTIFIER
    );
    expect(state.workoutId).toBe('B');
    expect(state.sessionsBanked).toBe(2);
    expect(state.lifetimeBankKg).toBe(450);
    expect(state.lastSession).toEqual(lastSession);
    expect(state.sessionHistory).toEqual([lastSession]);
    expect(state.liftWeights).toEqual({ squat: 60 });
    expect(state.completedSets).toEqual([]);
    expect(state.restEndsAt).toBeNull();
    expect(state.lastSetUndo).toBeNull();
    await screen.unmount();
  });

  it('Discard on an empty ledger refreshes the widget to the Launch preview', async () => {
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(staleRestSnapshot())
    );
    resetStore();
    expect((await hydrateActiveSessionFromStorage({ now: baseTime })).status).toBe(
      'stale'
    );
    const screen = await renderLaunch('light');
    await fireEvent.press(
      screen.getByTestId('unfinished-workout-discard-button')
    );
    await flushAll();
    expect(
      buildWidgetSnapshot(
        selectSessionStateForWidget(useSessionStore.getState())
      ).nextLabel
    ).toBe(buildDefaultWidgetSnapshot().nextLabel);
    expect(await loadActiveSession()).toBeNull();
    await screen.unmount();
  });

  it('shows the Launch card after Save & leave and reopens the saved session on Resume', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    const completedBefore = [
      ...useSessionStore.getState().completedSets,
    ];
    expect(completedBefore).toHaveLength(1);
    useSessionStore.getState().saveAndLeaveSession();
    await flushAll();

    const screen = await renderLaunch('light');
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.getByTestId('unfinished-workout-card')).toBeTruthy();
    expect(screen.getByTestId('unfinished-workout-title')).toHaveTextContent(
      UNFINISHED_WORKOUT_COPY.title
    );
    expect(screen.getByTestId('unfinished-workout-body')).toHaveTextContent(
      UNFINISHED_WORKOUT_COPY.body
    );
    expect(selectUnfinishedWorkoutSession(useSessionStore.getState())).not.toBeNull();
    expect(
      selectUnfinishedWorkoutSession(useSessionStore.getState())
    ).toMatchObject({
      phase: 'active',
      completedSets: completedBefore,
      restCueScheduledFor: null,
    });

    await fireEvent.press(
      screen.getByTestId('unfinished-workout-resume-button')
    );
    await flushAll();
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.completedSets).toEqual(completedBefore);
    expect(state.savedActiveSession).toBeNull();
    await screen.unmount();
  });

  it('auto-resumes fresh (<24h) snapshots with the exact checked phase and countdown', async () => {
    const fresh = staleRestSnapshot({
      lastActiveAt: baseTime - 10 * 60_000,
      restEndsAt: baseTime + 75_000,
      restCueScheduledFor: null,
    });
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(fresh)
    );
    resetStore();
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    const state = useSessionStore.getState();
    expect(state.phase).toBe('rest');
    expect(state.savedActiveSession).toBeNull();
    expect(state.restEndsAt).toBe(baseTime + 75_000);
    expect(state.completedSets).toEqual(fresh.completedSets);

    const screen = await renderLaunch('light');
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    expect(screen.queryByTestId('launch-screen')).toBeNull();
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    expect(screen.getByTestId('rest-timer-display')).toHaveTextContent(
      formatRestTime(75_000)
    );
    await screen.unmount();
  });

  it('auto-resumes a fresh snapshot with an expired breather silently onto Work set 1 with committed plates', async () => {
    const liftWeights = { squat: 70 };
    const squatSets = plannedSets('low', liftWeights).filter(
      (set) => set.liftId === 'squat'
    );
    const squatWarmups = squatSets.filter((set) => set.role === 'warmup');
    const lastWarmup = squatWarmups[squatWarmups.length - 1];
    const completedSets = completedThrough(
      (set) =>
        set.liftId === 'squat' &&
        set.role === lastWarmup.role &&
        set.ordinal === lastWarmup.ordinal,
      'low',
      liftWeights
    );
    const fresh = makeSnapshot({
      phase: 'breather',
      battery: 'low',
      liftWeights,
      lastActiveAt: baseTime - 120_000,
      completedSets,
      loadedPlatesPerSideKg: [5, 5, 5, 5],
      breatherEndsAt: baseTime - 5_000,
    });
    const vibrateSpy = jest
      .spyOn(Vibration, 'vibrate')
      .mockImplementation(() => {});
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(fresh)
    );
    resetStore();
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    createAudioPlayerMock.mockClear();
    const state = useSessionStore.getState();
    expect(state.phase).toBe('active');
    expect(state.breatherEndsAt).toBeNull();
    expect(state.savedActiveSession).toBeNull();
    expect(state.loadedPlatesPerSideKg).toEqual([25]);
    expect(state.completedSets).toEqual(completedSets);

    const screen = await renderLaunch('light');
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(screen.queryByTestId('breather-screen')).toBeNull();
    expect(screen.queryByTestId('unfinished-workout-card')).toBeNull();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    await flushAll();
    const persisted = await loadActiveSession();
    expect(persisted).toMatchObject({
      phase: 'active',
      breatherEndsAt: null,
      loadedPlatesPerSideKg: [25],
    });
    await screen.unmount();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'uses Light/Dark tokens, touch targets, and accessible labels in %s at %spx',
    async (theme, width) => {
      const stale = staleRestSnapshot();
      resetStore({ savedActiveSession: stale });
      const screen = await renderLaunch(theme, width);
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const card = screen.getByTestId('unfinished-workout-card');
      expect(flattenedStyle(card)).toMatchObject({
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: radii.card,
      });
      expect(flattenedStyle(card).borderColor).not.toBe(
        palette.accentPrimary
      );
      expect(
        flattenedStyle(screen.getByTestId('unfinished-workout-title')).color
      ).toBe(palette.inkPrimary);
      expect(
        flattenedStyle(screen.getByTestId('unfinished-workout-body')).color
      ).toBe(palette.inkSecondary);

      const resume = screen.getByTestId('unfinished-workout-resume-button');
      expect(resume.props.accessibilityRole).toBe('button');
      expect(resume.props.accessibilityLabel).toBe(
        UNFINISHED_WORKOUT_COPY.resume
      );
      expect(flattenedStyle(resume)).toMatchObject({
        backgroundColor: palette.accentPrimary,
        minHeight: touchTargets.primaryButton,
        borderRadius: radii.button,
      });
      const discard = screen.getByTestId('unfinished-workout-discard-button');
      expect(discard.props.accessibilityRole).toBe('button');
      expect(discard.props.accessibilityLabel).toBe(
        UNFINISHED_WORKOUT_COPY.discard
      );
      expect(
        Number(flattenedStyle(discard).minHeight)
      ).toBeGreaterThanOrEqual(UNFINISHED_WORKOUT_CARD_MIN_TOUCH_HEIGHT);
      expect(
        flattenedStyle(
          within(discard).getByText(UNFINISHED_WORKOUT_COPY.discard)
        ).color
      ).toBe(palette.inkSecondary);
      expectRecoveryTonePolicy(collectCardText(screen.toJSON()).join(' '));
      await screen.unmount();
    }
  );

  it('persists snapshots supplied through hydration identical to the store snapshot shape', async () => {
    resetStore({ battery: 'low', liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    const built = buildActiveSessionSnapshot(
      useSessionStore.getState(),
      baseTime - 1_000
    );
    expect(built).not.toBeNull();
    await flushAll();
    resetStore();
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(built)
    );
    const result = await hydrateActiveSessionFromStorage({ now: baseTime });
    expect(result.status).toBe('resumed');
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toEqual(
      built?.completedSets
    );
  });
});
