jest.mock('../widget/widgetNative', () => ({
  syncWidgetNextAction: jest.fn(() => Promise.resolve(true)),
}));

import { useSessionStore } from '../store/sessionStore';
import { syncWidgetNextAction } from '../widget/widgetNative';
import { subscribeWidgetSync } from '../widget/widgetSync';

const mockedSync = jest.mocked(syncWidgetNextAction);

describe('Widget sync bridge', () => {
  beforeEach(() => {
    useSessionStore.setState({
      phase: 'launch',
      programId: 'stronglifts-5x5',
      workoutId: 'A',
      battery: 'full',
      liftWeights: {},
      completedSets: [],
      restEndsAt: null,
      pendingStationShift: null,
      loadedPlatesPerSideKg: [],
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
        nextLabel: 'Next: Squat — Empty Bar (5 reps × 20 kg)',
        deepLink: 'tinylifts://session/start?source=widget',
      })
    );

    // Starting the same warm-up keeps the widget label unchanged.
    useSessionStore.getState().startEmptyBar();
    expect(mockedSync).toHaveBeenCalledTimes(1);

    // Completing the empty-bar set advances to the next ramp-up set.
    useSessionStore.getState().completeCurrentSet();
    expect(mockedSync).toHaveBeenCalledTimes(2);
    expect(mockedSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nextLabel: 'Next: Squat — 35 kg (5 reps)',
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
