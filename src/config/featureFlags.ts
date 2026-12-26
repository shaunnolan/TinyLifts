/**
 * Build-time/runtime feature flags.
 *
 * `EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA` is inlined by Expo at bundle time in
 * production and read live from `process.env` in development/tests, so the
 * getter below stays testable by setting `process.env` explicitly.
 */
export const RESET_LOCAL_DATA_FEATURE_FLAG_ENV =
  'EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA';

/**
 * Testing-phase default. Flip this to `false` for production releases (or
 * build with `EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA=false`) to hide the
 * Settings entry everywhere without touching any Settings UI code.
 */
export const RESET_LOCAL_DATA_DEFAULT_ENABLED = true;

export function parseBooleanFeatureFlag(
  rawValue: string | undefined,
  defaultValue: boolean
): boolean {
  if (rawValue === undefined) {
    return defaultValue;
  }
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === '') {
    return defaultValue;
  }
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }
  return defaultValue;
}

/**
 * S4B testing-phase flag for the Root Settings "Reset local data" control.
 *
 * Dynamic/runtime override seam: a future remote flag or in-app developer
 * toggle can return its resolved boolean here (before the env fallback) without
 * touching Settings UI code. Do not rely on `__DEV__`; signed release APKs run
 * with `__DEV__ === false` during the current testing phase.
 */
export function isResetLocalDataEnabled(): boolean {
  return parseBooleanFeatureFlag(
    process.env.EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA,
    RESET_LOCAL_DATA_DEFAULT_ENABLED
  );
}
