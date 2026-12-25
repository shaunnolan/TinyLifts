# Project Context & Code Map

Orientation for contributors and coding agents starting work in this repo. Product behavior and visual design are specified in `tiny_lifts_app_plan.md` and `design_system_styleguide.md`; this document maps those specs to the codebase, summarizes how state flows, and points to the working conventions. Treat the snapshot as a starting point—verify current behavior in code/tests and check GitHub Issues/PRs for work in flight.

## Orientation checklist

1. Run `git fetch origin --prune`, then check `git status --short --branch` and `git log --oneline -5 origin/main`. Local `main` may be behind `origin/main`, and older issue worktrees may still exist.
2. Read this document, then the relevant sections of `tiny_lifts_app_plan.md` (functional behavior and screen flow) and `design_system_styleguide.md` (visual tokens, components, and layout).
3. Read `copy_and_testing_guide.md` and `AGENTS.md` before changing UI copy, tests, or workflow.
4. Check GitHub Issues/PRs for the task, open questions, and latest merged state.
5. Create a fresh worktree from `origin/main` and install its own `node_modules` before running typecheck, Jest, or Expo (see `AGENTS.md`).

## Current implementation snapshot

Stack: Expo (SDK 58) + React Native + Expo Router, strict TypeScript, Zustand stores, AsyncStorage persistence, and Jest + jest-expo + React Native Testing Library. Native Android pieces live in `modules/` and `plugins/`; `android/` is generated and ignored.

Implemented flows include:

- **Launch & triage (Screen 1):** 2-Minute Runway checklist, Low/Half/Full battery selector with a plain muted helper line, Empty Bar Contract with first-set preview, automatic tiered Shame-Free Re-entry Card conditionally slotted below the greeting and above Quick prep (with `Ease back in`, `Keep current weights`, `Pick my own weight…` multi-lift `WeightAdjustSheet`, and an in-place confirmation card with smooth collapse + `Undo` on Keep), cue-mode control, and Settings entry; the screen ends beneath `Start first set` (no gentle-reminder UI on Launch, and no homepage last-session carryover card is rendered).
- **Active set (Screen 2):** battery-aware session plans, universal scaled warm-up ramp on every lift with per-lift counters and primer cue, first-set preview, quiet work-set-only `Adjust` trigger opening the single-lift `WeightAdjustSheet`, LIFO plate loading, plate-change strips with the `clearBar` collapse state, barbell sleeve, rep logging/short-set feedback, and transitions into rest, breather, rest card, or station shift.
- **Pre-work Set Breather / Exercise Transition Rest Card:** optional 60-second intra-lift breather before each lift's first work set, plus an always-on normal-duration transition rest card between lifts after Station Shift (shared `PreworkBreatherScreen`).
- **Rest timer (Screen 3):** timed rest with +30s/skip controls, single-cue feedback, rest snacks, and delta preview.
- **Station shift (Screen 4):** same-rack and separate-station unload/load plans for lift transitions; `Continue to {next lift}` clears the pending shift and opens the exercise transition rest card before Lift N+1's first active set without pre-committing the next target plates.
- **Session complete (Screen 5):** banked confirmation, today's workout, lifetime vault, deload notices, forward momentum bridge, effort/note logging, Governor safe bonus, affirmations, and workout rotation.
- **Settings (Screens A/B):** theme, feedback, commercial/home equipment profiles, plate availability/pair counts, custom bar weight validation, and the inline Gentle reminders toggle card (`Heading home?`, `Sneakers on?`, `Gentle check-in`).
- **Android native features:** home-screen widget next-action snapshot with a `tinylifts://` deep link, plus local transition-anchor and gentle re-engagement notifications.
- **Android release pipeline:** `.github/workflows/android-release.yml` builds signed `.apk`/`.aab` artifacts on `v*` tags reachable from `main` and on manual `workflow_dispatch` runs, using `app.config.js` version overrides and `plugins/withReleaseSigning.js` with environment-provided keystore secrets.

The product specs describe intended v1 behavior; this list is a snapshot, not a changelog. If code and spec disagree while you are working, treat it as a docs/implementation sync task instead of silently choosing one.

## Screen-to-code map

| Spec area | Primary code | Notes |
| :--- | :--- | :--- |
| App shell & routing | `app/_layout.tsx`, `app/index.tsx`, `app/session/start.tsx`, `app/settings/*.tsx` | `_layout.tsx` loads fonts and waits for settings hydration. `app/index.tsx` renders Launch and switches session phases. `app/session/start.tsx` is the widget deep-link alias; settings route files are thin wrappers. |
| Screen 1 Launch | Launch branch of `app/index.tsx`; `src/components/ReentryCard.tsx`, `src/components/WeightAdjustSheet.tsx`, `src/components/BatterySelector.tsx`, `src/components/RunwayChecklist.tsx`, `src/components/EmptyBarSleeve.tsx`, `src/components/BarbellSleeve.tsx`, `src/components/CueModeToggle.tsx`, `src/components/settings/SettingsEntryButton.tsx`; `src/program/reentry.ts`, `src/program/reentryLifts.ts`; `src/copy/reentryCopy.ts`, `src/copy/weightAdjustCopy.ts` | First-set preview comes from `src/program/firstSetPreview.ts`; no last-session carryover card on Launch, and no gentle-reminder UI (those controls live in Root Settings). `ReentryCard` renders nothing when hidden or fills the conditional slot below the greeting/above Quick prep, reading the hydrated ledger plus `dismissedReentryForSessionId`; its multi-lift sheet saves baselines via `applyWeightAdjustments` with dismissal for `getReentrySessionKey(lastSession)`. |
| Screen 2 Active Set | `ActiveSetScreen` in `app/index.tsx`; `src/components/AdjustWeightTrigger.tsx`, `src/components/WeightAdjustSheet.tsx`, `src/components/NeutralRepGrid.tsx`, `src/components/BarbellSleeve.tsx`, `src/components/RightSleeveBase.tsx`, `src/components/PlateChangeStrip.tsx`, `src/components/EmptyBarSleeve.tsx`; `src/program/*`, `src/solver/plateSolver.ts`; `src/copy/weightAdjustCopy.ts` | Planning in `programEngine.ts` (per-lift warm-ups from actual working weights); warm-up ramp in `warmup.ts`; first-set preview in `firstSetPreview.ts`; plate loading/diff and `clearBar` in `plateSolver.ts`; warm-up/clearBar UI in `app/index.tsx` and `PlateChangeStrip.tsx`. The work-set-only Adjust trigger opens single-lift `WeightAdjustSheet`; Apply calls `applyWeightAdjustments({ [liftId]: weightKg })` so baseline + current/remaining uncompleted sets update while completed sets keep their captured `targetWeightKg` and `achievedWeightKg`. |
| Pre-work Set Breather / Transition Rest | `src/components/PreworkBreatherScreen.tsx`, `src/breather/breatherTimer.ts`, `src/copy/restCopy.ts` | Phase `breather`, wall-clock countdown; intra-lift 60s breather gates on `preferencesStore` and pre-commits Work set 1 plates, while exercise transition rest uses `REST_DURATION_MS` (3:00), is distinguished by `isExerciseTransition`, always shows, and keeps Lift N's plates. |
| Screen 3 Rest timer | `src/components/RestTimerScreen.tsx`, `src/components/RestControls.tsx`, `src/components/CueModeToggle.tsx`; `src/rest/*`; `src/feedback/vaultLockFeedback.ts` | Rest timer, cue config/feedback, and delta preview. |
| Screen 4 Station shift | `src/components/StationShiftScreen.tsx`, `src/program/stationShift.ts`, `src/copy/stationShiftCopy.ts` | Builds the unload/load plan and copy for the next lift; `continueStationShift` enters the transition rest card instead of pre-committing the next stack. |
| Screen 5 Session complete | `src/components/SessionCompleteScreen.tsx`, `src/components/sessionComplete/*`, `src/ledger/*`, `src/copy/sessionCompleteCopy.ts`, `src/copy/ledgerCopy.ts` | Banking, lifetime vault, effort logging, Governor card, next-up rotation. |
| Settings A/B | `app/settings/index.tsx`, `app/settings/equipment.tsx`, `src/components/settings/*`, `src/settings/settings.ts` | Schema/defaults/validation/normalization in `settings.ts`; persisted by `settingsStore.ts`. Root Settings includes the inline Gentle reminders section (`GentleRemindersSection.tsx`, `ToggleSwitch.tsx`). |
| Android widget | `src/widget/*`, `src/hooks/useWidgetIntegration.ts`, `modules/tiny-lifts-widget/`, `plugins/tiny-lifts-widget/`, `plugins/withTinyLiftsWidget.js`, `plugins/withAndroidCmakeObjectPath.js`, `src/copy/widgetCopy.json`, `src/copy/launchCopy.ts` | Deep link comes from `launchCopy.ts`. Native templates consume `__WIDGET_*__` tokens substituted from JSON. |
| Notifications | `src/notifications/*`, `src/hooks/useNotificationLifecycle.ts`, `src/components/settings/GentleRemindersSection.tsx`, `src/components/settings/ToggleSwitch.tsx`, `src/copy/notificationsCopy.ts`, `src/storage/notificationPreferenceStorage.ts` | Transition anchors, re-engagement nudges, permission/channel scheduling, and the Root Settings gentle-reminders toggle card. `src/components/NotificationPreferencesCard.tsx` remains a compatibility re-export. |
| Android release & config | `app.json`, `app.config.js`, `plugins/withReleaseSigning.js`, `.github/workflows/android-release.yml`, `src/__tests__/releaseSigningConfigPlugin.test.ts` | `app.config.js` layers `EXPO_APP_VERSION` / `EXPO_ANDROID_VERSION_CODE` over `app.json` for CI without mutating tracked config. `withReleaseSigning` injects `signingConfigs.release` from `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`, switches `buildTypes.release` to it, and fails loudly under `CI`/`REQUIRE_RELEASE_SIGNING=true` when any are missing. |
| UI primitives & theme | `src/components/ui.tsx`, `src/theme/ThemeProvider.tsx`, `src/theme/tokens.ts` | Shared primitives and light/dark tokens. |
| Copy | `src/copy/*` | Single source of truth for user-facing copy and formatters; see `copy_and_testing_guide.md`. |

## Session state and data flow

- `src/store/sessionStore.ts` owns the in-memory session. Its `phase` (`launch`, `active`, `breather`, `rest`, `stationShift`, `banked`) determines which screen `app/index.tsx` renders.
- Re-entry state: `dismissedReentryForSessionId` is reactive session state hydrated from `tiny-lifts/reentry-dismissal/v1` via `hydrateReentryDismissalFromStorage()`. `getReentryTier` evaluates the hydrated last session's banked/completed timestamp, `sessionsBanked`, and a dismissal matching `getReentrySessionKey(lastSession)` (non-empty trimmed `id` preferred, with `completedAt` → `bankedAt` fallback); the card evaluates suggestions for the active program's actual Workout A/B lifts through `getReentryProgramSuggestions` and live `equipmentConfig`/`liftWeights`.
- Weight adjustments & re-entry confirmation: `applyWeightAdjustments(weights, options?)` merges sanitized baseline weights into `liftWeights`, persists progression, and (when `options.dismissedReentryForSessionId` is supplied) records/persists that dismissal id; `setReentryDismissal(sessionId)` records/clears only the dismissal. **All three re-entry actions set the dismissal to `getReentrySessionKey(lastSession)`** (never clear it on Ease back in/Save): `Ease back in` and multi-lift `Save weights` pass `{ dismissedReentryForSessionId: sessionKey }`, `Keep current weights` calls `setReentryDismissal(sessionKey)`, and single-lift `Apply weight` passes no options. `ReentryCard` then holds local `reentryAck` state, replaces the full buttons with a compact confirmation (`Got it — keeping your current weights.` + `Undo` on Keep; eased/saved messages otherwise), collapses height/opacity after `2500ms + 240ms` (respecting reduce motion) and clears the ack; Undo clears timers/animation, calls `setReentryDismissal(null)`, and restores the card. Remaining uncompleted work sets derive from updated `liftWeights`; completed sets are never mutated and retain their logged `targetWeightKg` and `achievedWeightKg` (Screen 5 top-lift/volume math derives from those actual logged sets, using `achievedWeightKg ?? targetWeightKg`).
- `startEmptyBar()` starts a session. Session plans are derived through `selectSessionPlan` → `generateSessionPlan` (`src/program/programEngine.ts`) from program, workout, battery, `state.liftWeights`, and the derived equipment config; every lift's warm-up sets come from `src/program/warmup.ts` and expand per lift with per-lift counters.
- `completeCurrentSet()` records reps, the planned `targetWeightKg`, and the solver's actual loaded `achievedWeightKg` (nearest-available after plate rounding), advances to the next planned set, and transitions through breather, rest, or station shift phases. After Lift N's final work set, `phase` becomes `stationShift`; `continueStationShift()` clears `pendingStationShift` and sets `phase: 'breather'` with `breatherEndsAt = now + REST_DURATION_MS` while keeping Lift N's completed plates. `PreworkBreatherScreen` distinguishes the exercise transition rest card from the intra-lift breather via `isExerciseTransition(previousSet, upcomingSet)`; leaving a transition card keeps `loadedPlatesPerSideKg` so Lift N+1's first active set shows the same diff, while leaving an intra-lift breather commits Work set 1's target stack. Plate stacks are solved with `src/solver/plateSolver.ts`; short work sets drive progression/deload evaluation in `src/program/progression.ts`.
- `bankSession()` and `ensureSessionCommitted()` compute banked volume (`src/ledger/ledgerMath.ts`, warm-up-inclusive across all lifts: per set `reps × effectiveSetWeightKg`, where `effectiveSetWeightKg` prefers `achievedWeightKg`, falls back to legacy `targetWeightKg`, then bar/session target; rounded drift-safely to 2 decimals), append the session log, advance workout rotation, and persist progression and ledger state. Screen 5 opening/remounting is idempotent (never double-counts volume or sessions or advances rotation twice). Screen 5 lift rows, work-set counts, PRs, and top-lift metrics exclude warm-ups from every lift (the medallion falls back to the heaviest logged warm-up load only on a warm-up-only exit).
- The persisted lifetime ledger keeps session history, last-session effort/note, fractional/whole lifetime volume, and `bankedAt` timestamps; legacy completed sets without `achievedWeightKg` hydrate via `targetWeightKg` fallback, and Screen 1 intentionally renders no `Last session banked` carryover card, while Screen 5 and the re-entry card read from that hydrated ledger state.
- The widget snapshot is derived through `src/widget/widgetNextAction.ts` (plans use `liftWeights`, and the next action can be Lift 2/3's first warm-up, an empty-bar work set, or the upcoming set during a transition rest card) and synced by `src/widget/widgetSync.ts`/`useWidgetIntegration`; deep links preserve an in-progress `breather`/transition-rest phase. Notification schedules sync through `useNotificationLifecycle`.
- Stores: `settingsStore.ts` (persisted settings/equipment), `preferencesStore.ts` (cue mode + breather preference), `notificationPreferencesStore.ts`, `sessionStore.ts` (active session + ledger/progression hydration), and `feedbackPreferences.ts` (keeps feedback setting, cue mode, and legacy mute flag aligned).

### Persistence keys (AsyncStorage)

Storage keys and payload shapes are data contracts; preserve them and keep normalization backward compatible when state evolves.

| Key | Module | Contents |
| :--- | :--- | :--- |
| `tiny-lifts/settings/v1` | `src/storage/settingsStorage.ts` | `AppSettings`: theme, feedback, equipment profile. Normalized by `src/settings/settings.ts`. |
| `tiny-lifts/progression/v1` | `src/storage/progressionStorage.ts` | `PersistedProgressionState`: per-lift working weights and pending deloads. |
| `tiny-lifts/lifetime-bank/v1` | `src/storage/ledgerStorage.ts` | `LifetimeBankLedger`: lifetime volume (integer or fractional, preserved on hydrate), session count, last session, up to 50 session logs (completed sets carry optional `achievedWeightKg` with legacy `targetWeightKg` fallback), feedback mute flag. |
| `tiny-lifts/station-environment/v1` | `src/storage/stationPreferenceStorage.ts` | `same-rack` or `separate-station`. |
| `tiny-lifts/prework-breather/v1` | `src/storage/breatherPreferenceStorage.ts` | `"true"` / `"false"` pre-work breather enabled flag. |
| `tiny-lifts/notification-preferences/v1` | `src/storage/notificationPreferenceStorage.ts` | Gentle reminder preference flags (`anchors`, `reengagement`), edited from Root Settings. |
| `tiny-lifts/reentry-dismissal/v1` | `src/storage/reentryDismissalStorage.ts` | `{ dismissedReentryForSessionId: string \| null }` (cleared by removing the key; normalized tolerantly from legacy plain-string/corrupt payloads). Only a dismissal matching `getReentrySessionKey(lastSession)` hides the Re-entry Card. |

The active session itself is kept in memory; only the state above is persisted across launches.

## Android release pipeline

- `.github/workflows/android-release.yml` runs on `v*` tag pushes and manual `workflow_dispatch`. Tag pushes must be reachable from `origin/main`; manual runs can override `version_name` and optionally publish a GitHub Pre-release (`dev-v<version>-b<versionCode>`). Both paths upload renamed `.apk`/`.aab` artifacts and `SHA256SUMS.txt` with 30-day retention.
- Version metadata comes from `app.json` locally; in CI the workflow exports `EXPO_APP_VERSION` and `EXPO_ANDROID_VERSION_CODE` (from `github.run_number` + optional `VERSION_CODE_OFFSET` repo variable) and `app.config.js` applies them at config resolution time.
- Signing uses GitHub Secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`. The workflow decodes the keystore to `$RUNNER_TEMP/release.jks` (outside the workspace), runs Expo Prebuild, builds `assembleRelease bundleRelease`, verifies APK/AAB signatures are not the Android Debug certificate, and removes the temporary keystore in an `if: always()` cleanup step.
- `plugins/withReleaseSigning.js` must stay compatible with the generated `android/app/build.gradle` template; it fails loudly if the expected `signingConfigs.debug` or `buildTypes.release` blocks are missing. No keystore files, `keystore.properties`, or generated `android/` output are committed.

## Getting started

Worktree setup, branch naming, commit/push rules, and verification commands are in `AGENTS.md`; copy/test policy is in `copy_and_testing_guide.md`. In short: create a fresh worktree from `origin/main`, run `npm install` inside it, use `npm run typecheck` plus scoped Jest suites while iterating, and run the full Jest suite at handoff for broad changes. Before creating any PR, review and update this document and the affected specs per the PR documentation gate in `AGENTS.md`.

## Documentation index

| Document | Purpose |
| :--- | :--- |
| `README.md` | Project overview, quick start, documentation links. |
| `AGENTS.md` | Working rules for coding agents. |
| `docs/tiny_lifts_app_plan.md` | Product requirements, behavior rules, and screen-by-screen flow. |
| `docs/design_system_styleguide.md` | Visual language, tokens, barbell/plate rendering, and component specs. |
| `docs/copy_and_testing_guide.md` | Copy resource layout, copy-change workflow, and test-writing policy. |
| `docs/project_context.md` | This code map and workflow orientation. |
