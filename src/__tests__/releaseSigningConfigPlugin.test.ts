import appJson from '../../app.json';

declare const require: (moduleName: string) => any;
declare const process: {
  env: Record<string, string | undefined>;
};

const releaseSigningPlugin = require('../../plugins/withReleaseSigning');
const appConfig = require('../../app.config.js');

const BUILD_GRADLE_FIXTURE = `android {
    namespace 'com.anonymous.tinylifts'
    defaultConfig {
        applicationId 'com.anonymous.tinylifts'
        versionCode 1
        versionName "1.0.0"
    }
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
            proguardFiles getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro"
        }
    }
}
`;

const APP_ENV_KEYS = ['EXPO_APP_VERSION', 'EXPO_ANDROID_VERSION_CODE'];

describe('withReleaseSigning config plugin', () => {
  it('is registered in app.json', () => {
    expect(appJson.expo.plugins).toContain(
      './plugins/withReleaseSigning.js'
    );
  });

  it('injects env-driven release signing into signingConfigs and buildTypes.release', () => {
    const result = releaseSigningPlugin.applyReleaseSigning(
      BUILD_GRADLE_FIXTURE
    );

    expect(result).toContain(releaseSigningPlugin.RELEASE_SIGNING_MARKER);
    for (const envVar of releaseSigningPlugin.RELEASE_SIGNING_ENV_VARS) {
      expect(result).toContain(`System.getenv('${envVar}')`);
    }
    expect(result).toContain("System.getenv('REQUIRE_RELEASE_SIGNING') == 'true'");
    expect(result).toContain("System.getenv('CI')");
    expect(result).toContain('storeFile file(tlKeystorePath)');
    expect(result).toContain('storePassword tlKeystorePassword');
    expect(result).toContain('keyAlias tlKeyAlias');
    expect(result).toContain('keyPassword tlKeyPassword');
    expect(result).toContain('signingConfig signingConfigs.release');

    const buildTypes = result.slice(result.indexOf('buildTypes {'));
    const releaseSigningIndex = buildTypes.indexOf(
      'signingConfig signingConfigs.release'
    );
    const debugSigningIndex = buildTypes.lastIndexOf(
      'signingConfig signingConfigs.debug'
    );
    expect(releaseSigningIndex).toBeGreaterThan(-1);
    expect(debugSigningIndex).toBeGreaterThan(releaseSigningIndex);
    expect(buildTypes).toContain('minifyEnabled enableMinifyInReleaseBuilds');

    const markerOccurrences = result.split(
      releaseSigningPlugin.RELEASE_SIGNING_MARKER
    ).length;
    expect(markerOccurrences).toBe(3);
  });

  it('is idempotent when applied more than once', () => {
    const once = releaseSigningPlugin.applyReleaseSigning(BUILD_GRADLE_FIXTURE);
    const twice = releaseSigningPlugin.applyReleaseSigning(once);
    expect(twice).toBe(once);
  });

  it('fails loudly when the expected Gradle blocks are missing', () => {
    expect(() =>
      releaseSigningPlugin.applyReleaseSigning('android { buildTypes {} }')
    ).toThrow(/signingConfigs\.debug/);

    const missingReleaseSigning = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}`;
    expect(() =>
      releaseSigningPlugin.applyReleaseSigning(missingReleaseSigning)
    ).toThrow(/buildTypes\.release/);
  });

  it('attaches the buildGradle mod when applied to a config', () => {
    const config = {
      android: { package: 'com.anonymous.tinylifts' },
    };
    const result = releaseSigningPlugin.withReleaseSigning(config, {});
    expect(result.mods.android.appBuildGradle).toBeDefined();
  });
});

describe('app.config.js', () => {
  let originalEnv: Record<string, string | undefined>;

  beforeEach(() => {
    originalEnv = {};
    for (const key of APP_ENV_KEYS) {
      originalEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of APP_ENV_KEYS) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  });

  it('falls back to app.json defaults for local dev', () => {
    const result = appConfig({ config: appJson.expo });

    expect(result.version).toBe(appJson.expo.version);
    expect(result.android.package).toBe(appJson.expo.android.package);
    expect(result.android.versionCode).toBeUndefined();
    expect(result.plugins).toEqual(appJson.expo.plugins);
  });

  it('overrides version and versionCode from environment variables', () => {
    process.env.EXPO_APP_VERSION = ' 2.4.0-build.12 ';
    process.env.EXPO_ANDROID_VERSION_CODE = ' 42 ';

    const result = appConfig({ config: appJson.expo });

    expect(result.version).toBe('2.4.0-build.12');
    expect(result.android.versionCode).toBe(42);
    expect(result.android.package).toBe(appJson.expo.android.package);
  });

  it('adds the signing plugin once if it is missing from the base config', () => {
    const basePlugins = appJson.expo.plugins.filter(
      (entry) =>
        !(
          typeof entry === 'string' && entry.includes('withReleaseSigning')
        )
    );

    const added = appConfig({
      config: { ...appJson.expo, plugins: basePlugins },
    });
    expect(added.plugins).toContain('./plugins/withReleaseSigning.js');
    expect(
      added.plugins.filter((entry: unknown) =>
        JSON.stringify(entry).includes('withReleaseSigning')
      )
    ).toHaveLength(1);

    const extensionless = appConfig({
      config: {
        ...appJson.expo,
        plugins: [...basePlugins, './plugins/withReleaseSigning'],
      },
    });
    expect(
      extensionless.plugins.filter((entry: unknown) =>
        JSON.stringify(entry).includes('withReleaseSigning')
      )
    ).toHaveLength(1);
  });

  it.each(['0', '2147483648', 'abc', '12abc', '1.5', '-1'])(
    'rejects invalid EXPO_ANDROID_VERSION_CODE value %p',
    (rawVersionCode) => {
      process.env.EXPO_ANDROID_VERSION_CODE = rawVersionCode;
      expect(() => appConfig({ config: appJson.expo })).toThrow(
        /EXPO_ANDROID_VERSION_CODE/
      );
    }
  );
});
