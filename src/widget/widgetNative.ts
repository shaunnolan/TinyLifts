import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

export const TINY_LIFTS_WIDGET_NATIVE_MODULE = 'TinyLiftsWidget';

export interface TinyLiftsWidgetNativeModule {
  setNextActionAsync(nextLabel: string, deepLink: string): Promise<void>;
  refreshAsync(): Promise<void>;
}

let cachedModule: TinyLiftsWidgetNativeModule | null | undefined;

/**
 * Returns the local TinyLiftsWidget native module on Android dev/production
 * builds, or null in Expo Go / Jest / web where the widget isn't linked.
 */
export function getTinyLiftsWidgetNativeModule(
  platformOs: string = Platform.OS
): TinyLiftsWidgetNativeModule | null {
  if (platformOs !== 'android') {
    return null;
  }
  if (cachedModule !== undefined) {
    return cachedModule;
  }
  try {
    cachedModule =
      requireOptionalNativeModule<TinyLiftsWidgetNativeModule>(
        TINY_LIFTS_WIDGET_NATIVE_MODULE
      );
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

export function resetTinyLiftsWidgetNativeModuleCache(): void {
  cachedModule = undefined;
}

/**
 * Pushes the latest next-action label to the Android widget's shared prefs.
 * Failures are swallowed so the app keeps working if the native side is absent.
 */
export async function syncWidgetNextAction(
  snapshot: { nextLabel: string; deepLink: string },
  nativeModule: TinyLiftsWidgetNativeModule | null = getTinyLiftsWidgetNativeModule()
): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  try {
    await nativeModule.setNextActionAsync(snapshot.nextLabel, snapshot.deepLink);
    return true;
  } catch {
    return false;
  }
}
