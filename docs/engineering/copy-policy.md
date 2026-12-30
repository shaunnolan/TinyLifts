# Copy Policy & Module Layout

`src/copy/` is the single source of truth for user-facing strings, dynamic copy formatters, and tone/policy guards. Production UI and tests import from `src/copy/` instead of duplicating string literals—changing approved copy should not break tests or require rewriting prose in docs.

## Module registry

| Module | Owns |
| :--- | :--- |
| `src/copy/weight.ts` | Numeric weight rounding & formatting (`roundPlateWeight`, `formatWeightKg` / `fmtKg`, `WEIGHT_PRECISION`). |
| `src/copy/format.ts` | Cross-domain formatters: set pills, targets, optional empty-bar primer cue, solver/delta instructions, station status/CTA, next-up labels, plate-change accessibility label, drift-safe volume formatting (`roundVolumeKg`, `formatVolumeNumber`, `formatVolumeDeltaKg`, `formatWeightKgLabel`), `formatLocalizedNumber`. |
| `src/copy/activeSetCopy.ts` | `ACTIVE_SET_COPY`, `APP_BRAND_COPY` (lowercase `tiny` / `lifts`), `FIRST_SET_LABELS`, `PLATE_CHANGE_COPY`. |
| `src/copy/launchCopy.ts` | Battery labels, Runway checklist (`CHECKMARK`), `LAUNCH_POLICY`, lift/program names, widget TS copy & deep link. |
| `src/copy/todayWorkoutCopy.ts` | `TODAY_WORKOUT_COPY`, true-`×` program context & target formatters, `TODAY_WORKOUT_POLICY`. |
| `src/copy/reentryCopy.ts` | 3-tier headlines, true-minus drop labels/CTAs, `REENTRY_CARD_COPY`, `REENTRY_ACK_COPY`, `formatReentryPreviewLine`, `REENTRY_COPY_POLICY`. |
| `src/copy/recoveryCopy.ts` | `UNDO_COPY`, `formatUndoWorkSetLink`, `formatUndoLinkForSet`, `PAUSE_WORKOUT_COPY`, `UNFINISHED_WORKOUT_COPY`, `RECOVERY_COPY_POLICY`, `allRecoveryCopy`. |
| `src/copy/weightAdjustCopy.ts` | `ADJUST_TRIGGER_COPY`, `WEIGHT_ADJUST_COPY`, eyebrow/weight/`Was`/reset/caption/accessibility formatters, `WEIGHT_ADJUST_POLICY`. |
| `src/copy/restCopy.ts` | `REST_SNACKS`, `REST_SNACK_COPY_POLICY`, single-cue copy, `CUE_MODE_META`, rest controls, breather copy, `EXERCISE_TRANSITION_COPY` & formatters. |
| `src/copy/settingsCopy.ts` | Settings & Equipment titles, option arrays, `CUSTOM_WEIGHT_VALIDATION_NOTE`, `RESET_LOCAL_DATA_COPY`, equipment summary/max-load/plate/stepper formatters. |
| `src/copy/stationShiftCopy.ts` | Environment/step-kind labels, plate-list templates (T1A–T4A / floor transitions), source-bar labels, `STATION_SHIFT_POLICY`. |
| `src/copy/sessionCompleteCopy.ts` | Screen 5 hero/bridge/effort/vault labels and `SESSION_COMPLETE_COPY.legacy` absence guards. |
| `src/copy/progressionCopy.ts` | `MAINTENANCE_CUE_COPY`, `DELOAD_MESSAGE`, `DELOAD_NOTICE_COPY` + formatters, `REDUCED_SESSION_CHOICE_COPY`, `PROGRESSION_POLICY`. |
| `src/copy/notificationsCopy.ts` | `GENTLE_REMINDERS_HEADING`/`SUBTITLE`, `NOTIFICATION_PREFERENCES_COPY`, channel copy, `ACTIVE_REST_TIMER_CHANNEL_COPY`, `ACTIVE_REST_COUNTDOWN_COPY` & builders, `allNotificationUiCopy()`. |
| `src/copy/ledgerCopy.ts` | Effort labels, vault/hero fragments, ordered 12-quote `DOPAMINE_SNACKS` (`SESSION_AFFIRMATIONS`), `HERO_SUMMARY_COPY`. |
| `src/copy/dateSuppressionPolicy.ts` | `DATE_SUPPRESSION_POLICY`, `STALE_WORKOUT_CARD_POLICY`, `findDateSuppressionViolations(text, { allowCountdownTimers? })`. |
| `src/copy/widgetCopy.json` | Cross-runtime widget copy consumed by TS (re-exported via `launchCopy.ts`) and injected into Kotlin/XML templates via `__WIDGET_*__`. |

> **Known split (cleanup candidate):** `src/notifications/notificationCopy.ts` still holds `GENTLE_REMINDER_ROWS` (with `gentle-reminder-*` testIDs), transition anchor labels/descriptions, and `allNotificationCopy()`. Consider migrating its strings into `src/copy/notificationsCopy.ts` with re-exports.

Backward-compatibility re-exports remain in domain modules (`restTimer.ts`, `breatherTimer.ts`, `stationShift.ts`, `progression.ts`, `widgetNextAction.ts`). Keep them stable unless migrating all callers.

## Rules for adding or changing copy

1. **Pure modules only:** Constants and pure formatters taking primitive/plain inputs. Never import React, stores, or app state into `src/copy/`.
2. **No inline literals in UI:** Static labels go in the owning `src/copy/` module; dynamic text uses a pure formatter in `src/copy/format.ts` or the domain copy module.
3. **True typographic symbols:** Use true Unicode minus `−` (U+2212) and multiplication `×` where specified, never ASCII hyphens or `x`.
4. **Widgets:** Update `src/copy/widgetCopy.json`, never hardcoded template strings. Native API/preference/resource identifiers remain explicit contracts.
5. **Re-export on moves:** Preserve old exported symbol names via re-exports when relocating copy.

## Active copy-policy invariants

Policy constants live in their owning copy modules and are asserted across pools by policy/regression tests:

- **Date suppression (`dateSuppressionPolicy.ts`):** User-visible UI, accessibility labels, notifications, and widget templates must never expose calendar dates, weekday/month names, wall-clock times, exact elapsed day/week/month/hour counts, or streak/overdue/missed counts. Allowed: vague re-entry phrasing, non-calendar relative words (`today`, `next session`), durations (`~10 min`), `MM:SS` timers (`allowCountdownTimers: true`), localized volume/session counts, and internal timestamps/schedule params that never render.
- **Anti-shame & tone:** No punitive/urgency terms (`failed`, `missed`, `stalled`, `overdue`, `broken`, `guilt` outside approved Launch first-set/battery copy). Scope `RECOVERY_COPY_POLICY.bannedToneTerms` checks to recovery surfaces rather than the whole Launch screen.
- **Hidden stall counter:** Never render `1/3`, `2/3`, `Try 2 of 3`, or shortfall/bump nudges anywhere (`PROGRESSION_POLICY.hiddenStallCounterPattern`).
- **Deload rounding wording:** Must use inventory-rounded phrasing (`PROGRESSION_POLICY.deloadRoundingPhrase`); retired fixed `nearest 2.5 kg` wording must never appear.
- **Station Shift (`STATION_SHIFT_POLICY`):** No rack-hardware terms (J-cup, rack pin, hook, safety, catch arm); no `Keep`/`Adjust` reuse in Separate station mode; no bench wording on Squat ↔ Overhead press or Overhead press → Deadlift.
- **Selection checkmarks:** No checkmarks on single-select (Option A) controls, battery helper lines, or Settings switches. Checkmarks are restricted to Runway multi-select checklist chips (`CHECKMARK`) and the Screen 5 affirmation banner prefix.
- **Retired artifacts:** Retired copy (e.g., Governor/Safe Bonus strings, `Keep the ... on the bar`, old rest snacks, `View full overview`, old re-entry phrases) is tracked solely inside `*_POLICY` / `.legacy` guards in `src/copy/`.