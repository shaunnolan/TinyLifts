import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import WidgetStartRoute from '../../app/session/start';
import { formatActiveSetPill } from '../copy/format';
import { applyWidgetDeepLink } from '../hooks/useWidgetIntegration';
import {
  expandPlanSets,
  LIFT_NAMES,
} from '../program/programEngine';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import {
  selectSessionPlan,
  useSessionStore,
} from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  parseWidgetDeepLink,
  WIDGET_START_URL,
} from '../widget/widgetDeepLink';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function resetStores() {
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
    restDurationMs: 0,
    restCuePlayed: false,
    lastSetUndo: null,
    restCueScheduledFor: null,
    savedActiveSession: null,
  });
  useNotificationPreferencesStore.setState({
    anchors: { 'heading-home': false, 'sneakers-on': false },
    reengagement: false,
  });
}

describe('Widget deep links', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetStores();
    jest.clearAllMocks();
    jest.mocked(Linking.getInitialURL).mockResolvedValue(null);
    jest.mocked(Linking.addEventListener).mockReturnValue({
      remove: jest.fn(),
    } as never);
  });

  it('exposes the widget deep-link target route as the shared app screen', () => {
    expect(WidgetStartRoute).toBe(EmptyBarSmokeScreen);
  });

  it('parses the widget Start URL and short/empty-host variants', () => {
    expect(parseWidgetDeepLink(WIDGET_START_URL)).toEqual({
      type: 'start-session',
      source: 'widget',
      workoutId: null,
    });
    expect(parseWidgetDeepLink('tinylifts://start?source=widget')).toEqual({
      type: 'start-session',
      source: 'widget',
      workoutId: null,
    });
    expect(
      parseWidgetDeepLink('tinylifts:///session/start?workout=B&source=widget')
    ).toEqual({
      type: 'start-session',
      source: 'widget',
      workoutId: 'B',
    });
    expect(parseWidgetDeepLink('tinylifts://other/path')).toBeNull();
    expect(parseWidgetDeepLink('https://example.com/session/start')).toBeNull();
    expect(parseWidgetDeepLink(null)).toBeNull();
  });

  it('enters Active Set at Set 1 from launch without breaking normal launch flow', () => {
    expect(useSessionStore.getState().phase).toBe('launch');
    expect(applyWidgetDeepLink(parseWidgetDeepLink(WIDGET_START_URL))).toBe(
      true
    );
    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toEqual([]);
    expect(useSessionStore.getState().workoutId).toBe('A');
  });

  it('preserves in-progress session state when already active', () => {
    useSessionStore.setState({ liftWeights: { squat: 70 } });
    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    const before = useSessionStore.getState();
    const completedBefore = before.completedSets.length;
    expect(before.phase).toBe('active');

    applyWidgetDeepLink(parseWidgetDeepLink(WIDGET_START_URL));

    expect(useSessionStore.getState().phase).toBe('active');
    expect(useSessionStore.getState().completedSets).toHaveLength(
      completedBefore
    );
  });

  it('preserves in-progress session state while on a breather or transition rest', () => {
    useSessionStore.setState({
      phase: 'breather',
      completedSets: [
        { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      ],
      breatherEndsAt: Date.now() + 180_000,
    });
    const before = useSessionStore.getState();

    applyWidgetDeepLink(parseWidgetDeepLink(WIDGET_START_URL));

    const after = useSessionStore.getState();
    expect(after.phase).toBe('breather');
    expect(after.completedSets).toEqual(before.completedSets);
    expect(after.breatherEndsAt).toBe(before.breatherEndsAt);
  });

  it('preserves the reduced-session batteryChoice phase and extension state', () => {
    useSessionStore.setState({
      phase: 'batteryChoice',
      battery: 'half',
      liftWeights: { squat: 70 },
      completedSets: [
        { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
      ],
    });
    const before = useSessionStore.getState();

    applyWidgetDeepLink(parseWidgetDeepLink(WIDGET_START_URL));

    const after = useSessionStore.getState();
    expect(after.phase).toBe('batteryChoice');
    expect(after.battery).toBe('half');
    expect(after.sessionExtended).toBe(false);
    expect(after.completedSets).toEqual(before.completedSets);
  });

  it('routes a cold-start widget URL straight into the active set screen', async () => {
    jest.mocked(Linking.getInitialURL).mockResolvedValueOnce(WIDGET_START_URL);

    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider initialPreference="light">
          <EmptyBarSmokeScreen />
        </ThemeProvider>
      </SafeAreaProvider>
    );

    await waitFor(() => {
      expect(getByTestId('active-set-screen')).toBeTruthy();
    });
    const state = useSessionStore.getState();
    const firstSet = expandPlanSets(
      selectSessionPlan(state),
      state.liftWeights
    )[0];
    expect(
      getByText(formatActiveSetPill(LIFT_NAMES.squat, firstSet))
    ).toBeTruthy();
    expect(firstSet.role).toBe('work');
    expect(firstSet.weightKg).toBe(20);
  });

  it('routes a warm widget URL event into Set 1', async () => {
    let urlListener: ((event: { url: string }) => void) | null = null;
    jest.mocked(Linking.addEventListener).mockImplementation(((
      event: string,
      listener: (event: { url: string }) => void
    ) => {
      if (event === 'url') {
        urlListener = listener;
      }
      return { remove: jest.fn() };
    }) as never);

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider initialPreference="dark">
          <EmptyBarSmokeScreen />
        </ThemeProvider>
      </SafeAreaProvider>
    );
    expect(getByTestId('launch-screen')).toBeTruthy();

    await act(async () => {
      urlListener?.({ url: WIDGET_START_URL });
    });

    expect(getByTestId('active-set-screen')).toBeTruthy();
    expect(useSessionStore.getState().phase).toBe('active');
  });
});
