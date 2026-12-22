import {
  getTinyLiftsWidgetNativeModule,
  resetTinyLiftsWidgetNativeModuleCache,
  syncWidgetNextAction,
  TinyLiftsWidgetNativeModule,
} from '../widget/widgetNative';

const snapshot = {
  nextLabel: 'Widget next action fixture',
  deepLink: 'tinylifts://fixture',
};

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
      syncWidgetNextAction(snapshot, nativeModule)
    ).resolves.toBe(true);
    expect(nativeModule.setNextActionAsync).toHaveBeenCalledWith(
      snapshot.nextLabel,
      snapshot.deepLink
    );
  });

  it('returns false when the native module is absent or throws', async () => {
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
