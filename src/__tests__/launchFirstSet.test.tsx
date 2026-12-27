import React from 'react';
import { processColor } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import { ACTIVE_SET_COPY, FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  formatActiveSetPill,
  formatFirstSetCardTitle,
  formatOptionalEmptyBarPrimerCue,
  formatRepsWeight,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
import {
  GENTLE_REMINDERS_HEADING,
  GENTLE_REMINDERS_SUBTITLE,
} from '../copy/notificationsCopy';
import { GENTLE_REMINDER_ROWS } from '../notifications/notificationCopy';
import { LIFT_NAMES } from '../program/programEngine';
import {
  DEFAULT_APP_SETTINGS,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import { useSessionStore } from '../store/sessionStore';
import { useSettingsStore } from '../store/settingsStore';
import { ThemeProvider } from '../theme/ThemeProvider';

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

function resolvedColor(value: unknown): unknown {
  if (typeof value === 'object' && value !== null && 'payload' in value) {
    return (value as { payload: unknown }).payload;
  }
  return value;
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
    children?: unknown[];
  };
  if (element.props?.testID) {
    ids.push(String(element.props.testID));
  }
  if (Array.isArray(element.children)) {
    element.children.forEach((child) => collectTestIds(child, ids));
  }
  return ids;
}

async function renderLaunch(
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

function setEquipment(equipment: EquipmentSettings) {
  useSettingsStore.setState({
    theme: DEFAULT_APP_SETTINGS.theme,
    feedback: DEFAULT_APP_SETTINGS.feedback,
    equipment,
    hydrated: true,
  });
  useSessionStore.setState({
    equipmentConfig: deriveEquipmentConfig(equipment),
  });
}

function resetLaunch(overrides: Record<string, unknown> = {}) {
  const defaults = cloneDefaultSettings();
  setEquipment(defaults.equipment);
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'low',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 0,
    completedSets: [],
    restEndsAt: null,
    restCuePlayed: false,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
    equipmentConfig: deriveEquipmentConfig(defaults.equipment),
    ...overrides,
  });
}

describe('Launch first-set card', () => {
  beforeEach(() => {
    resetLaunch();
    jest.clearAllMocks();
  });

  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'shows the loaded first warm-up for 70 kg Squat on a 7 kg bar in %s at %spx',
    async (theme, width) => {
      const defaults = cloneDefaultSettings();
      setEquipment({
        ...defaults.equipment,
        barWeightKg: 7,
        barWeightPreset: 'custom',
        customBarWeightKg: 7,
      });
      // Explicit 70 kg Squat override (StrongLifts defaults are bar-relative).
      useSessionStore.setState({ liftWeights: { squat: 70 } });
      const screen = await renderLaunch(theme, width);
      const { getByTestId, getByText, queryByTestId, queryByText } = screen;

      expect(
        getByText(
          formatFirstSetCardTitle(
            LIFT_NAMES.squat,
            FIRST_SET_LABELS.firstWarmup
          )
        )
      ).toBeTruthy();
      expect(getByText(formatRepsWeight(5, 27))).toBeTruthy();
      expect(ACTIVE_SET_COPY.startFirstSet).toBe('Start first set');
      const startButton = getByTestId('start-empty-bar-button');
      expect(
        within(startButton).getByText(ACTIVE_SET_COPY.startFirstSet)
      ).toBeTruthy();
      expect(queryByTestId('empty-bar-primer-cue')).toBeNull();
      expect(queryByText(/Optional: 5–10 reps/)).toBeNull();
      expect(queryByTestId('delta-badges')).toBeNull();
      expect(queryByTestId('delta-add-arrow')).toBeNull();

      const sleeve = within(getByTestId('launch-barbell-sleeve'));
      expect(
        textContent(sleeve.getByTestId('plate-label-keep-0'))
      ).toBe(formatWeightKg(10));
      expect(resolvedColor(sleeve.getByTestId('plate-rect-keep-0').props.fill)).toBe(
        processColor('#2E7D5A')
      );

      await fireEvent.press(startButton);
      expect(getByTestId('active-set-screen')).toBeTruthy();
      expect(getByTestId('empty-bar-primer-cue')).toHaveTextContent(
        formatOptionalEmptyBarPrimerCue(7)
      );
      expect(
        textContent(
          within(getByTestId('active-barbell-sleeve')).getByTestId(
            'plate-label-add-0'
          )
        )
      ).toBe(formatWeightKg(10));
      await screen.unmount();
    }
  );

  it('shows an empty bar first set with a bare sleeve and no primer cue', async () => {
    resetLaunch({ liftWeights: { squat: 20 } });
    const screen = await renderLaunch();
    const { getByTestId, getByText, queryByTestId } = screen;

    expect(
      getByText(
        formatFirstSetCardTitle(LIFT_NAMES.squat, FIRST_SET_LABELS.emptyBar)
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 20))).toBeTruthy();
    expect(getByTestId('barbell-svg')).toBeTruthy();
    expect(queryByTestId('launch-barbell-sleeve')).toBeNull();
    const startButton = getByTestId('start-empty-bar-button');
    expect(
      within(startButton).getByText(ACTIVE_SET_COPY.startFirstSet)
    ).toBeTruthy();

    await fireEvent.press(startButton);

    expect(
      getByText(
        formatActiveSetPill(LIFT_NAMES.squat, {
          role: 'work',
          ordinal: 1,
          totalInRole: 1,
        })
      )
    ).toBeTruthy();
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();
  });

  it('shows the first work set when no warm-up can load below the work weight', async () => {
    resetLaunch({ liftWeights: { squat: 22.5 } });
    const screen = await renderLaunch();
    const { getByTestId, getByText, queryByTestId } = screen;

    expect(
      getByText(
        formatFirstSetCardTitle(
          LIFT_NAMES.squat,
          FIRST_SET_LABELS.firstWorkSet
        )
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 22.5))).toBeTruthy();
    const sleeve = within(getByTestId('launch-barbell-sleeve'));
    expect(
      textContent(sleeve.getByTestId('plate-label-keep-0'))
    ).toBe(formatWeightKg(1.25));

    await fireEvent.press(getByTestId('start-empty-bar-button'));
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();
    expect(getByTestId('active-barbell-sleeve')).toBeTruthy();
    expect(
      textContent(
        within(getByTestId('active-barbell-sleeve')).getByTestId(
          'plate-label-add-0'
        )
      )
    ).toBe(formatWeightKg(1.25));
  });

  it('updates the homepage card immediately when Settings changes bar weight or plates', async () => {
    resetLaunch({ liftWeights: { squat: 70 } });
    const screen = await renderLaunch();
    const { getByTestId, getByText, queryByTestId } = screen;

    expect(
      getByText(
        formatFirstSetCardTitle(
          LIFT_NAMES.squat,
          FIRST_SET_LABELS.firstWarmup
        )
      )
    ).toBeTruthy();
    expect(getByText(formatRepsWeight(5, 30))).toBeTruthy();
    expect(
      textContent(
        within(getByTestId('launch-barbell-sleeve')).getByTestId(
          'plate-label-keep-0'
        )
      )
    ).toBe(formatWeightKg(5));

    const defaults = cloneDefaultSettings();
    await act(async () => {
      useSettingsStore.setState({
        equipment: {
          ...defaults.equipment,
          barWeightKg: 7,
          barWeightPreset: 'custom',
          customBarWeightKg: 7,
        },
      });
    });

    expect(getByText(formatRepsWeight(5, 27))).toBeTruthy();
    expect(
      textContent(
        within(getByTestId('launch-barbell-sleeve')).getByTestId(
          'plate-label-keep-0'
        )
      )
    ).toBe(formatWeightKg(10));
    expect(queryByTestId('empty-bar-primer-cue')).toBeNull();
  });

  it("pins the today's-workout link above Start first set in the Launch footer with no gentle reminder controls", async () => {
    const screen = await renderLaunch();

    expect(screen.getByTestId('start-empty-bar-button')).toBeTruthy();
    expect(screen.queryByTestId('settings-gentle-reminders-section')).toBeNull();
    expect(screen.queryByTestId('settings-gentle-reminders-card')).toBeNull();
    expect(screen.queryByTestId('notification-preferences-card')).toBeNull();
    expect(screen.queryByTestId('notification-preferences-toggle')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText(GENTLE_REMINDERS_HEADING)).toBeNull();
    expect(screen.queryByText(GENTLE_REMINDERS_SUBTITLE)).toBeNull();
    for (const row of GENTLE_REMINDER_ROWS) {
      expect(screen.queryByTestId(row.testID)).toBeNull();
      expect(screen.queryByText(row.label)).toBeNull();
      expect(screen.queryByText(row.description)).toBeNull();
    }

    const ids = collectTestIds(screen.toJSON());
    const overviewLinkIndex = ids.indexOf('launch-today-overview-link');
    const startButtonIndex = ids.indexOf('start-empty-bar-button');
    expect(overviewLinkIndex).toBeGreaterThanOrEqual(0);
    expect(startButtonIndex).toBeGreaterThan(overviewLinkIndex);
    expect(ids[ids.length - 1]).toBe('start-empty-bar-button');
    const scroll = screen.getByTestId('launch-screen-scroll');
    expect(
      within(scroll).queryByTestId('launch-today-overview-link')
    ).toBeNull();
    expect(within(scroll).queryByTestId('start-empty-bar-button')).toBeNull();
    await screen.unmount();
  });
});
