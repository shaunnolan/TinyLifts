import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

export const TINY_LIFTS_COUNTDOWN_NATIVE_MODULE = 'TinyLiftsCountdown';
export const ACTIVE_REST_TIMER_CHANNEL_ID = 'tiny-lifts-active-rest-timer';
export const ACTIVE_REST_NOTIFICATION_ID = 'tinylifts-active-rest-countdown';
/** Fixed native notification id reused for every timer update. */
export const ACTIVE_REST_NOTIFICATION_NATIVE_ID = 1701;

export interface TinyLiftsCountdownNativeModule {
  showCountdownAsync(
    title: string,
    body: string,
    endsAt: number
  ): Promise<boolean>;
  hideCountdownAsync(): Promise<void>;
}

let cachedModule: TinyLiftsCountdownNativeModule | null = null;

/**
 * Returns the local TinyLiftsCountdown native module on Android dev/release
 * builds, or null on web/iOS/Expo Go/Jest where it is not linked.
 */
export function getTinyLiftsCountdownNativeModule(
  platformOs: string = Platform.OS
): TinyLiftsCountdownNativeModule | null {
  if (platformOs !== 'android') {
    return null;
  }
  if (cachedModule) {
    return cachedModule;
  }
  try {
    const nativeModule =
      requireOptionalNativeModule<TinyLiftsCountdownNativeModule>(
        TINY_LIFTS_COUNTDOWN_NATIVE_MODULE
      );
    if (nativeModule) {
      cachedModule = nativeModule;
      return nativeModule;
    }
  } catch {
    // Missing native module is expected in Expo Go/web/test environments.
  }
  return null;
}

export function resetTinyLiftsCountdownNativeModuleCache(): void {
  cachedModule = null;
}

export async function showActiveRestCountdownNative(
  title: string,
  body: string,
  endsAt: number,
  nativeModule: TinyLiftsCountdownNativeModule | null = getTinyLiftsCountdownNativeModule()
): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  try {
    return Boolean(
      await nativeModule.showCountdownAsync(title, body, endsAt)
    );
  } catch {
    return false;
  }
}

export async function hideActiveRestCountdownNative(
  nativeModule: TinyLiftsCountdownNativeModule | null = getTinyLiftsCountdownNativeModule()
): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  try {
    await nativeModule.hideCountdownAsync();
    return true;
  } catch {
    return false;
  }
}
