const {
  createRunOncePlugin,
  withGradleProperties,
} = require('@expo/config-plugins');

const CMAKE_OBJECT_PATH_MAX_PROPERTY = 'expo.android.cmakeObjectPathMax';
// Keep CMake's object-path hashing active just below Windows' 260-char limit.
// The platform default (250) is too tight for longer worktree paths because
// CMake rejects hashing when the shortened path itself exceeds the limit.
const CMAKE_OBJECT_PATH_MAX = 255;

/**
 * Expo's Android autolinking plugin raises CMAKE_OBJECT_PATH_MAX to 1024 so
 * deeply nested projects don't trip CMake's own path check. On Windows that
 * disables CMake's automatic hashing of long object paths, and the default
 * Android SDK Ninja still rejects paths over 260 characters.
 *
 * Setting the property to 255 keeps CMake hashing long native build paths
 * (including those inside node_modules) while leaving enough headroom under
 * the Windows path limit for longer worktree checkouts.
 */
function withAndroidCmakeObjectPath(config) {
  return withGradleProperties(config, (modConfig) => {
    const properties = modConfig.modResults.filter(
      (item) =>
        !(
          item.type === 'property' &&
          item.key === CMAKE_OBJECT_PATH_MAX_PROPERTY
        )
    );
    modConfig.modResults = [
      ...properties,
      {
        type: 'property',
        key: CMAKE_OBJECT_PATH_MAX_PROPERTY,
        value: String(CMAKE_OBJECT_PATH_MAX),
      },
    ];
    return modConfig;
  });
}

module.exports = createRunOncePlugin(
  withAndroidCmakeObjectPath,
  'with-android-cmake-object-path',
  '1.0.0'
);
module.exports.withAndroidCmakeObjectPath = withAndroidCmakeObjectPath;
module.exports.CMAKE_OBJECT_PATH_MAX_PROPERTY = CMAKE_OBJECT_PATH_MAX_PROPERTY;
module.exports.CMAKE_OBJECT_PATH_MAX = CMAKE_OBJECT_PATH_MAX;
