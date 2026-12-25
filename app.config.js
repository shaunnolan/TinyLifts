module.exports = ({ config }) => {
  const existingPlugins = Array.isArray(config.plugins) ? config.plugins : [];
  const hasSigningPlugin = existingPlugins.some((entry) =>
    Array.isArray(entry)
      ? entry[0] === './plugins/withReleaseSigning' ||
        entry[0] === './plugins/withReleaseSigning.js'
      : entry === './plugins/withReleaseSigning' ||
        entry === './plugins/withReleaseSigning.js'
  );

  const envVersion = process.env.EXPO_APP_VERSION?.trim();
  const envVersionCodeRaw = process.env.EXPO_ANDROID_VERSION_CODE?.trim();
  let versionCode = config.android?.versionCode;

  if (envVersionCodeRaw) {
    const parsed = Number.parseInt(envVersionCodeRaw, 10);
    if (
      !/^[0-9]+$/.test(envVersionCodeRaw) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > 2147483647
    ) {
      throw new Error(
        `EXPO_ANDROID_VERSION_CODE must be an integer between 1 and 2147483647 (got "${envVersionCodeRaw}")`
      );
    }
    versionCode = parsed;
  }

  return {
    ...config,
    version: envVersion || config.version,
    android: {
      ...config.android,
      ...(versionCode !== undefined ? { versionCode } : {}),
    },
    plugins: hasSigningPlugin
      ? existingPlugins
      : [...existingPlugins, './plugins/withReleaseSigning.js'],
  };
};
