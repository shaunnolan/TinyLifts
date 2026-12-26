import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ACTIVE_SET_COPY, FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  BATTERY_SEGMENT_COUNT,
  formatActiveSetPill,
  formatBatteryOptionAccessibilityLabel,
  formatFirstSetCardTitle,
  formatRepsWeight,
  formatRunwayPillLabel,
} from '../copy/format';
import { CHECKMARK, LAUNCH_POLICY } from '../copy/launchCopy';
import { formatCarryoverSummary } from '../ledger/ledgerMath';
import type { BankedSessionLog } from '../ledger/ledgerMath';
import {
  BATTERY_META,
  BATTERY_ORDER,
  LIFT_NAMES,
} from '../program/programEngine';
import { getDefaultWorkingWeightKg } from '../program/liftWeights';
import { runwaySteps, useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { darkPalette, fontFamilies, lightPalette } from '../theme/tokens';
import type { ColorPalette } from '../theme/tokens';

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

const removedHomepageCopyPattern = new RegExp(
  LAUNCH_POLICY.removedHomepageCopy.join('|'),
  'i'
);

const helperBoxStyleKeys = [
  'backgroundColor',
  'borderColor',
  'borderWidth',
  'borderRadius',
  'borderStyle',
  'padding',
  'paddingHorizontal',
  'paddingVertical',
  'minHeight',
] as const;

function flattenedStyle(node: { props: Record<string, any> }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    unknown
  >;
}

function expectPlainHelperLine(
  node: { props: Record<string, any> },
  palette: ColorPalette
) {
  const style = flattenedStyle(node);
  expect(style).toMatchObject({
    color: palette.inkSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamilies.medium,
    textAlign: 'left',
  });
  for (const key of helperBoxStyleKeys) {
    expect(style[key]).toBeUndefined();
  }
}

function collectText(node: unknown, texts: string[] = []): string[] {
  if (typeof node === 'string') {
    texts.push(node);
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
  }
  return texts;
}

function makeBankedSession(
  overrides: Partial<BankedSessionLog> = {}
): BankedSessionLog {
  return {
    id: 'prior-session',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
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
    note: 'Felt steady',
    nextUpWorkoutId: 'B',
    nextUpLabel: 'Next: Workout B',
    bankedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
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
    restEndsAt: null,
    restCuePlayed: false,
    lastSession: null,
    sessionHistory: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    ...overrides,
  });
}

describe('Battery Level triage', () => {
  beforeEach(() => resetStore());

  it('renders the 3-column selector, selected state, plain helper line, and first-set card on Launch', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    const low = getByTestId('battery-option-low');
    const half = getByTestId('battery-option-half');
    const full = getByTestId('battery-option-full');

    expect(low.props.accessibilityLabel).toBe(
      formatBatteryOptionAccessibilityLabel(BATTERY_META.low)
    );
    expect(low.props.accessibilityLabel).toContain(
      `${BATTERY_META.low.segments} of ${BATTERY_SEGMENT_COUNT} segments`
    );
    expect(half.props.accessibilityLabel).toBe(
      formatBatteryOptionAccessibilityLabel(BATTERY_META.half)
    );
    expect(half.props.accessibilityLabel).toContain(
      `${BATTERY_META.half.segments} of ${BATTERY_SEGMENT_COUNT} segments`
    );
    expect(full.props.accessibilityLabel).toBe(
      formatBatteryOptionAccessibilityLabel(BATTERY_META.full)
    );
    expect(full.props.accessibilityLabel).toContain(
      `${BATTERY_META.full.segments} of ${BATTERY_SEGMENT_COUNT} segments`
    );

    expect(low.props.accessibilityState).toMatchObject({ selected: false });
    expect(half.props.accessibilityState).toMatchObject({ selected: false });
    expect(full.props.accessibilityState).toMatchObject({ selected: true });

    for (const level of BATTERY_ORDER) {
      expect(queryByTestId(`battery-check-${level}`)).toBeNull();
      expect(
        within(getByTestId(`battery-option-${level}`)).queryByText(CHECKMARK)
      ).toBeNull();
    }
    const detail = getByTestId('battery-detail-strip');
    expect(detail).toHaveTextContent(BATTERY_META.full.detail);
    expect(detail).not.toHaveTextContent(CHECKMARK);
    expect(detail.props.accessibilityRole).toBeUndefined();
    expect(detail.props.onPress).toBeUndefined();
    expectPlainHelperLine(detail, lightPalette);

    const fullStyle = StyleSheet.flatten(full.props.style) as Record<
      string,
      unknown
    >;
    expect(fullStyle).toMatchObject({
      backgroundColor: lightPalette.selectionFill,
      borderColor: lightPalette.selectionBorder,
      borderWidth: 1,
    });
    expect(
      StyleSheet.flatten(
        within(full).getByText(BATTERY_META.full.label).props.style
      )
    ).toMatchObject({
      color: lightPalette.selectionInk,
      fontFamily: fontFamilies.bold,
    });

    expect(getByText(BATTERY_META.full.detail)).toBeTruthy();

    // First-set card stays present alongside the battery selector.
    const defaultSquatKg = getDefaultWorkingWeightKg('squat', {
      programId: 'stronglifts-5x5',
      barWeightKg: 20,
    });
    expect(defaultSquatKg).toBe(20);
    expect(
      getByText(formatFirstSetCardTitle(LIFT_NAMES.squat, FIRST_SET_LABELS.emptyBar))
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, defaultSquatKg))).toBeTruthy();
    expect(getByText(ACTIVE_SET_COPY.firstSetContract)).toBeTruthy();
    const startButton = getByTestId('start-empty-bar-button');
    expect(within(startButton).getByText(ACTIVE_SET_COPY.startFirstSet)).toBeTruthy();
    expect(getByText(ACTIVE_SET_COPY.firstSetContract)).not.toHaveTextContent(
      /Warm up and hit/
    );
  });

  it('updates selected state and the battery helper line when choosing another battery level', async () => {
    const { getByTestId, getByText, queryByTestId, queryByText } =
      await renderScreen();

    await fireEvent.press(getByTestId('battery-option-low'));

    expect(
      getByTestId('battery-option-low').props.accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      getByTestId('battery-option-full').props.accessibilityState
    ).toMatchObject({ selected: false });
    expect(queryByTestId('battery-check-low')).toBeNull();
    expect(queryByTestId('battery-check-full')).toBeNull();
    expect(
      within(getByTestId('battery-option-low')).queryByText(CHECKMARK)
    ).toBeNull();
    expect(getByTestId('battery-detail-strip')).toHaveTextContent(
      BATTERY_META.low.detail
    );
    expect(getByTestId('battery-detail-strip')).not.toHaveTextContent(
      CHECKMARK
    );
    expect(queryByText(BATTERY_META.full.detail)).toBeNull();
    expect(getByText(BATTERY_META.low.detail)).toBeTruthy();
    expect(useSessionStore.getState().battery).toBe('low');

    await fireEvent.press(getByTestId('battery-option-half'));
    expect(getByTestId('battery-detail-strip')).toHaveTextContent(
      BATTERY_META.half.detail
    );
    expect(queryByText(BATTERY_META.low.detail)).toBeNull();
    expect(getByText(BATTERY_META.half.detail)).toBeTruthy();
    expect(queryByTestId('battery-check-half')).toBeNull();
    expect(
      within(getByTestId('battery-option-half')).queryByText(CHECKMARK)
    ).toBeNull();
    expect(useSessionStore.getState().battery).toBe('half');
  });

  it.each(['light', 'dark'] as const)(
    'renders the battery helper line directly on the %s canvas with muted 13px text and no box',
    async (theme) => {
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const { getByTestId } = await renderScreen(theme);

      for (const level of BATTERY_ORDER) {
        await fireEvent.press(getByTestId(`battery-option-${level}`));

        const detail = getByTestId('battery-detail-strip');
        expect(detail).toHaveTextContent(BATTERY_META[level].detail);
        expect(detail).not.toHaveTextContent(CHECKMARK);
        expect(detail.props.accessibilityRole).toBeUndefined();
        expect(detail.props.onPress).toBeUndefined();
        expectPlainHelperLine(detail, palette);
      }
    }
  );

  it('keeps battery detail copy compact, single-line, and parallel across all three levels', () => {
    const details = BATTERY_ORDER.map((level) => BATTERY_META[level].detail);

    for (const level of BATTERY_ORDER) {
      const meta = BATTERY_META[level];

      expect(meta.detail.startsWith(`${meta.label}: `)).toBe(true);
      expect(meta.detail).not.toMatch(/[\r\n]/);
      expect(meta.detail.length).toBeLessThanOrEqual(48);
      expect(meta.caption).not.toMatch(/[\r\n]/);
      expect(meta.caption.length).toBeLessThanOrEqual(16);
    }

    const lengths = details.map((detail) => detail.length);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(8);

    expect(BATTERY_META.low.detail).toMatch(/1 top work set.*guilt-free/i);
    expect(BATTERY_META.half.detail).toMatch(/reduced volume.*fatigue/i);
    expect(BATTERY_META.full.detail).toMatch(/full program/i);
  });

  it('uses the reviewed battery time estimates with matching captions', () => {
    expect(BATTERY_META.low.estimatedMinutes).toBe(10);
    expect(BATTERY_META.half.estimatedMinutes).toBe(30);
    expect(BATTERY_META.full.estimatedMinutes).toBe(55);
    for (const level of BATTERY_ORDER) {
      const meta = BATTERY_META[level];
      expect(meta.caption).toContain(`~${meta.estimatedMinutes}m`);
    }
  });

  it('keeps the battery helper line on consistent 13px/18px typography without a fixed-height box for every level', async () => {
    const { getByTestId, getByText } = await renderScreen();
    const styles: Record<string, unknown>[] = [];

    for (const level of BATTERY_ORDER) {
      await fireEvent.press(getByTestId(`battery-option-${level}`));

      expect(getByText(BATTERY_META[level].detail)).toBeTruthy();
      const detail = getByTestId('battery-detail-strip');
      expectPlainHelperLine(detail, lightPalette);
      styles.push(flattenedStyle(detail));
    }

    styles.forEach((style) => expect(style).toEqual(styles[0]));
  });

  it('flows directly from the greeting into Quick prep with no last-session carryover card on Launch', async () => {
    const priorSession = makeBankedSession();
    resetStore({
      lastSession: priorSession,
      sessionHistory: [priorSession],
    });
    const { getByTestId, queryByTestId, queryByText, toJSON } =
      await renderScreen();

    expect(getByTestId('launch-screen')).toBeTruthy();
    expect(queryByTestId('last-session-carryover')).toBeNull();
    expect(queryByText(removedHomepageCopyPattern)).toBeNull();
    expect(
      queryByText(formatCarryoverSummary('solid', 'Felt steady'))
    ).toBeNull();

    const renderedTexts = collectText(toJSON());
    const greetingIndex = renderedTexts.indexOf(ACTIVE_SET_COPY.launchSubtitle);
    const runwayIndex = renderedTexts.indexOf(
      formatRunwayPillLabel(0, runwaySteps.length)
    );
    expect(greetingIndex).toBeGreaterThanOrEqual(0);
    expect(runwayIndex).toBeGreaterThan(greetingIndex);
    expect(queryByTestId('reentry-card')).toBeNull();
    expect(queryByTestId('unfinished-workout-card')).toBeNull();

    // Seeded history and last-session metadata remain in state for Screen 5.
    expect(useSessionStore.getState().lastSession).toMatchObject({
      effort: 'solid',
      note: 'Felt steady',
      bankedAt: priorSession.bankedAt,
    });
    expect(useSessionStore.getState().sessionHistory).toHaveLength(1);
  });

  it('keeps the Active Set screen free of energy check-ins and ignores mid-session battery changes', async () => {
    // Explicit loaded working weight keeps the warm-up card flow (no rest
    // screen between warm-up sets) while exercising mid-session battery locks.
    resetStore({ battery: 'full', liftWeights: { squat: 70 } });
    const { getByTestId, getByText, queryByTestId, queryByText } =
      await renderScreen();

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(getByTestId('active-set-screen')).toBeTruthy();

    // No battery selector or energy prompt on Screen 2.
    expect(queryByTestId('battery-option-low')).toBeNull();
    expect(queryByTestId('battery-option-half')).toBeNull();
    expect(queryByTestId('battery-option-full')).toBeNull();
    expect(queryByTestId('battery-detail-strip')).toBeNull();
    expect(queryByText(/battery level/i)).toBeNull();

    await fireEvent.press(getByTestId('done-reps-button'));
    const expectedWarmupPill = formatActiveSetPill(LIFT_NAMES.squat, {
      role: 'warmup',
      ordinal: 2,
      totalInRole: 4,
    });
    expect(getByText(expectedWarmupPill)).toBeTruthy();

    // Even a programmatic battery change mid-session is ignored.
    act(() => {
      useSessionStore.getState().setBattery('low');
    });
    expect(useSessionStore.getState().battery).toBe('full');
    expect(useSessionStore.getState().completedSets).toHaveLength(1);
    expect(getByText(expectedWarmupPill)).toBeTruthy();

    // Stopping early uses the Screen 2 escape hatch and preserves progress.
    await fireEvent.press(getByTestId('bank-today-button'));
    expect(getByTestId('banked-screen')).toBeTruthy();
    expect(useSessionStore.getState().sessionsBanked).toBe(1);
    expect(useSessionStore.getState().completedSets).toHaveLength(1);
  });
});
