# Android Builds, Native Modules & Releases

Reference for native development builds, Expo config plugins, local native modules, feature flags, and CI-signed releases.

## Local development build

Custom native code (home-screen widget + live countdown notification) is unavailable in Expo Go. Build a native debug app:

```bash
npm install
npm run android
```

After changing anything under `plugins/` or `modules/`, regenerate the gitignored `android/` folder:

```bash
npx expo prebuild --platform android --no-install --clean
```

Never hand-edit or commit `android/` or `modules/*/android/build/`.

## Config plugins & version layering

`app.config.js` layers CI overrides (`EXPO_APP_VERSION`, `EXPO_ANDROID_VERSION_CODE`) over `app.json` without mutating tracked files.

| Plugin | Role |
| :--- | :--- |
| `expo-notifications` | Local scheduling & channels. Channel config omits `sound` when audio is enabled (uses Android default) and sets `sound: null` when muted; never pass `'default'`, which expo-notifications treats as a missing custom sound file. |
| `plugins/withTinyLiftsWidget.js` | Copies `plugins/tiny-lifts-widget/**` into the Android project and substitutes `__WIDGET_*__` tokens from `src/copy/widgetCopy.json`. Native API/preference/resource identifiers are contracts, not copy. |
| `plugins/withAndroidCmakeObjectPath.js` | Windows path-length fix: sets `expo.android.cmakeObjectPathMax=255` and adds `buildStagingDirectory '../../.cxx'` in generated `android/app/build.gradle` (gitignored repo-root `.cxx/`). Preserve both settings (see ADR 0005). |
| `plugins/withReleaseSigning.js` | Injects `signingConfigs.release` from `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`, switches `buildTypes.release` to it, and fails loudly if `signingConfigs.debug` / `buildTypes.release` are missing or if vars are absent under `CI` / `REQUIRE_RELEASE_SIGNING=true`. |

## Native modules

### Home-screen widget (`modules/tiny-lifts-widget/`, `plugins/tiny-lifts-widget/`)
- Displays the next action snapshot pushed via `src/widget/widgetSync.ts` / `widgetSyncCore.ts` and launches via `tinylifts://` (`app/session/start.tsx`).
- Copy templates use `__WIDGET_*__` tokens sourced from `src/copy/widgetCopy.json`.

### Live active-rest countdown (`modules/tiny-lifts-countdown/`)
- Autolinked local Expo module `TinyLiftsCountdown` (package `expo.modules.tinyliftscountdown`), required because `expo-notifications@58.1.12` lacks Android chronometer/target-`when`/per-notification visibility/`onlyAlertOnce` APIs (see ADR 0003).
- JS bridge: `src/notifications/activeRestCountdownNative.ts` (`requireOptionalNativeModule('TinyLiftsCountdown')`, null/no-op off Android or in Expo Go).
- Channel: dedicated silent low-importance public channel `tiny-lifts-active-rest-timer` (`Active rest timer`), single fixed native ID `1701` (`tinylifts-active-rest-countdown` in JS).
- Behavior: `setOngoing(true)`, `setOnlyAlertOnce(true)`, `setTimeoutAfter`, OS chronometer (`setWhen(endsAt)`), no notification actions, no JS polling, no mid-workout permission prompt. An `AlarmManager` expiry receiver cancels silently at `endsAt`.

## Feature flags

| Env var | Default | Code seam | Effect |
| :--- | :--- | :--- | :--- |
| `EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA` | Enabled (`true`) during testing | `isResetLocalDataEnabled()` / `RESET_LOCAL_DATA_DEFAULT_ENABLED` in `src/config/featureFlags.ts` | `'true'`/`'1'` enables, `'false'`/`'0'` disables; unset/empty/invalid uses default. Set env to `false` in production builds or flip the default constant. Dynamic-override seam marked in the getter. |

## CI release pipeline (`.github/workflows/android-release.yml`)

Produces signed `.apk` (sideloading) and `.aab` (Google Play) artifacts named `tiny-lifts-v<version>-b<versionCode>.*` plus `SHA256SUMS.txt` (30-day artifact retention).

### Required GitHub Secrets (Settings → Secrets and variables → Actions)
- `ANDROID_KEYSTORE_BASE64` — base64-encoded `.jks` upload keystore (e.g., `base64 -w 0 upload-key.jks`)
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS` (e.g., `tiny-lifts-upload`)
- `ANDROID_KEY_PASSWORD`

Optional repository variable: `VERSION_CODE_OFFSET` (integer added to `github.run_number` for Android `versionCode`, default `0`).

The workflow decodes the keystore to `$RUNNER_TEMP/release.jks` (outside the workspace), runs Expo Prebuild, builds `assembleRelease bundleRelease`, verifies neither artifact uses the Android Debug certificate, and deletes the temporary keystore in an `if: always()` step.

### Triggering a release
- **Tag release:** Push a `v*` semver tag reachable from `origin/main` to publish a GitHub Release:
  ```bash
  git checkout main
  git tag v0.1.0
  git push origin v0.1.0
  ```
- **Manual build / hotfix:** **Actions → Android Release → Run workflow**, choose branch (typically `main`), optionally override `version_name` (replaces `<app.json version>-build.<run_number>`), and optionally check `publish_prerelease` to publish `dev-v<version_name>-b<versionCode>`.