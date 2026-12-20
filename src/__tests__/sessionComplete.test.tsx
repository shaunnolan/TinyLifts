import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import * as ExpoAudio from 'expo-audio';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { resetVaultLockFeedbackForTests } from '../feedback/vaultLockFeedback';
import { DOPAMINE_SNACKS } from '../ledger/dopamineSnacks';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
} from '../storage/ledgerStorage';
import {
  hydrateLedgerFromStorage,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const impactAsyncMock = Haptics.impactAsync as jest.Mock;
const createAudioPlayerMock = ExpoAudio.createAudioPlayer as jest.Mock;
const setAudioModeAsyncMock = ExpoAudio.setAudioModeAsync as jest.Mock;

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
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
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

describe('Session Complete & Banked payoff', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    resetStore();
    jest.clearAllMocks();
    resetVaultLockFeedbackForTests();
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders the full Vault Lock payoff, ledger, bridge, logging, and CTA after banking early', async () => {
    const screen = await renderScreen('light');

    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByText('Workout saved! You banked it.')).toBeTruthy();
    expect(screen.getByText('Every single rep counted today.')).toBeTruthy();
    expect(
      screen.getByText('Full Battery session • Workout A')
    ).toBeTruthy();

    // Vault Lock deposit card
    expect(screen.getByTestId('vault-lock-card')).toBeTruthy();
    expect(screen.getByTestId('vault-latch')).toBeTruthy();
    expect(screen.getByText('VAULT LOCK ENGAGED')).toBeTruthy();
    expect(screen.getByText('✓ BANKED')).toBeTruthy();
    expect(screen.getByText('Squat — Full Battery Session')).toBeTruthy();
    expect(screen.getByText('20 kg warm-up')).toBeTruthy();
    expect(screen.getByText('1 set • 5 reps logged')).toBeTruthy();
    expect(
      screen.getByText('Deposited into Lifetime Bank Ledger')
    ).toBeTruthy();

    // Randomised Dopamine Snack (Math.random mocked to 0)
    expect(screen.getByTestId('dopamine-snack-card')).toBeTruthy();
    expect(screen.getByText('💡 Dopamine snack')).toBeTruthy();
    expect(screen.getByText(DOPAMINE_SNACKS[0])).toBeTruthy();

    // Additive Lifetime Bank Ledger
    expect(screen.getByTestId('lifetime-ledger-card')).toBeTruthy();
    expect(
      screen.getByText('+ 100 kg added to your lifetime bank')
    ).toBeTruthy();
    expect(screen.getByText('1 total sessions banked')).toBeTruthy();
    expect(screen.getByTestId('ledger-lifetime-total').props.children).toBe(
      '100 kg'
    );

    // Forward Momentum Bridge
    expect(screen.getByTestId('forward-momentum-bridge')).toBeTruthy();
    expect(
      screen.getByText(
        'Next up: Squat — Empty Bar (20 kg × 5 reps) · Spot saved.'
      )
    ).toBeTruthy();
    expect(
      screen.getByText('Your spot is saved. No friction when you return.')
    ).toBeTruthy();

    // Fast 2-tap logging
    expect(screen.getByText('How did it feel today?')).toBeTruthy();
    expect(screen.getByTestId('effort-chip-easy')).toBeTruthy();
    expect(screen.getByTestId('effort-chip-solid')).toBeTruthy();
    expect(screen.getByTestId('effort-chip-grind')).toBeTruthy();
    expect(
      screen.getByTestId('effort-chip-solid').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(screen.getByTestId('session-note-input').props.placeholder).toBe(
      'Quick note (optional)...'
    );

    // Governor only on Full Battery
    expect(screen.getByTestId('governor-card')).toBeTruthy();
    expect(screen.getByText('1 Safe Bonus Exercise (3 min max)')).toBeTruthy();

    // Final close CTA
    expect(screen.getByText('BANK WORKOUT & CLOSE')).toBeTruthy();
    expect(screen.getByTestId('return-home-button')).toBeTruthy();

    // Additive-only copy: no shame/streak/calendar language
    expect(
      screen.queryByText(/streak|missed|overdue|calendar|broken|failed/i)
    ).toBeNull();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(100);
    expect(state.lastSession).toMatchObject({
      addedKg: 100,
      effort: 'solid',
      note: '',
      safeBonus: false,
      nextUpWorkoutId: 'B',
      nextUpLabel:
        'Next up: Squat — Empty Bar (20 kg × 5 reps) · Spot saved.',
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
    expect(screen.getByTestId('feedback-mute-toggle')).toBeTruthy();
  });

  it('toggles feedback mute from the screen header and persists it', async () => {
    const screen = await renderScreen('light');
    expect(
      screen.getByTestId('launch-screen')
    ).toBeTruthy();
    expect(useSessionStore.getState().feedbackMuted).toBe(false);

    await fireEvent.press(screen.getByTestId('feedback-mute-toggle'));
    expect(useSessionStore.getState().feedbackMuted).toBe(true);

    await flushLedgerPersistence();
    await screen.unmount();
    resetStore();
    await hydrateLedgerFromStorage();
    expect(useSessionStore.getState().feedbackMuted).toBe(true);
  });

  it('randomizes the Dopamine Snack per mount using the affirmation pool', async () => {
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

  it('renders work-set vault details and computes the additive ledger from all completed sets', async () => {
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

    expect(screen.getByText('Low Battery session • Workout A')).toBeTruthy();
    expect(screen.getByText('Squat — Low Battery Session')).toBeTruthy();
    expect(screen.getByText('1 top set of 70 kg • 20 kg warm-up')).toBeTruthy();
    expect(screen.getByText('2 sets • 10 reps logged')).toBeTruthy();
    expect(
      screen.getByText('+ 450 kg added to your lifetime bank')
    ).toBeTruthy();
    expect(screen.getByText('3 total sessions banked')).toBeTruthy();
    expect(screen.getByTestId('ledger-lifetime-total').props.children).toBe(
      '800 kg'
    );
  });

  it('saves Easy | Solid | Grind and an optional note across re-render and restart', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    await fireEvent.press(screen.getByTestId('effort-chip-easy'));
    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Felt smooth today'
    );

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

    const restarted = await renderScreen('light');
    expect(restarted.getByTestId('launch-screen')).toBeTruthy();
    expect(restarted.getByText('Last session banked')).toBeTruthy();
    expect(
      restarted.getByText('Last time: Easy — "Felt smooth today"')
    ).toBeTruthy();
  });

  it('banks, closes to Launch, and carries effort/note into the next session bridge', async () => {
    const screen = await renderScreen('light');
    await bankAfterWarmup(screen);

    await fireEvent.press(screen.getByTestId('effort-chip-grind'));
    await fireEvent.changeText(
      screen.getByTestId('session-note-input'),
      'Heavy but finished'
    );
    await flushLedgerPersistence();

    await fireEvent.press(screen.getByTestId('return-home-button'));
    expect(screen.getByTestId('launch-screen')).toBeTruthy();
    expect(screen.getByText('StrongLifts 5x5 • Workout B')).toBeTruthy();
    expect(screen.getByText('Last session banked')).toBeTruthy();
    expect(
      screen.getByText('Last time: Grind — "Heavy but finished"')
    ).toBeTruthy();
    expect(useSessionStore.getState().sessionEffort).toBe('solid');
    expect(useSessionStore.getState().sessionNote).toBe('');

    // Next session banks and surfaces the prior session's log in its bridge.
    await bankAfterWarmup(screen);
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByText('2 total sessions banked')).toBeTruthy();
    expect(screen.getByTestId('carried-forward-summary').props.children).toBe(
      'Last time: Grind — "Heavy but finished"'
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
      screen.getByText(
        'You killed it today. Saving that extra 10% of energy is how you protect next session.'
      )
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
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    expect(screen.getByTestId('rest-timer-screen')).toBeTruthy();
    await act(async () => {
      useSessionStore.getState().finishRest();
    });
    expect(screen.getByTestId('active-set-screen')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('done-reps-button'));
    await flushLedgerPersistence();

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByText('Squat — Low Battery Session')).toBeTruthy();
    expect(
      screen.getByText('+ 200 kg added to your lifetime bank')
    ).toBeTruthy();
    expect(screen.getByText('1 total sessions banked')).toBeTruthy();

    const state = useSessionStore.getState();
    expect(state.phase).toBe('banked');
    expect(state.sessionsBanked).toBe(1);
    expect(state.lifetimeBankKg).toBe(200);
    expect(state.lastSession?.completedSets).toHaveLength(2);
  });

  it('renders Session Complete cleanly in dark theme', async () => {
    const screen = await renderScreen('dark');
    await bankAfterWarmup(screen);

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByText('Workout saved! You banked it.')).toBeTruthy();
    expect(screen.getByTestId('lifetime-ledger-card')).toBeTruthy();
    expect(screen.getByTestId('vault-lock-card')).toBeTruthy();
  });
});
