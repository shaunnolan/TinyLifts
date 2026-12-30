# Architecture & Code Map

Structural orientation for Tiny Lifts: where modules live, how session state flows, and which AsyncStorage keys are persisted contracts. For behavior rules see `docs/product/`; for visual specs see `docs/design/`; for native build/release plumbing see `docs/engineering/android-and-releases.md`.

## Module layout

| Layer | Path | Responsibility |
| :--- | :--- | :--- |
| Routing & shell | `app/_layout.tsx`, `app/index.tsx`, `app/session/start.tsx`, `app/settings/*.tsx` | Font loading & hydration gate (`_layout.tsx`); Launch & phase switcher + Android `BackHandler` (`index.tsx`); widget deep-link alias (`session/start.tsx`); thin settings wrappers. |
| Screens & components | `src/components/` | Launch/session screens, `WeightAdjustSheet`, `PauseWorkoutSheet`, `TodayWorkoutSheet`, `UnfinishedWorkoutCard`, `InlineUndoLink`, `MaintenanceCue`, `BatterySelector`, `BarbellSleeve`/`PlateChangeStrip`, `sessionComplete/*`, `settings/*`. |
| Program & math | `src/program/` | `strongLiftsBaseline.ts` (battery-mode config & bar-relative seeds), `programEngine.ts` (session plan generation), `warmup.ts`, `firstSetPreview.ts`, `todayWorkoutOverview.ts`, `progression.ts`, `reentry.ts`, `reentryLifts.ts`, `stationShift.ts`. |
| Plate solver | `src/solver/plateSolver.ts` | Inventory-aware LIFO loading, `getPlateChange` (including `clearBar`), and exact bounded `roundDownToLoadable`. |
| Timers & feedback | `src/rest/`, `src/breather/`, `src/feedback/` | Wall-clock timer helpers, `restCueSchedule.ts`, breather exit resolution, `vaultLockFeedback.ts`. |
| Ledger | `src/ledger/` | `ledgerMath.ts` (`effectiveSetWeightKg`, `computeBankedKg`), `dopamineSnacks.ts` (12-quote no-repeat selection). |
| Session & recovery | `src/session/activeSession.ts` | Pure snapshot shape, tolerant normalization, freshness check, silent catch-up, `resolveSessionBackDecision`, `selectUndoableSet`. |
| Settings & flags | `src/settings/settings.ts`, `src/config/featureFlags.ts` | Settings schema/defaults/validation/normalization; `isResetLocalDataEnabled()` flag seam. |
| Notifications | `src/notifications/`, `src/hooks/useNotificationLifecycle.ts` | Transition anchors, gentle check-ins, `restCueNotification.ts`, `activeRestCountdownNative.ts` / `activeRestCountdownNotification.ts`. |
| Widget | `src/widget/`, `src/hooks/useWidgetIntegration.ts` | `widgetNextAction.ts`, `widgetSync.ts`, store-free `widgetSyncCore.ts` (breaks circular store imports). |
| State & storage | `src/store/`, `src/storage/` | Zustand stores, `resetLocalData.ts`, `storageKeys.ts`, AsyncStorage wrappers. |
| Theme & copy | `src/theme/`, `src/copy/` | `tokens.ts`, `ThemeProvider.tsx`, pure copy modules (see `docs/engineering/copy-policy.md`). |
| Native | `modules/tiny-lifts-countdown/`, `modules/tiny-lifts-widget/`, `plugins/` | Autolinked Expo native modules and config plugins (see `docs/engineering/android-and-releases.md`). |

## Stores

| Store | Responsibility |
| :--- | :--- |
| `src/store/sessionStore.ts` | Active workout phase machine, `liftWeights`, `stallCounts`, `pendingDeloads`, `sessionExtended`, `completedSets`, `loadedPlatesPerSideKg`, timers/cue flags, `pendingStationShift`, `lastSetUndo`, `savedActiveSession`, `dismissedReentryForSessionId`, ledger state. Runs startup hydrations at module load (including `hydrateActiveSessionFromStorage()`). |
| `src/store/settingsStore.ts` | Persisted `theme`, `feedback`, and `equipment` profile; `_layout.tsx` waits for hydration. |
| `src/store/preferencesStore.ts` | Active cue mode + legacy `preworkBreatherEnabled` kept solely for API/storage compatibility. |
| `src/store/notificationPreferencesStore.ts` | Gentle reminder flags and schedule/cancel actions. |
| `src/store/feedbackPreferences.ts` | `applyFeedbackPreference` coordinates persisted Settings `feedback`, cue mode, and legacy `feedbackMuted`. |
| `src/store/resetLocalData.ts` | Centralized wipe: cancels notifications/rest cue, flushes queues, `multiRemove`s `APP_OWNED_STORAGE_KEYS`, non-persistingly resets stores, refreshes widget snapshot. |

## Session phase state machine

`sessionStore.phase` drives which view `app/index.tsx` renders:

- `launch` — Launch & triage (conditionally shows `ReentryCard` above `UnfinishedWorkoutCard` above `RunwayChecklist`).
- `active` — Active Set (Screen 2). Advances to `active` (intermediate warm-up), `breather` (final warm-up → Work set 1, always on), `rest` (between work sets), `stationShift` (after Lift N's final work set), `batteryChoice` (after reduced-battery final set), or `banked` (after full/extended final set or early exit with ≥1 set).
- `breather` — Shared `PreworkBreatherScreen` for both the 60s intra-lift breather (pre-commits Work set 1 plates on exit; exposes Undo) and the normal-duration Exercise Transition Rest Card (keeps Lift N plates on exit; no Undo). Distinguished via `isExerciseTransition`.
- `rest` — Rest Timer (Screen 3). Drift-free wall-clock countdown from `restEndsAt`, T-minus 30s cue scheduling, transient missed-rep notice, Undo.
- `stationShift` — Station Shift (Screen 4). Clears `pendingStationShift` and `lastSetUndo` and enters transition `breather` without pre-committing Lift N+1 plates.
- `batteryChoice` — `BatteryChoiceScreen` (`Finish & bank` → `banked`; `Keep going` → sets `sessionExtended: true` and returns to `active` while retaining the chosen maintenance battery mode).
- `banked` — Session Complete (Screen 5). Idempotent commit on mount via `ensureSessionCommitted()`; hardware back dismisses quick-note keyboard first, otherwise runs `completeSessionAndReturnToLaunch()`.

## Key data-flow invariants

- **First-set preview & widget sync:** `getFirstSetPreview()` drives Launch, Screen 5's forward bookmark, Set 1, and Launch/banked widget snapshots. During active phases (`active`/`breather`/`rest`/`stationShift`/`batteryChoice`), `buildWidgetSnapshot()` tracks the current planned next set from `liftWeights`. Recovery actions push updates via store-free `syncWidgetSnapshotForSource`.
- **Snapshot persistence:** `sessionStore` writes `PersistedActiveSession` after `startEmptyBar`, `completeCurrentSet`, `keepGoing`, `undoLastSet`, active-phase `applyWeightAdjustments`, phase transitions, timer/cue updates, and `saveAndLeaveSession`, and clears it on `finishReducedSession`, `discardActiveSession`, `resetToLaunch`, `bankSession`, `ensureSessionCommitted`, auto-bank, and Screen 5 commit.
- **Startup reopen:** `hydrateActiveSessionFromStorage()` runs at `sessionStore` module load. Snapshots `< 24h` old auto-resume directly with silent timer catch-up; snapshots `≥ 24h` old expose `savedActiveSession` on Launch via `UnfinishedWorkoutCard` (the same card appears after `Save & leave`).
- **Back handling:** `resolveSessionBackDecision({ phase, completedSets })` returns `none` (`launch`), `exit-to-launch` (`active` with 0 sets), `pause-sheet` (`active` ≥1 set, `breather`, `rest`, `stationShift`, `batteryChoice`), or `finish-session-complete` (`banked`, handled inside `SessionCompleteScreen`).
- **Timers & notifications:** Displayed countdowns strictly derive from `Math.max(0, endMs - Date.now())`, resynced on `AppState` active. `restCueNotification.ts` schedules one `tinylifts-rest-single-cue` time-interval alert solely for Screen 3 work-set rest. Separately, `useNotificationLifecycle` mirrors all three active timers (`rest`, intra-lift `breather`, transition `breather`) to the silent Android live countdown notification via `syncActiveRestCountdownNotification`.
- **Weight adjustments & stall resets:** `applyWeightAdjustments(weights, options?)` updates `liftWeights`, resets `stallCounts` only for lifts whose effective target changed, leaves completed sets' captured `targetWeightKg`/`achievedWeightKg` untouched, and optionally sets `dismissedReentryForSessionId`.
- **Legacy compatibility:** `src/components/NotificationPreferencesCard.tsx` remains a compatibility re-export. Retired `safeBonus` / `safeBonusEnabled` fields are ignored silently during hydration and are never written by v1 logs.

## Persistence contracts (AsyncStorage)

`src/storage/storageKeys.ts` (`APP_OWNED_STORAGE_KEYS` / `APP_STORAGE_KEYS`) registers exactly these 8 keys. Preserve keys and keep normalization backward compatible; `resetLocalData()` removes this explicit list via `AsyncStorage.multiRemove` (never `AsyncStorage.clear()`).

| Key | Owning module | Payload & compatibility notes |
| :--- | :--- | :--- |
| `tiny-lifts/settings/v1` | `settingsStorage.ts` | `AppSettings` (`theme`, `feedback`, `equipment`). Normalized by `src/settings/settings.ts`. |
| `tiny-lifts/progression/v1` | `progressionStorage.ts` | `version: 1`, `liftWeights`, optional `stallCounts` (defaults `{}` for legacy payloads), `pendingDeloads`. |
| `tiny-lifts/lifetime-bank/v1` | `ledgerStorage.ts` | `LifetimeBankLedger`: lifetime volume (int or fractional), session count, last session, up to 50 session logs (`liftLogs`, `affirmationIndex`, set `achievedWeightKg`/`batteryMode`/`outcome`), legacy `feedbackMuted`. Ignores retired `safeBonus`. |
| `tiny-lifts/station-environment/v1` | `stationPreferenceStorage.ts` | `'same-rack' \| 'separate-station'`. |
| `tiny-lifts/prework-breather/v1` | `breatherPreferenceStorage.ts` | Legacy `'true' \| 'false'`; hydrated defensively, ignored as a gate (see ADR 0002). |
| `tiny-lifts/notification-preferences/v1` | `notificationPreferenceStorage.ts` | Gentle reminder flags (verify exact shape in source before modifying). |
| `tiny-lifts/reentry-dismissal/v1` | `reentryDismissalStorage.ts` | `{ dismissedReentryForSessionId: string \| null }`; tolerates legacy plain strings/corrupt values. |
| `tiny-lifts/active-session/v1` | `activeSessionStorage.ts` | `PersistedActiveSession`: `lastActiveAt`, `phase`, `programId`, `workoutId`, `battery`, `sessionExtended`, `liftWeights`, `completedSets`, `loadedPlatesPerSideKg`, timer/cue fields, `pendingStationShift`, `lastSetFeedback`, `lastSetUndo`, effort/note, legacy-tolerant `safeBonusEnabled`. Serialized writes. |