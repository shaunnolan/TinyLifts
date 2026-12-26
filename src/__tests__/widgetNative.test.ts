jest.mock('../widget/widgetNative', () => ({
  syncWidgetNextAction: jest.fn(() => Promise.resolve(true)),
}));

import { useSessionStore } from '../store/sessionStore';
import { syncWidgetNextAction } from '../widget/widgetNative';
import {
  formatWidgetNextAction,
} from '../widget/widgetNextAction';
import { subscribeWidgetSync } from '../widget/widgetSync';
import { WIDGET_START_URL } from '../widget/widgetDeepLink';

const mockedSync = jest.mocked(syncWidgetNextAction);

describe('Widget sync bridge', () => {
  beforeEach(() => {
    useSessionStore.setState({
      phase: 'launch',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      liftWeights: { squat: 70 },
      completedSets: [],
      sessionExtended: false,
      stallCounts: {},
      restEndsAt: null,
      pendingStationShift: null,
      loadedPlatesPerSideKg: [],
      lastSetUndo: null,
      restCueScheduledFor: null,
      savedActiveSession: null,
      sessionEffort: null,
      sessionNote: '',
      safeBonusEnabled: false,
    });
    mockedSync.mockClear();
  });

  it('pushes the launch next action and updates when the next action changes', () => {
    const unsubscribe = subscribeWidgetSync();

    expect(mockedSync).toHaveBeenCalledTimes(1);
    expect(mockedSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nextLabel: formatWidgetNextAction('Squat', 5, 30, false),
        deepLink: WIDGET_START_URL,
      })
    );

    // Starting the session keeps the widget label on the same first warm-up.
    useSessionStore.getState().startEmptyBar();
    expect(mockedSync).toHaveBeenCalledTimes(1);

    // Completing the first warm-up advances to the next ramp-up set.
    useSessionStore.getState().completeCurrentSet();
    expect(mockedSync).toHaveBeenCalledTimes(2);
    expect(mockedSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nextLabel: formatWidgetNextAction('Squat', 5, 40, false),
      })
    );

    unsubscribe();
  });

  it('stops syncing after unsubscribe', () => {
    const unsubscribe = subscribeWidgetSync();
    unsubscribe();
    mockedSync.mockClear();

    useSessionStore.getState().startEmptyBar();
    useSessionStore.getState().completeCurrentSet();
    expect(mockedSync).not.toHaveBeenCalled();
  });
});
