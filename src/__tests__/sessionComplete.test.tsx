import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import * as ExpoAudio from 'expo-audio';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ACTIVE_SET_COPY } from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatLifetimeSessionsLabel,
  formatMuteToggleLabel,
  formatProgramWorkoutPill,
  formatSessionCompletePill,
  formatVolumeDeltaKg,
  formatWeightKgLabel,
} from '../copy/format';
import { CARRYOVER_COPY } from '../copy/ledgerCopy';
import {
  GOVERNOR_COPY,
  SESSION_COMPLETE_COPY,
  SESSION_COMPLETE_POLICY,
} from '../copy/sessionCompleteCopy';
import { resetVaultLockFeedbackForTests } from '../feedback/vaultLockFeedback';
import { DOPAMINE_SNACKS } from '../ledger/dopamineSnacks';
import {
  buildNextUp,
  DEFAULT_EFFORT_LEVEL,
  formatCarryoverSummary,
  formatHeroSessionSummary,
} from '../ledger/ledgerMath';
import {
  BATTERY_META,
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  LIFT_NAMES,
  PROGRAMS,
} from '../program/programEngine';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
  loadLifetimeLedger,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
} from '../storage/progressionStorage';
import {
  hydrateLedgerFromStorage,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { darkPalette, lightPalette } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const impactAsyncMock = Haptics.impactAsync as jest.Mock;
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;
const setAudioModeAsyncMock = ExpoAudio.setAudioModeAsync as jest.Mock;

const nextUpAfterWorkoutA = buildNextUp('stronglifts-5x5', 'A').label;
const carriedForwardOrLastTimePattern = new RegExp(
  `${SESSION_COMPLETE_COPY.legacy.carriedForward}|${CARRYOVER_COPY.prefix}`
);
const bannedShamePattern = new RegExp(
  SESSION_COMPLETE_POLICY.bannedShameTerms.join('|'),
  'i'
);
const lowBatteryCompletedSets: CompletedSetRecord[] = [
  { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
  { liftId: 'squat', role: 'warmup', ordinal: 2, reps: 5 },
  { liftId: 'squat', role: 'warmup', ordinal: 3, reps: 3 },
  { liftId: 'squat', role: 'warmup', ordinal: 4, reps: 2 },
  { liftId: 'squat', role: 'work', ordinal: 1, reps: 5 },
];

async function renderScreen(theme: 'light' | 'dark' = 'light') {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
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
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    ...overrides,
  });
}

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function latestAudioPlayer() {
  const results = createAudioPlayerMock.mock.results;
  return results[results.length - 1]?.value as {
    play: jest.Mock;
    seekTo: jest.Mock;
  };
}

async function bankAfterWarmup(screen: Awaited<ReturnType<typeof renderScreen>>) {
  await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
  await fireEvent.press(screen.getByTestId('done-reps-button'));
  await act(async () => {
    useSessionStore.getState().finishRest();
  });
  await fireEvent.press(screen.getByTestId('bank-today-button'));
}

async function completeRemainingWarmups(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  const state = useSessionStore.getState();
  const plan = generateSessionPlan(
    state.programId,
    state.workoutId,
    state.battery
  );
  const warmupTotal = expandPlanSets(plan, state.liftWeights).filter(
    (set) => set.role === 'warmup'
  ).length;
  const warmupDone = state.completedSets.filter(
    (set) => set.role === 'warmup'
  ).length;
  const remaining = Math.max(0, warmupTotal - warmupDone);
  for (let index = 0; index < remaining; index += 1) {
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    const phase = useSessionStore.getState().phase;
    if (phase === 'rest') {
      await act(async () => {
        useSessionStore.getState().finishRest();
      });
    } else if (phase === 'breather') {
      await act(async () => {
        useSessionStore.getState().skipBreather();
      });
    }
  }
}

describe('Session Complete & Banked payoff', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    resetStore();
    jest.clearAllMocks();
    resetVaultLockFeedbackForTests();
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps the Workout banked. headline and labels the primary CTA Done', () => {
    expect(SESSION_COMPLETE_COPY.title).toBe('Workout banked.');
    expect(SESSION_COMPLETE_COPY.cta).toBe('Done');
    expect(SESSION_COMPLETE_COPY.cta).not.toBe(
      SESSION_COMPLETE_COPY.legacy.bankWorkoutCta
    );
  });

  it('renders the unified banked hero card, compact bridge, optional logging, and pinned CTA after banking early', async () => {
    const screen = await renderScreen('light');

    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('session-complete-title')).toHaveTextContent(
      SESSION_COMPLETE_COPY.title
    );
    expect(
      screen.getByText(SESSION_COMPLETE_COPY.subtitle)
    ).toBeTruthy();
    expect(
      screen.getByText(
        formatSessionCompletePill(BATTERY_META.full.label, 'A')
      )
    ).toBeTruthy();

    // Old stacked boxes/seal/stamp are gone.
    expect(screen.queryByTestId('vault-lock-card')).toBeNull();
    expect(screen.queryByTestId('vault-latch')).toBeNull();
    expect(screen.queryByTestId('vault-stamp')).toBeNull();
    expect(screen.queryByTestId('lifetime-ledger-card')).toBeNull();
    expect(screen.queryByTestId('dopamine-snack-card')).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.dopamineSnack)
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.depositedIntoLedger)
    ).toBeNull();
    expect(
      screen.queryByText(
        new RegExp(SESSION_COMPLETE_COPY.legacy.vaultLockEngaged)
      )
    ).toBeNull();

    // Unified neutral-bordered hero card.
    const heroCard = screen.getByTestId('banked-hero-card');
    expect(flattenedStyle(heroCard).backgroundColor).toBe(lightPalette.card);
    expect(flattenedStyle(heroCard).borderColor).toBe(lightPalette.border);
    expect(flattenedStyle(heroCard).borderWidth).toBe(1);

    const lockBadge = screen.getByTestId('vault-locked-badge');
    expect(flattenedStyle(lockBadge).backgroundColor).toBe(
      lightPalette.selectedTint
    );
    expect(flattenedStyle(lockBadge).borderColor).toBe(
      lightPalette.selectedBorder
    );
    expect(lockBadge).toHaveTextContent(
      SESSION_COMPLETE_COPY.vaultLockedBadge
    );
    expect(screen.getByTestId('hero-session-summary')).toHaveTextContent(
      formatHeroSessionSummary(
        [{ liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 }],
        20
      )
    );

    // Two-column volume stat split with neutral 1px divider.
    expect(screen.getByTestId('hero-stats-row')).toBeTruthy();
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(100)
    );
    expect(
      screen.getByText(SESSION_COMPLETE_COPY.volumeToday)
    ).toBeTruthy();
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(100)
    );
    expect(
      screen.getByText(formatLifetimeSessionsLabel(1))
    ).toBeTruthy();
    const divider = screen.getByTestId('hero-stats-divider');
    expect(flattenedStyle(divider).width).toBe(1);
    expect(flattenedStyle(divider).backgroundColor).toBe(lightPalette.border);
    expect(flattenedStyle(screen.getByTestId('hero-volume-column')).flex).toBe(1);
    expect(flattenedStyle(screen.getByTestId('hero-lifetime-column')).flex).toBe(1);
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.addedToLifetimeBank)
    ).toBeNull();
    expect(screen.queryByTestId('hero-session-meta')).toBeNull();
    expect(screen.queryByTestId('hero-lifetime-meta')).toBeNull();
    expect(screen.getByTestId('affirmation-strip')).toBeTruthy();
    expect(
      flattenedStyle(screen.getByTestId('affirmation-strip')).backgroundColor
    ).toBe(lightPalette.selectedTint);
    expect(screen.getByText(DOPAMINE_SNACKS[0])).toBeTruthy();

    // Compact neutral Forward Momentum Bridge with monochrome bookmark.
    const bridge = screen.getByTestId('forward-momentum-bridge');
    expect(flattenedStyle(bridge).backgroundColor).toBe(lightPalette.card);
    expect(flattenedStyle(bridge).borderColor).toBe(lightPalette.border);
    expect(screen.getByTestId('bookmark-icon')).toBeTruthy();
    expect(screen.getByTestId('next-up-label')).toHaveTextContent(
      nextUpAfterWorkoutA
    );
    expect(screen.getByTestId('forward-momentum-subtext')).toHaveTextContent(
      SESSION_COMPLETE_COPY.forwardMomentumSubtext
    );
    expect(
      screen.queryByText(
        new RegExp(SESSION_COMPLETE_COPY.legacy.spotSaved)
      )
    ).toBeNull();
    expect(screen.queryByTestId('carried-forward-summary')).toBeNull();
    expect(
      screen.queryByText(carriedForwardOrLastTimePattern)
    ).toBeNull();

    // No effort chip is pre-selected.
    expect(useSessionStore.getState().sessionEffort).toBeNull();
    for (const effort of ['easy', 'solid', 'grind'] as const) {
      expect(
        screen.getByTestId(`effort-chip-${effort}`).props.accessibilityState
      ).toMatchObject({ selected: false });
    }
    expect(screen.getByTestId('session-note-input').props.placeholder).toBe(
      SESSION_COMPLETE_COPY.noteInputPlaceholder
    );

    // Governor only on Full Battery.
    expect(screen.getByTestId('governor-card')).toBeTruthy();
    expect(screen.getByText(GOVERNOR_COPY.title)).toBeTruthy();

    // Pinned safe-area footer CTA with concise label.
    const returnHomeButton = screen.getByTestId('return-home-button');
    expect(returnHomeButton).toBeTruthy();
    expect(
      within(returnHomeButton).getByText(SESSION_COMPLETE_COPY.cta)
    ).toBeTruthy();
    expect(screen.getByTestId('session-complete-footer')).toBeTruthy();
    expect(
      within(screen.getByTestId('banked-screen-scroll')).queryByTestId(
        'return-home-button'
      )
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.bankWorkoutCta)
    ).toBeNull();
    expect(
      screen.queryByText(SESSION_COMPLETE_COPY.legacy.uppercaseCta)
    ).toBeNull();

    // Additive-only copy: no shame/streak/calendar language.
    expect(
      screen.queryByText(bannedShamePattern)
    ).toBeNull();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(100);
    expect(state.lastSession).toMatchObject({
      addedKg: 100,
      effort: null,
      note: '',
      safeBonus: false,
      nextUpWorkoutId: 'B',
      nextUpLabel: nextUpAfterWorkoutA,
      completedSets: [
        { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      ],
    });
  });

  it('fires the dual heavy Vault Lock haptic and warm audio cue on mount', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(impactAsyncMock).toHaveBeenCalledTimes(2);
    expect(impactAsyncMock).toHaveBeenNthCalledWith(1, 'heavy');
    expect(impactAsyncMock).toHaveBeenNthCalledWith(2, 'heavy');

    expect(setAudioModeAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
      })
    );
    expect(createAudioPlayerMock).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(latestAudioPlayer().play).toHaveBeenCalledTimes(1);
    });
  });

  it('suppresses Vault Lock haptics and audio when muted', async () => {
    resetStore({ feedbackMuted: true });
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(impactAsyncMock).not.toHaveBeenCalled();
    expect(setAudioModeAsyncMock).not.toHaveBeenCalled();
    expect(createAudioPlayerMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
    expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
  });

  it('toggles feedback mute from the Launch header and persists it', async () => {
    const screen = await renderScreen('light');
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(useSessionStore.getState().feedbackMuted).toBe(false);

    await fireEvent.press(screen.getByTestId('feedback-mute-toggle'));
    expect(useSessionStore.getState().feedbackMuted).toBe(true);

    await flushLedgerPersistence();
    await screen.unmount();
    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
  });

  it.each(['light', 'dark'] as const)(
    'omits the speaker/mute toggle from the Screen 5 header in %s theme',
    async (theme) => {
      const screen = await renderScreen(theme);
      await bankAfterWarmup(screen);

      expect(screen.getByTestId('banked-screen')).toBeTruthy();
      expect(
        screen.getByText(
          formatSessionCompletePill(BATTERY_META.full.label, 'A')
        )
      ).toBeTruthy();
      expect(screen.queryByTestId('feedback-mute-toggle')).toBeNull();
      expect(screen.queryByTestId('cue-mode-toggle')).toBeNull();
      expect(
        screen.queryByLabelText(formatMuteToggleLabel(false))
      ).toBeNull();
      expect(
        screen.queryByLabelText(formatMuteToggleLabel(true))
      ).toBeNull();
    }
  );

  it('commits an active session with completed sets once when Screen 5 opens', async () => {
    resetStore({ battery: 'low' });
    await act(async () => {
      useSessionStore.getState().startEmptyBar();
      useSessionStore.getState().completeCurrentSet();
    });
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toHaveLength(1);

    await act(async () => {
      useSessionStore.getState().ensureSessionCommitted();
      useSessionStore.getState().ensureSessionCommitted();
    });

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(100);
    expect(state.workoutId).toBe('B');
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.lastSession?.workoutId).toBe('A');

    await flushLedgerPersistence();
    const stored = await loadLifetimeLedger();
    expect(stored?.sessionsBanked).toBe(1);
    expect(stored?.sessionHistory).toHaveLength(1);
    expect(stored?.lastSession?.workoutId).toBe('A');
  });

  it('re-persists an already-banked session as soon as Screen 5 opens', async () => {
    const completedSets: CompletedSetRecord[] = [
      { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
    ];
    const bankedSession = {
      id: 'session-1',
      programId: 'stronglifts-5x5' as const,
      workoutId: 'A' as const,
      battery: 'full' as const,
      completedSets,
      addedKg: 100,
      effort: null,
      note: '',
      safeBonus: false,
      nextUpWorkoutId: 'B' as const,
      nextUpLabel: nextUpAfterWorkoutA,
      bankedAt: '2026-01-01T10:00:00.000Z',
    };
    resetStore({
      phase: 'banked',
      workoutId: 'B',
      sessionsBanked: 1,
      lifetimeBankKg: 100,
      completedSets,
      lastSession: bankedSession,
      sessionHistory: [bankedSession],
    });
    expect(await loadLifetimeLedger()).toBeNull();

    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();

    await flushLedgerPersistence();
    await flushProgressionPersistence();

    const stored = await loadLifetimeLedger();
    expect(stored?.sessionsBanked).toBe(1);
    expect(stored?.lifetimeBankKg).toBe(100);
    expect(stored?.sessionHistory).toHaveLength(1);
    expect(stored?.lastSession).toMatchObject({
      id: 'session-1',
      workoutId: 'A',
      addedKg: 100,
    });
    expect(await loadProgressionState()).toEqual({
      version: 1,
      liftWeights: {},
      pendingDeloads: [],
    });
    const state = useSessionStore.getState();
    expect(state.sessionsBanked).toBe(1);
    expect(state.workoutId).toBe('B');
    expect(state.lastSession?.id).toBe('session-1');
  });

  it('commits the banked session automatically on Screen 5 open and never duplicates it', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();

    const firstSessionId = useSessionStore.getState().lastSession?.id;
    expect(firstSessionId).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);

    // Re-mounting Screen 5 re-runs the open commit but must stay idempotent.
    await screen.unmount();
    const remounted = await renderScreen('light');
    expect(remounted.getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);
    expect(useSessionStore.getState().workoutId).toBe('B');
    expect(useSessionStore.getState().lastSession?.id).toBe(firstSessionId);
    await remounted.unmount();

    // Force-close right after Screen 5 opens: flush disk writes, wipe memory,
    // and hydrate as a cold app start without ever pressing Done.
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    resetStore();
    await hydrateLedgerFromStorage();

    const restored = useSessionStore.getState();
    expect(restored.sessionsBanked).toBe(1);
    expect(restored.lifetimeBankKg).toBe(100);
    expect(restored.workoutId).toBe('B');
    expect(restored.sessionHistory).toHaveLength(1);
    expect(restored.lastSession).toMatchObject({
      id: firstSessionId,
      workoutId: 'A',
      nextUpWorkoutId: 'B',
      addedKg: 100,
    });
    expect(restored.lastSession?.completedSets).toHaveLength(1);
  });

  it('randomizes the embedded affirmation per mount using the rotating pool', async () => {
    const first = await renderScreen('light');
    await bankAfterWarmup(first);
    expect(first.getByText(DOPAMINE_SNACKS[0])).toBeTruthy();
    await first.unmount();

    (Math.random as jest.Mock).mockReturnValue(0.9999);
    const second = await renderScreen('light');
    expect(second.getByTestId('banked-screen')).toBeTruthy();
    expect(
      second.getByText(DOPAMINE_SNACKS[DOPAMINE_SNACKS.length - 1])
    ).toBeTruthy();
  });

  it('renders work-set hero details, singular/plural counts, and advances Low Battery Squat to Bench press', async () => {
    resetStore({
      phase: 'banked',
      battery: 'low',
      targetWeightKg: 70,
      completedSets: [
        { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
        { liftId: 'squat', role: 'work', ordinal: 1, reps: 5 },
      ],
      sessionsBanked: 3,
      lifetimeBankKg: 800,
    });

    const screen = await renderScreen('dark');

    expect(
      screen.getByText(
        formatSessionCompletePill(BATTERY_META.low.label, 'A')
      )
    ).toBeTruthy();
    expect(screen.getByTestId('hero-session-summary')).toHaveTextContent(
      formatHeroSessionSummary(
        [
          { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
          { liftId: 'squat', role: 'work', ordinal: 1, reps: 5 },
        ],
        70
      )
    );
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(450)
    );
    expect(
      screen.getByText(SESSION_COMPLETE_COPY.volumeToday)
    ).toBeTruthy();
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(800)
    );
    expect(
      screen.getByText(formatLifetimeSessionsLabel(3))
    ).toBeTruthy();
    expect(screen.getByTestId('next-up-label')).toHaveTextContent(
      nextUpAfterWorkoutA
    );
    expect(screen.getByTestId('forward-momentum-subtext')).toHaveTextContent(
      SESSION_COMPLETE_COPY.forwardMomentumSubtext
    );
    expect(screen.queryByTestId('governor-card')).toBeNull();

    const hero = screen.getByTestId('banked-hero-card');
    expect(flattenedStyle(hero).backgroundColor).toBe(darkPalette.card);
    expect(flattenedStyle(hero).borderColor).toBe(darkPalette.border);
    expect(
      flattenedStyle(screen.getByTestId('hero-stats-divider')).backgroundColor
    ).toBe(darkPalette.border);
    const lockBadge = screen.getByTestId('vault-locked-badge');
    expect(flattenedStyle(lockBadge).backgroundColor).toBe(
      darkPalette.selectedTint
    );
    expect(flattenedStyle(lockBadge).borderColor).toBe(
      darkPalette.selectedBorder
    );

    // Opening Screen 5 with seeded banked data must not fabricate a session.
    const seeded = useSessionStore.getState();
    expect(seeded.sessionsBanked).toBe(3);
    expect(seeded.lifetimeBankKg).toBe(800);
    expect(seeded.workoutId).toBe('A');
    expect(seeded.lastSession).toBeNull();
  });

  it('saves Easy | Solid | Grind and an optional note across re-render and restart', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    await fireEvent.press(screen.getByTestId('effort-chip-easy'));
    await flushLedgerPersistence();
    const afterEffort = await loadLifetimeLedger();
    expect(afterEffort?.sessionsBanked).toBe(1);
    expect(afterEffort?.sessionHistory).toHaveLength(1);
    expect(afterEffort?.lastSession).toMatchObject({
      effort: 'easy',
      note: '',
    });

    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Felt smooth today'
    );
    await flushLedgerPersistence();
    const afterNote = await loadLifetimeLedger();
    expect(afterNote?.sessionsBanked).toBe(1);
    expect(afterNote?.sessionHistory).toHaveLength(1);
    expect(afterNote?.lastSession).toMatchObject({
      effort: 'easy',
      note: 'Felt smooth today',
    });

    expect(useSessionStore.getState().sessionEffort).toBe('easy');
    expect(useSessionStore.getState().sessionNote).toBe('Felt smooth today');
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'easy',
      note: 'Felt smooth today',
    });
    expect(
      screen.getByTestId('effort-chip-easy').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('effort-chip-solid').props.accessibilityState
    ).toMatchObject({ selected: false });

    // Re-mounting the banked screen (same store) keeps the logged values.
    await screen.unmount();
    const remounted = await renderScreen('light');
    expect(
      remounted.getByTestId('effort-chip-easy').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(remounted.getByTestId('session-note-input').props.value).toBe(
      'Felt smooth today'
    );
    await remounted.unmount();

    // Simulated restart: wipe memory, hydrate from AsyncStorage.
    await flushLedgerPersistence();
    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'easy',
      note: 'Felt smooth today',
    });
    expect(useSessionStore.getState().lifetimeBankKg).toBe(100);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);

    const restarted = await renderScreen('light');
    expect(restarted.getByTestId('launch-screen')).toBeTruthy();
    expect(
      restarted.getByText(ACTIVE_SET_COPY.lastSessionBanked)
    ).toBeTruthy();
    expect(
      restarted.getByText(
        formatCarryoverSummary('easy', 'Felt smooth today')
      )
    ).toBeTruthy();
  });

  it('allows closing without picking an effort and leaves effort unrecorded', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(screen.getByTestId('effort-chip-easy').props.accessibilityState).toMatchObject(
      { selected: false }
    );
    expect(screen.getByTestId('effort-chip-solid').props.accessibilityState).toMatchObject(
      { selected: false }
    );
    expect(screen.getByTestId('effort-chip-grind').props.accessibilityState).toMatchObject(
      { selected: false }
    );

    await fireEvent.press(screen.getByTestId('return-home-button'));
    await flushLedgerPersistence();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(useSessionStore.getState().lastSession?.effort).toBeNull();
    expect(screen.queryByTestId('last-session-carryover')).toBeNull();

    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().lastSession?.effort).toBeNull();
  });

  it('banks, closes to Launch, preserves stored effort, and never echoes it on the next Screen 5', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    await fireEvent.press(screen.getByTestId('effort-chip-grind'));
    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Heavy but finished'
    );

    await fireEvent.press(screen.getByTestId('return-home-button'));
    await flushLedgerPersistence();
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    const storedAfterDone = await loadLifetimeLedger();
    expect(storedAfterDone?.sessionsBanked).toBe(1);
    expect(storedAfterDone?.sessionHistory).toHaveLength(1);
    expect(storedAfterDone?.lastSession).toMatchObject({
      effort: 'grind',
      note: 'Heavy but finished',
    });
    expect(
      screen.getByText(
        formatProgramWorkoutPill(
          PROGRAMS['stronglifts-5x5'].name,
          'B'
        )
      )
    ).toBeTruthy();
    expect(
      screen.getByText(ACTIVE_SET_COPY.lastSessionBanked)
    ).toBeTruthy();
    expect(
      screen.getByText(
        formatCarryoverSummary('grind', 'Heavy but finished')
      )
    ).toBeTruthy();
    expect(useSessionStore.getState().sessionEffort).toBeNull();
    expect(useSessionStore.getState().sessionNote).toBe('');

    // Next session banks; Screen 5 has no carried-forward box or Last time echo.
    await bankAfterWarmup(screen);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(200)
    );
    expect(
      screen.getByText(formatLifetimeSessionsLabel(2))
    ).toBeTruthy();
    expect(screen.queryByTestId('carried-forward-summary')).toBeNull();
    expect(
      screen.queryByText(carriedForwardOrLastTimePattern)
    ).toBeNull();
    // Historical effort remains intact in persistence.
    expect(useSessionStore.getState().sessionHistory[0].effort).toBe('grind');
    expect(useSessionStore.getState().sessionHistory[0].note).toBe(
      'Heavy but finished'
    );
  });

  it('offers at most one capped Safe Bonus toggle on Full Battery and can remove it', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    expect(screen.getAllByTestId('governor-toggle')).toHaveLength(1);
    expect(
      screen.getByTestId('governor-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(
      screen.getByText(GOVERNOR_COPY.explanation)
    ).toBeTruthy();

    const completedBefore = useSessionStore.getState().completedSets.length;
    await fireEvent.press(screen.getByTestId('governor-toggle'));

    expect(
      screen.getByTestId('governor-toggle').props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(useSessionStore.getState().safeBonusEnabled).toBe(true);
    expect(useSessionStore.getState().lastSession?.safeBonus).toBe(true);
    expect(screen.getByTestId('governor-active-note')).toBeTruthy();
    expect(useSessionStore.getState().completedSets).toHaveLength(
      completedBefore
    );
    expect(screen.getAllByTestId('governor-toggle')).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('governor-toggle'));
    expect(
      screen.getByTestId('governor-toggle').props.accessibilityState
    ).toMatchObject({ checked: false });
    expect(useSessionStore.getState().safeBonusEnabled).toBe(false);
    expect(useSessionStore.getState().lastSession?.safeBonus).toBe(false);
  });

  it.each(['low', 'half'] as const)(
    'never shows The Governor on %s battery sessions',
    async (battery) => {
      resetStore({ battery });
      const screen = await renderScreen('light');
      await bankAfterWarmup(screen);

      expect(screen.getByTestId('banked-screen')).toBeTruthy();
      expect(screen.queryByTestId('governor-card')).toBeNull();
      expect(screen.queryByTestId('governor-toggle')).toBeNull();

      await act(async () => {
        useSessionStore.getState().toggleSafeBonus();
      });
      expect(useSessionStore.getState().safeBonusEnabled).toBe(false);
    }
  );

  it('opens Session Complete and persists the ledger when all scheduled lifts finish', async () => {
    resetStore({ battery: 'low' });
    const screen = await renderScreen('light');

    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await completeRemainingWarmups(screen);
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();
    expect(
      screen.getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'work',
          ordinal: 1,
          totalInRole: 1,
        })
      )
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushLedgerPersistence();

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('hero-session-summary')).toHaveTextContent(
      formatHeroSessionSummary(lowBatteryCompletedSets, 20)
    );
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(400)
    );
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(400)
    );
    expect(
      screen.getByText(formatLifetimeSessionsLabel(1))
    ).toBeTruthy();
    expect(screen.getByTestId('next-up-label')).toHaveTextContent(
      nextUpAfterWorkoutA
    );

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(400);
    expect(state.lastSession?.completedSets).toHaveLength(5);
    expect(state.lastSession?.nextUpWorkoutId).toBe('B');
    expect(state.lastSession?.nextUpLabel).toBe(
      nextUpAfterWorkoutA
    );
  });

  it('renders Session Complete cleanly in dark theme', async () => {
    const screen = await renderScreen('dark');
    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('session-complete-title')).toHaveTextContent(
      SESSION_COMPLETE_COPY.title
    );
    expect(screen.getByTestId('banked-hero-card')).toBeTruthy();
    expect(screen.getByTestId('affirmation-strip')).toBeTruthy();
    expect(flattenedStyle(screen.getByTestId('banked-hero-card')).borderColor).toBe(
      darkPalette.border
    );
    expect(
      flattenedStyle(screen.getByTestId('return-home-button')).backgroundColor
    ).toBe(darkPalette.accentPrimary);
  });
});
