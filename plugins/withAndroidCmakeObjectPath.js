const {
  createRunOncePlugin,
  withAppBuildGradle,
  withGradleProperties,
} = require('@expo/config-plugins');

const CMAKE_OBJECT_PATH_MAX_PROPERTY = 'expo.android.cmakeObjectPathMax';
// Keep CMake's object-path hashing active just below Windows' 260-char limit.
// The platform default (250) is too tight for longer worktree paths because
// CMake rejects hashing when the shortened path itself exceeds the limit.
const CMAKE_OBJECT_PATH_MAX = 255;
// Resolved relative to android/app. AGP defaults to android/app/.cxx; moving
// staging to the repo root removes enough prefix for CMake 3.22 to hash long
// codegen object names (for example RNGestureHandlerDetectorShadowNode.cpp.o)
// below the Windows path limit even in long worktree directories.
const CMAKE_BUILD_STAGING_DIRECTORY = '../../.cxx';
const CMAKE_BUILD_STAGING_MARKER =
  '// Tiny Lifts CMake staging directory (withAndroidCmakeObjectPath)';
const CMAKE_BUILD_STAGING_BLOCK = `
${CMAKE_BUILD_STAGING_MARKER}
android {
    externalNativeBuild {
        cmake {
            buildStagingDirectory '${CMAKE_BUILD_STAGING_DIRECTORY}'
        }
    }
}
`;

/**
 * Expo's Android autolinking plugin raises CMAKE_OBJECT_PATH_MAX to 1024 so
 * deeply nested projects don't trip CMake's own path check. On Windows that
 * disables CMake's automatic hashing of long object paths, and the default
 * Android SDK Ninja still rejects paths over 260 characters.
 *
 * Setting the property to 255 keeps CMake hashing long native build paths
 * (including those inside node_modules). CMake 3.22 can only shorten an object
 * name if a slash exists within the remaining budget, so moving the staging
 * directory from android/app/.cxx to the repo-root .cxx gives the hashing
 * fallback enough room for the longest codegen file names in long worktrees.
 */
function applyCmakeBuildStagingDirectory(contents, language = 'groovy') {
  if (contents.includes(CMAKE_BUILD_STAGING_MARKER)) {
    return contents;
  }
  if (language !== 'groovy') {
    throw new Error(
      `withAndroidCmakeObjectPath: Expected a Groovy android/app/build.gradle, got "${language}".`
    );
  }
  return `${contents.trimEnd()}\n${CMAKE_BUILD_STAGING_BLOCK}`;
}

function withAndroidCmakeObjectPath(config) {
  config = withGradleProperties(config, (modConfig) => {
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
  return withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = applyCmakeBuildStagingDirectory(
      modConfig.modResults.contents,
      modConfig.modResults.language
    );
    return modConfig;
  });
}

module.exports = createRunOncePlugin(
  withAndroidCmakeObjectPath,
  'with-android-cmake-object-path',
  '1.0.0'
);
module.exports.withAndroidCmakeObjectPath = withAndroidCmakeObjectPath;
module.exports.applyCmakeBuildStagingDirectory =
  applyCmakeBuildStagingDirectory;
module.exports.CMAKE_OBJECT_PATH_MAX_PROPERTY = CMAKE_OBJECT_PATH_MAX_PROPERTY;
module.exports.CMAKE_OBJECT_PATH_MAX = CMAKE_OBJECT_PATH_MAX;
module.exports.CMAKE_BUILD_STAGING_DIRECTORY = CMAKE_BUILD_STAGING_DIRECTORY;
module.exports.CMAKE_BUILD_STAGING_MARKER = CMAKE_BUILD_STAGING_MARKER;
