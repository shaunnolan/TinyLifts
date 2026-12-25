const {
  createRunOncePlugin,
  withAppBuildGradle,
} = require('@expo/config-plugins');

const MARKER = '// Tiny Lifts release signing (withReleaseSigning)';

const RELEASE_SIGNING_ENV_VARS = [
  'ANDROID_KEYSTORE_PATH',
  'ANDROID_KEYSTORE_PASSWORD',
  'ANDROID_KEY_ALIAS',
  'ANDROID_KEY_PASSWORD',
];

const RELEASE_SIGNING_CONFIG = `
        ${MARKER}
        def tlKeystorePath = System.getenv('ANDROID_KEYSTORE_PATH')
        def tlKeystorePassword = System.getenv('ANDROID_KEYSTORE_PASSWORD')
        def tlKeyAlias = System.getenv('ANDROID_KEY_ALIAS')
        def tlKeyPassword = System.getenv('ANDROID_KEY_PASSWORD')
        if (tlKeystorePath && tlKeystorePassword && tlKeyAlias && tlKeyPassword) {
            if (!file(tlKeystorePath).exists()) {
                throw new GradleException("Release keystore not found at ANDROID_KEYSTORE_PATH: \${tlKeystorePath}")
            }
            release {
                storeFile file(tlKeystorePath)
                storePassword tlKeystorePassword
                keyAlias tlKeyAlias
                keyPassword tlKeyPassword
            }
        }`;

const RELEASE_BUILD_TYPE_SIGNING = `${MARKER}
            def tlRequireReleaseSigning = (System.getenv('REQUIRE_RELEASE_SIGNING') == 'true' ||
                (System.getenv('CI') != null && System.getenv('CI').trim() != '' && System.getenv('CI').toLowerCase() != 'false'))
            def tlMissingSigningVars = ['ANDROID_KEYSTORE_PATH', 'ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS', 'ANDROID_KEY_PASSWORD'].findAll { name -> !System.getenv(name) }
            if (tlMissingSigningVars.isEmpty()) {
                signingConfig signingConfigs.release
            } else if (tlRequireReleaseSigning) {
                throw new GradleException("Missing release signing env vars: \${tlMissingSigningVars.join(', ')}. Set ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, and ANDROID_KEY_PASSWORD.")
            } else {
                signingConfig signingConfigs.debug
            }`;

/**
 * Injects the release signing configuration into the generated
 * android/app/build.gradle. Secrets and keystore paths are read at Gradle
 * runtime from environment variables so nothing sensitive is committed.
 */
function applyReleaseSigning(contents) {
  if (contents.includes(MARKER)) {
    return contents;
  }

  const signingConfigsRegex = /(signingConfigs\s*\{[\s\S]*?debug\s*\{[^}]*\})/;
  if (!signingConfigsRegex.test(contents)) {
    throw new Error(
      'withReleaseSigning: Could not locate signingConfigs.debug block in android/app/build.gradle.'
    );
  }
  contents = contents.replace(
    signingConfigsRegex,
    `$1${RELEASE_SIGNING_CONFIG}`
  );

  const releaseBuildTypeRegex =
    /(buildTypes\s*\{[\s\S]*?\brelease\s*\{[^}]*?)signingConfig\s+signingConfigs\.debug/;
  if (!releaseBuildTypeRegex.test(contents)) {
    throw new Error(
      'withReleaseSigning: Could not locate signingConfig signingConfigs.debug inside buildTypes.release.'
    );
  }
  contents = contents.replace(
    releaseBuildTypeRegex,
    `$1${RELEASE_BUILD_TYPE_SIGNING}`
  );

  return contents;
}

function withReleaseSigning(config) {
  return withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = applyReleaseSigning(
      modConfig.modResults.contents
    );
    return modConfig;
  });
}

module.exports = createRunOncePlugin(
  withReleaseSigning,
  'with-release-signing',
  '1.0.0'
);
module.exports.withReleaseSigning = withReleaseSigning;
module.exports.applyReleaseSigning = applyReleaseSigning;
module.exports.RELEASE_SIGNING_MARKER = MARKER;
module.exports.RELEASE_SIGNING_ENV_VARS = RELEASE_SIGNING_ENV_VARS;
