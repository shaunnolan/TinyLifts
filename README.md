# TinyLifts
Defeat workout overwhelm, eliminate setup friction, and build training consistency—one tiny set at a time.

Tiny Lifts is an ADHD-friendly strength-training app built with Expo + React Native, strict TypeScript, Zustand, and AsyncStorage. The Android home-screen widget and local notifications use custom native code and require a native development build.

## Project status

Implemented flows include Launch & energy triage (2-Minute Runway, battery selector with the quiet half/low maintenance cue, Empty Bar Contract with first-set preview, the read-only `See today's workout →` overview sheet for the current scheduled workout, the automatic tiered Shame-Free Re-entry Card with its multi-lift weight sheet, and the stale/`Save & leave` Unfinished workout card with Resume/Discard), the active set with universal scaled warm-up ramps on every lift, LIFO plate loading (including the quiet `Clear bar` collapse), and work-set `Adjust` single-lift sheet, the reduced-battery finish-or-keep-going choice (`Finish & bank` / `Keep going`), the always-on Pre-Work Set Breather and Exercise Transition Rest Card, Rest Timer, Station Shift (each transition targeting Lift N+1's actual first set), Session Complete & Lifetime Vault (including compact rows, the persisted 12-quote no-repeat affirmation rotation, and plain loadable-weight deload notices; The Governor is deferred to v2), Settings (including Settings-only audio/Feedback, the inline Gentle reminders toggle card, and the feature-flagged Reset local data action) and Equipment & plates, accidental-tap inline Undo links on work-set rest/intra-lift breather/Station Shift, Android back Pause workout sheet with Save & leave/Discard confirm, active-session persistence with startup auto-resume or Launch recovery card, drift-free wall-clock timers with the single T-minus 30s cue and a read-only Android live countdown notification across the rest timer, transition rest card, and pre-work breather (OS chronometer, silent ongoing channel, tap-to-open), the Android home-screen widget, and local notification scheduling.

The documents below are the product/design specification. Check the code, tests, and GitHub Issues/PRs for the latest implementation state and open decisions.

## Documentation

- [`docs/tiny_lifts_app_plan.md`](docs/tiny_lifts_app_plan.md) — product requirements, behavior rules, and screen flow.
- [`docs/design_system_styleguide.md`](docs/design_system_styleguide.md) — visual language, tokens, plate rendering, and component specs.
- [`docs/copy_and_testing_guide.md`](docs/copy_and_testing_guide.md) — copy source of truth and testing conventions.
- [`docs/project_context.md`](docs/project_context.md) — code map, state/data flow, persistence keys, and workflow orientation.
- [`AGENTS.md`](AGENTS.md) — working conventions for coding agents.

## Running on Android

The Android home-screen widget and local notifications use custom native code, so they are not available in Expo Go. Build and install the native debug app instead:

```bash
npm install
npm run android
```

The `android` script runs `expo run:android`, which applies the local widget config plugin and installs a development build on the connected emulator/device. After installation, long-press the home screen → Widgets → Tiny Lifts to add the widget.

Native CMake staging output is written to the gitignored `.cxx/` folder at the repository root (configured by `plugins/withAndroidCmakeObjectPath.js`) so long native object paths stay within Windows' path-length limit. After changing native config plugins, regenerate the Android project with `npx expo prebuild --platform android --no-install --clean`.

## Android releases

Release builds run through [`.github/workflows/android-release.yml`](.github/workflows/android-release.yml) using Expo Prebuild and produce both a signed `.apk` (for sideloading) and a signed `.aab` (for Google Play), plus a `SHA256SUMS.txt` checksum file. Tag builds publish a GitHub Release; manual builds upload workflow artifacts and can optionally publish a GitHub Pre-release.

### Required GitHub Secrets

Add these under **Settings → Secrets and variables → Actions**:

- `ANDROID_KEYSTORE_BASE64` — base64-encoded `.jks` upload keystore (for example, `base64 -w 0 upload-key.jks`)
- `ANDROID_KEYSTORE_PASSWORD` — keystore password
- `ANDROID_KEY_ALIAS` — key alias (for example, `tiny-lifts-upload`)
- `ANDROID_KEY_PASSWORD` — key password

Optional repository variable: `VERSION_CODE_OFFSET` — integer added to `github.run_number` to compute the Android `versionCode` (defaults to `0`).

Keystores and signing credentials are never committed; the config plugin reads them from environment variables injected by the workflow and fails release builds if signing is missing.

### Triggering a release

Push a `v*` semver tag that points to a commit on `main`:

```bash
git checkout main
git tag v0.1.0
git push origin v0.1.0
```

The workflow verifies the tagged commit is reachable from `origin/main`, builds `tiny-lifts-v<version>-b<versionCode>.apk` and `.aab`, uploads them as workflow artifacts, and attaches them to a GitHub Release.

### Manual hotfix or test build

In GitHub, open **Actions → Android Release → Run workflow**, pick the branch (typically `main`), optionally set `version_name` to override the default `<app.json version>-build.<run_number>`, and optionally tick `publish_prerelease` to publish the build as a GitHub Pre-release tagged `dev-v<version_name>-b<versionCode>`. Manual builds always upload the `.apk`, `.aab`, and checksums to the workflow run's artifacts.

## Development

```powershell
npm run typecheck
$env:NODE_ENV='test'
npx jest --runInBand src/__tests__/<affected>.test.tsx
```

Run the full Jest suite once at handoff for broad changes; skip Jest for docs-only changes. See [`docs/copy_and_testing_guide.md`](docs/copy_and_testing_guide.md) for copy and test policy, and [`AGENTS.md`](AGENTS.md)/[`docs/project_context.md`](docs/project_context.md) for worktree setup and the code map.

### Feature flags

`Reset local data` in Root Settings is gated by `EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA` (`'true'`/`'1'` enable, `'false'`/`'0'` disable; unset/empty/invalid defaults to enabled for the current testing phase). Set the env var to `false` in production builds or flip `RESET_LOCAL_DATA_DEFAULT_ENABLED` in `src/config/featureFlags.ts` to disable it by default; the getter marks the seam for a future runtime/dynamic override.
