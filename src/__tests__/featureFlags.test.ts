import {
  RESET_LOCAL_DATA_DEFAULT_ENABLED,
  RESET_LOCAL_DATA_FEATURE_FLAG_ENV,
  isResetLocalDataEnabled,
  parseBooleanFeatureFlag,
} from '../config/featureFlags';

const ENV_KEY = RESET_LOCAL_DATA_FEATURE_FLAG_ENV;
const originalEnvValue = process.env[ENV_KEY];

function setFlagEnv(value: string | undefined): void {
  if (value === undefined) {
    delete process.env[ENV_KEY];
  } else {
    process.env[ENV_KEY] = value;
  }
}

describe('Feature flags', () => {
  afterEach(() => {
    setFlagEnv(originalEnvValue);
  });

  it('parses explicit true/false values and falls back for empty or invalid values', () => {
    expect(parseBooleanFeatureFlag('true', true)).toBe(true);
    expect(parseBooleanFeatureFlag('1', true)).toBe(true);
    expect(parseBooleanFeatureFlag('false', true)).toBe(false);
    expect(parseBooleanFeatureFlag('0', true)).toBe(false);
    expect(parseBooleanFeatureFlag('  FALSE  ', true)).toBe(false);
    expect(parseBooleanFeatureFlag(undefined, true)).toBe(true);
    expect(parseBooleanFeatureFlag('', true)).toBe(true);
    expect(parseBooleanFeatureFlag('not-a-flag', true)).toBe(true);
    expect(parseBooleanFeatureFlag(undefined, false)).toBe(false);
  });

  it('defaults Reset local data to enabled for the testing phase', () => {
    expect(RESET_LOCAL_DATA_DEFAULT_ENABLED).toBe(true);
    setFlagEnv(undefined);
    expect(isResetLocalDataEnabled()).toBe(true);
    setFlagEnv('');
    expect(isResetLocalDataEnabled()).toBe(true);
    setFlagEnv('unexpected');
    expect(isResetLocalDataEnabled()).toBe(true);
  });

  it('disables Reset local data when the env flag is false or 0', () => {
    setFlagEnv('false');
    expect(isResetLocalDataEnabled()).toBe(false);
    setFlagEnv('0');
    expect(isResetLocalDataEnabled()).toBe(false);
    setFlagEnv('true');
    expect(isResetLocalDataEnabled()).toBe(true);
    setFlagEnv('1');
    expect(isResetLocalDataEnabled()).toBe(true);
  });

  it('reads process.env live on every call without stale module caching', () => {
    setFlagEnv('false');
    expect(isResetLocalDataEnabled()).toBe(false);
    setFlagEnv('true');
    expect(isResetLocalDataEnabled()).toBe(true);
    setFlagEnv('0');
    expect(isResetLocalDataEnabled()).toBe(false);
  });
});
