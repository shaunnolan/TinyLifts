import React from 'react';
import { StyleSheet } from 'react-native';
import {
  act,
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  ACTIVE_SET_COPY,
  PLATE_CHANGE_COPY,
} from '../copy/activeSetCopy';
import {
  BREATHER_CTA_LABEL,
  BREATHER_COPY,
  BREATHER_DURATION_MS,
  formatBreatherTime,
} from '../breather/breatherTimer';
import {
  formatActiveSetPill,
  formatBreatherTargetLine,
  formatOptionalEmptyBarPrimerCue,
  formatRepsWeight,
  formatVolumeDeltaKg,
  formatWeightKgLabel,
} from '../copy/format';
import { SESSION_COMPLETE_COPY } from '../copy/sessionCompleteCopy';
import { formatWeightKg } from '../copy/weight';
import { LIFT_NAMES } from '../program/programEngine';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  lightPalette,
  typography,
} from '../theme/tokens';

async function renderScreen(
  theme: 'light' | 'dark' = 'light',
  width = 390
) {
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
    battery: 'low',
    targetWeightKg: 20,
    // Explicit 70 kg Squat fixture preserves the generated warm-up ramp
    // scenarios; StrongLifts day-one defaults sit at the bar.
    liftWeights: { squat: 70 },
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    completedSets: [],
    restEndsAt: null,
    restDurationMs: 0,
    restCuePlayed: false,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
    ...overrides,
  });
}

async function skipBreather() {
  await act(async () => {
    useSessionStore.getState().skipBreather();
  });
}

function textContent(node: { props?: Record<string, any> }): string {
  const children = node.props?.children;
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    return textContent(children as { props?: Record<string, any> });
  }
  return '';
}

function warmupPill(ordinal: number, totalInRole = 4) {
  return formatActiveSetPill(LIFT_NAMES.squat, {
    role: 'warmup',
    ordinal,
    totalInRole,
  });
}

function workPill(ordinal: number, totalInRole: number) {
  return formatActiveSetPill(LIFT_NAMES.squat, {
    role: 'work',
    ordinal,
    totalInRole,
  });
}

describe('Low Battery warm-up flow', () => {
  beforeEach(() => {
    resetStore();
    jest.clearAllMocks();
  });

  it('steps through the commercial plate-friendly warm-up ramp, breather swap, and settled 25 kg work bar', async () => {
    const screen = await renderScreen();
    const {
      getByTestId,
      getByText,
      queryByTestId,
      queryByText,
    } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    // Set 1: 30 kg starts the casual-first ramp with a quiet empty-bar cue.
    expect(getByText(warmupPill(1))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
    expect(queryByText(/Target:/)).toBeNull();
    expect(getByTestId('empty-bar-primer-cue')).toHaveTextContent(
      formatOptionalEmptyBarPrimerCue(20)
    );
    expect(getByTestId('plate-change-each-side')).toHaveTextContent(
      PLATE_CHANGE_COPY.eachSide
    );
    expect(queryByTestId('plate-change-remove')).toBeNull();
    expect(
      within(getByTestId('plate-change-add')).getByText(
        formatWeightKg(5)
      )
    ).toBeTruthy();
    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(getByTestId('delta-add-span')).toBeTruthy();
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryByTestId('plate-halo-add-0')).toBeNull();
    expect(textContent(getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(5)
    );
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-shaft')).toBeTruthy();
    expect(getByTestId('delta-add-arrow-head')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 2: 40 kg keeps the 5 kg and adds another 5 kg per side.
    expect(getByText(warmupPill(2))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 40))).toBeTruthy();
    expect(getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();
    expect(queryByText(/Target:/)).toBeNull();
    expect(queryByTestId('plate-change-remove')).toBeNull();
    expect(
      within(getByTestId('plate-change-add')).getByText(
        formatWeightKg(5)
      )
    ).toBeTruthy();
    const span = getByTestId('delta-add-span');
    const addedPlate = getByTestId('plate-rect-add-1');
    expect(Number(span.props.x1)).toBeCloseTo(
      Number(addedPlate.props.x),
      3
    );
    expect(Number(span.props.x1)).not.toBeCloseTo(
      Number(getByTestId('plate-rect-keep-0').props.x),
      3
    );
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryByText(/Keep the .* on the bar/)).toBeNull();
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-add-1'))).toBe(
      formatWeightKg(5)
    );
    expect(queryByTestId('plate-label-add-0')).toBeNull();
    expect(queryByTestId('plate-rect-remove-0')).toBeNull();
    expect(queryByTestId('plate-label-remove-0')).toBeNull();
    expect(queryByTestId('plate-outline-remove-0')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('hit-fewer-reps-button')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 3: 50 kg keeps both 5 kg plates and adds a third 5 kg plate.
    expect(getByText(warmupPill(3))).toBeTruthy();
    expect(getByText(formatRepsWeight(3, 50))).toBeTruthy();
    expect(getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
    expect(queryByTestId('plate-change-remove')).toBeNull();
    expect(
      within(getByTestId('plate-change-add')).getByText(
        formatWeightKg(5)
      )
    ).toBeTruthy();
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-keep-1'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-add-2'))).toBe(
      formatWeightKg(5)
    );
    expect(queryByTestId('plate-rect-remove-0')).toBeNull();
    expect(queryByTestId('plate-label-remove-0')).toBeNull();
    expect(queryByTestId('plate-outline-remove-0')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // Set 4: 60 kg keeps three 5 kg plates and adds a fourth.
    expect(getByText(warmupPill(4))).toBeTruthy();
    expect(getByText(formatRepsWeight(2, 60))).toBeTruthy();
    expect(getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
    expect(queryByTestId('plate-change-remove')).toBeNull();
    expect(
      within(getByTestId('plate-change-add')).getByText(
        formatWeightKg(5)
      )
    ).toBeTruthy();
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-keep-1'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-keep-2'))).toBe(
      formatWeightKg(5)
    );
    expect(textContent(getByTestId('plate-label-add-3'))).toBe(
      formatWeightKg(5)
    );
    expect(queryByTestId('plate-rect-remove-0')).toBeNull();
    expect(queryByTestId('plate-label-remove-0')).toBeNull();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    expect(getByTestId('bank-today-button')).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));

    // The final warm-up flows into the 60-second Pre-work set breather.
    expect(useSessionStore.getState().phase).toBe('breather');
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([
      5, 5, 5, 5,
    ]);
    expect(getByTestId('breather-screen')).toBeTruthy();
    expect(getByTestId('breather-countdown').props.children).toBe(
      formatBreatherTime(BREATHER_DURATION_MS)
    );
    expect(getByText(BREATHER_COPY)).toBeTruthy();
    expect(getByText(formatBreatherTargetLine(5, 70))).toBeTruthy();
    expect(getByText(BREATHER_CTA_LABEL)).toBeTruthy();
    expect(getByTestId('breather-delta-preview')).toBeTruthy();
    expect(getByTestId('plate-change-each-side')).toHaveTextContent(
      PLATE_CHANGE_COPY.eachSide
    );
    // Four full-bar plates collapse into the quiet Clear bar state instead of
    // four individual Remove chips; the added work plate stays below it.
    expect(getByTestId('plate-change-clear-bar')).toHaveTextContent(
      PLATE_CHANGE_COPY.clearBar
    );
    expect(queryByTestId('plate-change-remove')).toBeNull();
    expect(
      screen.queryAllByTestId(/^plate-change-remove-token-/)
    ).toHaveLength(0);
    const addStrip = within(getByTestId('plate-change-add'));
    expect(
      addStrip.getByTestId('plate-change-add-token-0')
    ).toBeTruthy();
    expect(within(addStrip.getByTestId('plate-change-add-token-0')).getByText(
      formatWeightKg(25)
    )).toBeTruthy();
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(textContent(getByTestId('plate-label-add-0'))).toBe(
      formatWeightKg(25)
    );
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(getByTestId('delta-add-arrow')).toBeTruthy();
    await skipBreather();

    // Then the single Low Battery top work set opens already loaded: the
    // breather handoff commits the clean 25 kg-per-side work stack.
    expect(getByText(workPill(1, 1))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 70))).toBeTruthy();
    expect(queryByTestId('warmup-set-cue')).toBeNull();
    expect(useSessionStore.getState().loadedPlatesPerSideKg).toEqual([25]);
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(textContent(getByTestId('plate-label-keep-0'))).toBe(
      formatWeightKg(25)
    );
    expect(getByTestId('plate-change-none')).toHaveTextContent(
      PLATE_CHANGE_COPY.noChange
    );
    expect(queryByTestId('plate-change-remove')).toBeNull();
    expect(queryByTestId('plate-change-add')).toBeNull();
    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    expect(queryByTestId('delta-add-arrow')).toBeNull();
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryByTestId('delta-add-span')).toBeNull();
    expect(queryByTestId('plate-group-add-0')).toBeNull();
    expect(queryByTestId('plate-group-remove-0')).toBeNull();
    expect(queryByText(/Target:/)).toBeNull();
  });

  it('keeps Bank today available after every warm-up set', async () => {
    const screen = await renderScreen();
    const { getByTestId, getByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByText(warmupPill(2))).toBeTruthy();

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(getByText(warmupPill(3))).toBeTruthy();

    expect(getByTestId('bank-today-button')).toBeTruthy();
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().completedSets).toHaveLength(2);
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
  });

  it('shows the optional empty-bar primer cue without logging it or adding volume', async () => {
    resetStore({
      lifetimeBankKg: 0,
      lastSession: null,
      sessionHistory: [],
    });
    const screen = await renderScreen();
    const { getByTestId, queryByTestId } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(getByTestId('empty-bar-primer-cue')).toHaveTextContent(
      formatOptionalEmptyBarPrimerCue(20)
    );

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(useSessionStore.getState().completedSets).toHaveLength(1);
    await fireEvent.press(getByTestId('bank-today-button'));

    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().lastSession?.completedSets).toHaveLength(
      1
    );
    expect(useSessionStore.getState().lastSession?.addedKg).toBe(150);
    expect(useSessionStore.getState().lifetimeBankKg).toBe(150);
    expect(getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(150)
    );
    expect(getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(150)
    );
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();
  });

  it('handles 0 warm-up sets without a cue or empty state and omits the Screen 5 warm-up suffix', async () => {
    resetStore({ liftWeights: { squat: 20 } });
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId, queryByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    expect(
      getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'work',
          ordinal: 1,
          totalInRole: 1,
        })
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();

    await fireEvent.press(getByTestId('done-reps-button'));

    expect(getByTestId('battery-choice-screen')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('batteryChoice');
    await fireEvent.press(getByTestId('battery-choice-finish-button'));

    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(100)
    );
    const volumeLabel = getByTestId('today-volume-label');
    expect(volumeLabel).toHaveTextContent(SESSION_COMPLETE_COPY.volumeToday);
    expect(volumeLabel).not.toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeIncludesWarmups
    );
  });

  it('handles 1–3 warm-up sets with accurate counts and indexing', async () => {
    resetStore({ liftWeights: { squat: 30 } });
    const screen = await renderScreen();
    const { getByTestId, getByText, queryByTestId, queryByText } = screen;

    await fireEvent.press(getByTestId('start-empty-bar-button'));

    expect(getByText(warmupPill(1, 2))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
    expect(queryByText(/Target:/)).toBeNull();
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();

    await fireEvent.press(getByTestId('done-reps-button'));

    expect(getByText(warmupPill(2, 2))).toBeTruthy();
    expect(getByText(formatRepsWeight(2, 25))).toBeTruthy();
    expect(getByTestId('warmup-set-cue')).toHaveTextContent(
      ACTIVE_SET_COPY.warmupCue
    );
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();

    await fireEvent.press(getByTestId('done-reps-button'));
    expect(useSessionStore.getState().phase).toBe('breather');
    await skipBreather();

    expect(getByText(workPill(1, 1))).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(queryByTestId('warmup-set-cue')).toBeNull();
    expect(queryByText(/Target:/)).toBeNull();
  });

  it.each([
    ['light', 360, lightPalette.inkSecondary],
    ['light', 390, lightPalette.inkSecondary],
    ['dark', 360, darkPalette.inkSecondary],
    ['dark', 390, darkPalette.inkSecondary],
  ] as const)(
    'renders the empty-bar primer cue quietly in %s at %spx',
    async (theme, width, expectedInk) => {
      const screen = await renderScreen(theme, width);
      await fireEvent.press(screen.getByTestId('start-empty-bar-button'));

      const cue = screen.getByTestId('empty-bar-primer-cue');
      expect(cue).toHaveTextContent(formatOptionalEmptyBarPrimerCue(20));
      expect(StyleSheet.flatten(cue.props.style)).toMatchObject({
        color: expectedInk,
        fontSize: typography['body-sm'].fontSize,
      });
    }
  );
});
