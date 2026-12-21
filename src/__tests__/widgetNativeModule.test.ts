import {
  getTinyLiftsWidgetNativeModule,
  resetTinyLiftsWidgetNativeModuleCache,
  syncWidgetNextAction,
  TinyLiftsWidgetNativeModule,
} from '../widget/widgetNative';

describe('TinyLiftsWidget native module bridge', () => {
  beforeEach(() => {
    resetTinyLiftsWidgetNativeModuleCache();
  });

  afterEach(() => {
    resetTinyLiftsWidgetNativeModuleCache();
  });

  it('returns null gracefully outside Android / Expo Go', () => {
    expect(getTinyLiftsWidgetNativeModule('ios')).toBeNull();
    expect(getTinyLiftsWidgetNativeModule('web')).toBeNull();
  });

  it('pushes the next action to the native module when available', async () => {
    const nativeModule: TinyLiftsWidgetNativeModule = {
      setNextActionAsync: jest.fn(() => Promise.resolve()),
      refreshAsync: jest.fn(() => Promise.resolve()),
    };

    await expect(
      syncWidgetNextAction(
        {
          nextLabel: 'Next: Squat — Empty Bar (5 reps × 20 kg)',
          deepLink: 'tinylifts://session/start?source=widget',
        },
        nativeModule
      )
    ).resolves.toBe(true);
    expect(nativeModule.setNextActionAsync).toHaveBeenCalledWith(
      'Next: Squat — Empty Bar (5 reps × 20 kg)',
      'tinylifts://session/start?source=widget'
    );
  });

  it('returns false when the native module is absent or throws', async () => {
    const snapshot = {
      nextLabel: 'Next: Squat — Empty Bar (5 reps × 20 kg)',
      deepLink: 'tinylifts://session/start?source=widget',
    };
    await expect(syncWidgetNextAction(snapshot, null)).resolves.toBe(false);

    const throwingModule: TinyLiftsWidgetNativeModule = {
      setNextActionAsync: jest.fn(() => Promise.reject(new Error('gone'))),
      refreshAsync: jest.fn(() => Promise.resolve()),
    };
    await expect(
      syncWidgetNextAction(snapshot, throwingModule)
    ).resolves.toBe(false);
  });
});
