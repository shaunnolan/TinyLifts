import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ACTIVE_SET_COPY } from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatDeloadWeightChange,
  formatDoneButtonLabel,
  formatHitFewerRepsLabel,
  formatRepsWeight,
  formatVolumeDeltaKg,
} from '../copy/format';
import { HERO_SUMMARY_COPY } from '../copy/ledgerCopy';
import { SESSION_COMPLETE_COPY } from '../copy/sessionCompleteCopy';
import { formatWeightKg } from '../copy/weight';
import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import { findBannedNotificationTerms } from '../notifications/notificationCopy';
import {
  CompletedSetRecord,
  expandPlanSets,
  getCurrentPlannedSet,
} from '../program/programEngine';
import {
  DELOAD_MESSAGE,
  PROGRESSION_POLICY,
  formatDeloadNotice,
  formatRestMissedRepDetail,
  formatVaultMissedRepAffirmation,
  REST_MISSED_REP_HEADLINE,
} from '../program/progression';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  clearLifetimeLedgerStorage,
  flushLedgerPersistence,
} from '../storage/ledgerStorage';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
} from '../storage/progressionStorage';
import {
  hydrateLedgerFromStorage,
  hydrateProgressionFromStorage,
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { lightPalette } from '../theme/tokens';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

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
    // Explicit 70 kg Squat fixture preserves the loaded ramp/shortfall
    // scenarios (StrongLifts day-one defaults are bar-relative).
    liftWeights: { squat: 70 },
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    stationEnvironment: 'same-rack',
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    safeBonusEnabled: false,
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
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

function heroWeight(weightKg: number): string {
  return `${formatWeightKg(weightKg)} ${HERO_SUMMARY_COPY.weightUnit}`;
}

function heroUniformSummary(
  sets: number,
  reps: number,
  weightKg: number
): string {
  return `${sets}${HERO_SUMMARY_COPY.timesSeparator}${reps}${
    HERO_SUMMARY_COPY.atSeparator
  }${heroWeight(weightKg)}`;
}

function heroRepsListSummary(
  repsList: readonly number[],
  weightKg: number
): string {
  return `${repsList.join(HERO_SUMMARY_COPY.repsSeparator)}${
    HERO_SUMMARY_COPY.atSeparator
  }${heroWeight(weightKg)}`;
}

function minHeightOf(style: unknown): number | undefined {
  return StyleSheet.flatten(style as never)?.minHeight;
}

function minWidthOf(style: unknown): number | undefined {
  return StyleSheet.flatten(style as never)?.minWidth;
}

function expectNoBannedCopy(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  const renderedCopy = screen
    .queryAllByText(/./)
    .map((node) => String(node.props.children))
    .join(' ');
  expect(findBannedNotificationTerms(renderedCopy)).toEqual([]);
}

async function finishRest() {
  await act(async () => {
    useSessionStore.getState().finishRest();
  });
}

async function finishRemainingWarmups(
  screen: Awaited<ReturnType<typeof renderScreen>>
) {
  while (true) {
    const state = useSessionStore.getState();
    const plan = selectSessionPlan({
      programId: state.programId,
      workoutId: state.workoutId,
      battery: state.battery,
      equipmentConfig: state.equipmentConfig,
      liftWeights: state.liftWeights,
    });
    const nextSet = getCurrentPlannedSet(
      plan,
      state.completedSets,
      state.liftWeights
    );
    if (!nextSet || nextSet.role !== 'warmup') {
      return;
    }
    await fireEvent.press(screen.getByTestId('done-reps-button'));
    const phase = useSessionStore.getState().phase;
    if (phase === 'rest') {
      await finishRest();
    } else if (phase === 'breather') {
      await act(async () => {
        useSessionStore.getState().skipBreather();
      });
    }
  }
}

describe('Neutral missed-rep logging flow', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearLifetimeLedgerStorage();
    await clearProgressionStorage();
    resetStore();
    jest.clearAllMocks();
  });

  it('shows only Done and a quiet exit link on warm-up sets and blocks warm-up missed-rep state', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'warmup',
          ordinal: 1,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();

    expect(getByTestId('done-reps-button')).toHaveTextContent(
      formatDoneButtonLabel(5, true)
    );
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(queryByTestId('neutral-rep-grid')).toBeNull();

    const exitLink = getByTestId('bank-today-button');
    expect(exitLink).toHaveTextContent(ACTIVE_SET_COPY.bankToday);
    const exitStyle = flattenedStyle(exitLink);
    expect(exitStyle.minHeight).toBeGreaterThanOrEqual(44);
    expect(exitStyle.minHeight).toBeLessThanOrEqual(48);
    expect(exitStyle.borderWidth).toBeUndefined();
    expect(exitStyle.backgroundColor).toBeUndefined();
    expect(
      flattenedStyle(getByText(ACTIVE_SET_COPY.bankToday)).color
    ).toBe(lightPalette.inkSecondary);

    // Even a direct short-rep call on a warm-up set cannot log a missed set.
    await act(async () => {
      useSessionStore.getState().completeCurrentSet(3);
    });
    expect(useSessionStore.getState().completedSets[0]).toMatchObject({
      role: 'warmup',
      reps: 5,
      targetReps: 5,
    });
    expect(useSessionStore.getState().lastSetFeedback).toBeNull();
    expect(useSessionStore.getState().phase).toBe('active');
    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'warmup',
          ordinal: 2,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();
    expect(queryByTestId('short-set-outcome')).toBeNull();
  });

  it('uses a 3-tier work-set footer, shows the calm notice only during rest, and clears it on finish or skip', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'warmup',
          ordinal: 2,
          totalInRole: 4,
        })
      )
    ).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    await finishRemainingWarmups(screen);

    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expectNoBannedCopy(screen);

    // Tier 1: primary Done.
    const doneButton = getByTestId('done-reps-button');
    expect(doneButton).toHaveTextContent(formatDoneButtonLabel(5, false));
    expect(flattenedStyle(doneButton).backgroundColor).toBe(
      lightPalette.accentPrimary
    );
    expect(flattenedStyle(doneButton).minHeight).toBeGreaterThanOrEqual(52);

    // Tier 2: neutral outline Hit fewer button.
    const fewerButton = getByTestId('hit-fewer-reps-button');
    expect(fewerButton).toHaveTextContent(formatHitFewerRepsLabel(5));
    expect(flattenedStyle(fewerButton).backgroundColor).toBe(lightPalette.card);
    expect(flattenedStyle(fewerButton).borderColor).toBe(lightPalette.border);
    expect(flattenedStyle(fewerButton).borderWidth).toBe(1);
    expect(flattenedStyle(fewerButton).minHeight).toBe(48);
    expect(
      flattenedStyle(getByText(formatHitFewerRepsLabel(5))).color
    ).toBe(lightPalette.inkSecondary);

    // Tier 3: centered borderless exit link.
    const exitLink = getByTestId('bank-today-button');
    expect(flattenedStyle(exitLink).minHeight).toBeGreaterThanOrEqual(44);
    expect(flattenedStyle(exitLink).minHeight).toBeLessThanOrEqual(48);
    expect(flattenedStyle(exitLink).borderWidth).toBeUndefined();
    expect(flattenedStyle(exitLink).backgroundColor).toBeUndefined();
    expect(
      flattenedStyle(getByText(ACTIVE_SET_COPY.bankToday)).color
    ).toBe(lightPalette.inkSecondary);

    await fireEvent.press(fewerButton);
    expect(getByTestId('neutral-rep-grid')).toBeTruthy();
    for (const reps of [1, 2, 3, 4]) {
      const option = getByTestId(`rep-option-${reps}`);
      expect(minHeightOf(option.props.style)).toBeGreaterThanOrEqual(48);
      expect(minWidthOf(option.props.style)).toBeGreaterThanOrEqual(48);
      expect(option).toHaveTextContent(String(reps));
    }
    expectNoBannedCopy(screen);

    await fireEvent.press(getByTestId('rep-option-3'));
    expect(useSessionStore.getState().phase).toBe('rest');
    expect(getByTestId('rest-missed-rep-notice')).toBeTruthy();
    expect(getByText(REST_MISSED_REP_HEADLINE)).toBeTruthy();
    expect(
      getByText(formatRestMissedRepDetail({ reps: 3, targetReps: 5 }))
    ).toBeTruthy();
    expectNoBannedCopy(screen);
    const notice = getByTestId('rest-missed-rep-notice');
    expect(flattenedStyle(notice).backgroundColor).toBe(
      lightPalette.surfaceTint
    );
    expect(flattenedStyle(notice).borderColor).toBe(lightPalette.border);

    // Finishing rest clears the notice before rendering the next active set.
    await finishRest();
    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'work',
          ordinal: 2,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(queryByTestId('short-set-outcome')).toBeNull();
    expect(useSessionStore.getState().lastSetFeedback).toBeNull();

    // Skipping rest clears the transient notice immediately as well.
    await fireEvent.press(getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(getByTestId('rep-option-4'));
    expect(getByTestId('rest-missed-rep-notice')).toBeTruthy();
    await fireEvent.press(getByTestId('rest-skip-button'));
    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'work',
          ordinal: 3,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    expect(queryByTestId('short-set-outcome')).toBeNull();
    expect(useSessionStore.getState().lastSetFeedback).toBeNull();
  });

  it('repeats the same working weight next session and uses end-of-session copy in the vault affirmation', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await finishRemainingWarmups(screen);

    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 70))).toBeTruthy();
    await fireEvent.press(getByTestId('hit-fewer-reps-button'));
    await fireEvent.press(getByTestId('rep-option-4'));
    expect(useSessionStore.getState().lastSetFeedback).toMatchObject({
      role: 'work',
      actualReps: 4,
      targetReps: 5,
      message: REST_MISSED_REP_HEADLINE,
    });
    await finishRest();
    expect(queryByTestId('short-set-outcome')).toBeNull();
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(queryByTestId('short-set-outcome')).toBeNull();
    expect(queryByTestId('rest-missed-rep-notice')).toBeNull();
    const bankedState = useSessionStore.getState();
    expect(getByTestId('hero-lift-row-squat')).toBeTruthy();
    expect(getByTestId('hero-lift-name-squat')).toHaveTextContent('Squat');
    const summaryNode = getByTestId('hero-lift-summary-squat');
    expect(summaryNode).toHaveTextContent(heroUniformSummary(1, 4, 70));
    expect(summaryNode).not.toHaveTextContent('•');
    expect(getByTestId('hero-session-summary')).not.toHaveTextContent(
      HERO_SUMMARY_COPY.warmupSetSingular
    );
    expect(getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(900)
    );
    expect(getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(queryByTestId('hero-volume-warmup-note')).toBeNull();
    expect(getByTestId('hero-lift-pr-pill-squat')).toBeTruthy();
    expect(getByTestId('hero-lift-pr-text-squat')).toHaveTextContent(
      SESSION_COMPLETE_COPY.rowPrLabel
    );
    expect(queryByTestId('hero-lift-weight-squat')).toBeNull();
    expect(getByTestId('affirmation-text')).toHaveTextContent(
      formatVaultMissedRepAffirmation({ reps: 4, targetReps: 5 })
    );
    expect(useSessionStore.getState().liftWeights.squat).toBe(70);
    expect(useSessionStore.getState().lastSession?.completedSets).toMatchObject([
      { role: 'warmup', ordinal: 1, reps: 5, targetReps: 5, targetWeightKg: 30 },
      { role: 'warmup', ordinal: 2, reps: 5, targetReps: 5, targetWeightKg: 40 },
      { role: 'warmup', ordinal: 3, reps: 3, targetReps: 3, targetWeightKg: 50 },
      { role: 'warmup', ordinal: 4, reps: 2, targetReps: 2, targetWeightKg: 60 },
      { role: 'work', ordinal: 1, reps: 4, targetReps: 5, targetWeightKg: 70 },
    ]);

    await fireEvent.press(getByTestId('return-home-button'));
    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await finishRemainingWarmups(screen);

    // Next session still uses the same 70 kg working weight.
    expect(
      getByText(
        formatActiveSetPill('Squat', {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 70))).toBeTruthy();
    expect(useSessionStore.getState().liftWeights.squat).toBe(70);
  });

  it('formats uneven rep counts on the vault hero without slash fractions and removes the standalone banner', async () => {
    const unevenSets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 1,
        targetReps: 5,
        targetWeightKg: 20,
      },
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 2,
        reps: 2,
        targetReps: 5,
        targetWeightKg: 20,
      },
    ];
    resetStore({
      phase: 'banked',
      battery: 'low',
      targetWeightKg: 20,
      sessionsBanked: 1,
      lifetimeBankKg: 60,
      completedSets: unevenSets,
    });

    const screen = await renderScreen('dark');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('hero-lift-row-squat')).toBeTruthy();
    expect(screen.getByTestId('hero-lift-name-squat')).toHaveTextContent(
      'Squat'
    );
    const summary = screen.getByTestId('hero-lift-summary-squat');
    expect(summary).toHaveTextContent(heroRepsListSummary([1, 2], 20));
    expect(summary).not.toHaveTextContent(/1\/2/);
    expect(summary).not.toHaveTextContent('•');
    expect(screen.getByTestId('hero-session-summary')).not.toHaveTextContent(
      /\d\/\d/
    );
    const volumeLabel = screen.getByTestId('today-volume-label');
    expect(volumeLabel).toHaveTextContent(SESSION_COMPLETE_COPY.volumeToday);
    expect(volumeLabel).not.toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups,
      { exact: false }
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(60)
    );
    expect(screen.queryByTestId('short-set-outcome')).toBeNull();
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      formatVaultMissedRepAffirmation({ reps: 2, targetReps: 5 })
    );
  });

  it('renders missed-rep work sets as comma-joined rows while excluding warm-ups', async () => {
    const missedRepSets: CompletedSetRecord[] = [
      {
        liftId: 'squat',
        role: 'warmup',
        ordinal: 1,
        reps: 5,
        targetWeightKg: 20,
      },
      {
        liftId: 'squat',
        role: 'warmup',
        ordinal: 2,
        reps: 5,
        targetWeightKg: 40,
      },
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 70,
      },
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 2,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 70,
      },
      {
        liftId: 'squat',
        role: 'work',
        ordinal: 3,
        reps: 4,
        targetReps: 5,
        targetWeightKg: 70,
      },
    ];
    resetStore({
      phase: 'banked',
      battery: 'full',
      targetWeightKg: 20,
      sessionsBanked: 1,
      lifetimeBankKg: 1280,
      completedSets: missedRepSets,
    });

    const screen = await renderScreen('light');

    const summary = screen.getByTestId('hero-lift-summary-squat');
    expect(summary).toHaveTextContent(heroRepsListSummary([5, 5, 4], 70));
    expect(summary).not.toHaveTextContent(/5\/4/);
    expect(summary).not.toHaveTextContent('•');
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(1280)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
    expect(screen.queryByTestId('hero-volume-warmup-note')).toBeNull();
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      formatVaultMissedRepAffirmation({ reps: 4, targetReps: 5 })
    );
  });

  it('triggers a 10% inventory-rounded deload after three full shortfalls, renders the plain notice, persists it, and uses the new weight next session', async () => {
    resetStore({ battery: 'full', liftWeights: { squat: 70 } });

    // Complete three Full Battery sessions with a short first work set (3/5)
    // and early-bank the partial session so each lift logs a full shortfall.
    for (let session = 1; session <= 3; session += 1) {
      useSessionStore.getState().startEmptyBar();
      for (let guard = 0; guard < 20; guard += 1) {
        const current = useSessionStore.getState();
        if (current.phase === 'breather') {
          current.skipBreather();
          continue;
        }
        if (current.phase === 'rest') {
          current.finishRest();
          continue;
        }
        if (current.phase !== 'active') {
          break;
        }
        const plan = selectSessionPlan(current);
        const nextSet = getCurrentPlannedSet(
          plan,
          current.completedSets,
          current.liftWeights
        );
        if (!nextSet) {
          break;
        }
        if (nextSet.role === 'warmup') {
          current.completeCurrentSet();
        } else {
          current.completeCurrentSet(3); // short first work set
          break;
        }
      }
      expect(useSessionStore.getState().phase).toBe('rest');
      useSessionStore.getState().skipRest();
      expect(useSessionStore.getState().phase).toBe('active');
      useSessionStore.getState().bankSession();
      expect(useSessionStore.getState().phase).toBe('banked');
      expect(useSessionStore.getState().sessionHistory).toHaveLength(session);
      expect(useSessionStore.getState().lastSetFeedback).toBeNull();
      if (session < 3) {
        expect(useSessionStore.getState().pendingDeloads).toEqual([]);
        expect(useSessionStore.getState().liftWeights.squat).toBe(70);
        useSessionStore.getState().resetToLaunch();
      }
    }

    await flushLedgerPersistence();
    await flushProgressionPersistence();

    const stateAfter = useSessionStore.getState();
    expect(stateAfter.pendingDeloads).toEqual([
      {
        liftId: 'squat',
        liftName: 'Squat',
        previousWeightKg: 70,
        newWeightKg: 62.5,
        message: DELOAD_MESSAGE,
      },
    ]);
    expect(stateAfter.liftWeights.squat).toBe(62.5);
    expect(await loadProgressionState()).toMatchObject({
      liftWeights: { squat: 62.5 },
      pendingDeloads: [{ liftId: 'squat', newWeightKg: 62.5 }],
    });

    // Banked screen renders the plain matter-of-fact deload notice.
    const screen = await renderScreen('light');
    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    expect(screen.getByTestId('deload-message-squat')).toBeTruthy();
    expect(screen.getByTestId('deload-notice-squat')).toHaveTextContent(
      formatDeloadNotice(62.5)
    );
    expect(screen.getByTestId('deload-notice-squat')).toHaveTextContent(
      new RegExp(PROGRESSION_POLICY.deloadRoundingPhrase)
    );
    expect(screen.queryByText(PROGRESSION_POLICY.retiredDeloadRoundingPattern))
      .toBeNull();
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.topLiftLabel
    );
    const tintedWeight = screen.getByTestId('hero-lift-weight-squat');
    expect(tintedWeight).toHaveTextContent(
      `${formatWeightKg(70)} ${HERO_SUMMARY_COPY.weightUnit}`
    );
    expect(flattenedStyle(tintedWeight).fontWeight).toBe('600');
    expect(screen.queryByTestId('hero-lift-pr-pill-squat')).toBeNull();
    expect(
      screen.getByText(formatDeloadWeightChange('Squat', 70, 62.5))
    ).toBeTruthy();
    expect(screen.getByTestId('affirmation-text')).toHaveTextContent(
      formatVaultMissedRepAffirmation({ reps: 3, targetReps: 5 })
    );
    expect(screen.queryByTestId('short-set-outcome')).toBeNull();
    expectNoBannedCopy(screen);

    // The next session starts at the deloaded working weight.
    await fireEvent.press(screen.getByTestId('return-home-button'));
    await fireEvent.press(screen.getByTestId('start-empty-bar-button'));
    await finishRemainingWarmups(screen);
    expect(
      screen.getByText(
        formatActiveSetPill('Squat', {
          role: 'work',
          ordinal: 1,
          totalInRole: 5,
        })
      )
    ).toBeTruthy();
    expect(screen.getByText(formatRepsWeight(5, 62.5))).toBeTruthy();

    // Simulated restart restores the history and deloaded weight.
    await flushLedgerPersistence();
    await flushProgressionPersistence();
    resetStore();
    await act(async () => {
      await hydrateLedgerFromStorage();
      await hydrateProgressionFromStorage();
    });
    const hydrated = useSessionStore.getState();
    expect(hydrated.sessionHistory).toHaveLength(3);
    expect(hydrated.sessionHistory[2].completedSets[4]).toMatchObject({
      liftId: 'squat',
      role: 'work',
      reps: 3,
      targetReps: 5,
      targetWeightKg: 70,
    });
    expect(hydrated.liftWeights.squat).toBe(62.5);
    // The one-time deload banner was dismissed when closing Session Complete.
    expect(hydrated.pendingDeloads).toEqual([]);
  });
});
