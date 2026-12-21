const {
  createRunOncePlugin,
  withGradleProperties,
} = require('@expo/config-plugins');

const CMAKE_OBJECT_PATH_MAX_PROPERTY = 'expo.android.cmakeObjectPathMax';

/**
 * Expo's Android autolinking plugin raises CMAKE_OBJECT_PATH_MAX to 1024 so
 * deeply nested projects don't trip CMake's own path check. On Windows that
 * disables CMake's automatic hashing of long object paths, and the default
 * Android SDK Ninja still rejects paths over 260 characters.
 *
 * Setting the property to 0 opts out of Expo's override and keeps CMake's
 * platform default (250 on Windows), so long object paths are hashed safely.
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
        value: '0',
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
