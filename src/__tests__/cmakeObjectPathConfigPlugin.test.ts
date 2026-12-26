import appJson from '../../app.json';

declare const require: (moduleName: string) => any;

const cmakePathPlugin = require('../../plugins/withAndroidCmakeObjectPath');

const BUILD_GRADLE_FIXTURE = `apply plugin: "com.android.application"

android {
    namespace 'com.anonymous.tinylifts'
}

dependencies {
    implementation("com.facebook.react:react-android")
}
`;

describe('withAndroidCmakeObjectPath config plugin', () => {
  it('is registered in app.json', () => {
    expect(appJson.expo.plugins).toContain(
      './plugins/withAndroidCmakeObjectPath'
    );
  });

  it('keeps CMake object path hashing enabled below the Windows limit', () => {
    expect(cmakePathPlugin.CMAKE_OBJECT_PATH_MAX_PROPERTY).toBe(
      'expo.android.cmakeObjectPathMax'
    );
    expect(cmakePathPlugin.CMAKE_OBJECT_PATH_MAX).toBe(255);
  });

  it('relocates the AGP CMake staging directory to the repo root', () => {
    expect(cmakePathPlugin.CMAKE_BUILD_STAGING_DIRECTORY).toBe('../../.cxx');
    const result =
      cmakePathPlugin.applyCmakeBuildStagingDirectory(BUILD_GRADLE_FIXTURE);

    expect(result).toContain(cmakePathPlugin.CMAKE_BUILD_STAGING_MARKER);
    expect(result).toContain(
      `buildStagingDirectory '${cmakePathPlugin.CMAKE_BUILD_STAGING_DIRECTORY}'`
    );
    expect(result).toContain('externalNativeBuild {');
    expect(result).toContain('cmake {');
    expect(result).toContain('implementation("com.facebook.react:react-android")');

    const markerOccurrences = result.split(
      cmakePathPlugin.CMAKE_BUILD_STAGING_MARKER
    ).length;
    expect(markerOccurrences).toBe(2);
  });

  it('is idempotent when applied more than once', () => {
    const once = cmakePathPlugin.applyCmakeBuildStagingDirectory(
      BUILD_GRADLE_FIXTURE
    );
    const twice = cmakePathPlugin.applyCmakeBuildStagingDirectory(once);
    expect(twice).toBe(once);
  });

  it('fails loudly for a Kotlin DSL app build file', () => {
    expect(() =>
      cmakePathPlugin.applyCmakeBuildStagingDirectory(
        BUILD_GRADLE_FIXTURE,
        'kt'
      )
    ).toThrow(/Groovy/);
  });

  it('attaches gradle properties and app build gradle mods', () => {
    const result = cmakePathPlugin.withAndroidCmakeObjectPath(
      { android: { package: 'com.anonymous.tinylifts' } },
      {}
    );

    expect(result.mods.android.gradleProperties).toBeDefined();
    expect(result.mods.android.appBuildGradle).toBeDefined();
  });
});
