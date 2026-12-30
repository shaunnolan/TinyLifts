# Screen-by-Screen Behavior & Navigation

Behavior, state flow, footer CTA order, sheet interactions, and hardware-back rules for every Tiny Lifts surface. Visual tokens live in `docs/design/design-system.md`; component anatomy lives in `docs/design/components.md`; exact copy strings live in `src/copy/`.

## Global Android BackHandler (`app/index.tsx`)

`resolveSessionBackDecision({ phase, completedSets })` drives hardware back:

| Phase / condition | Back behavior |
| :--- | :--- |
| `launch` | Default OS back behavior (`return false`). |
| `active` with `0` completed sets | Closes Pause sheet if open, calls `discardActiveSession()`, returns to Launch. |
| `active` (`>= 1` set), `breather`, `rest`, `stationShift`, `batteryChoice` | Opens `PauseWorkoutSheet`; pressing Back while the sheet is open behaves as **Keep lifting** (closes sheet). |
| `banked` (Screen 5) | Defers to `SessionCompleteScreen` so an open quick-note keyboard dismisses before matching Done/close. |

## Screen 1 — Launch & energy triage (`app/index.tsx`)

**Main scroll order:**
1. Top header row (`launch-header-top-row`): `BrandWordmark` + `launch-greeting` on the left; `SettingsEntryButton` on the right (no audio toggle).
2. `ReentryCard` (conditional: tiered shame-free ease-back; dismissed per session key).
3. `UnfinishedWorkoutCard` (conditional: saved session `>= 24h` old or left via **Save & leave**).
4. `RunwayChecklist` (2-Minute Runway multi-select chips).
5. `BatterySelector` (`full` / `half` / `low` — scales work-set volume only).
6. First-Set Contract card (`launch-first-set-card`):
   - Header (`launch-first-set-header`): `launch-first-set-title` (`formatFirstSetCardTitle`) + `WorkoutPill`.
   - Tabular `display-1` target (`formatRepsWeight`).
   - `BarbellSleeve` (`launch-barbell-sleeve`) when `firstSet.platesPerSide.length > 0`, otherwise `EmptyBarSleeve`.
   - Contract helper copy (`ACTIVE_SET_COPY.firstSetContract`).

**Pinned footer order (top → bottom):**
1. `launch-today-overview-link` (`TODAY_WORKOUT_COPY.linkLabel`; opens read-only `TodayWorkoutSheet`, returns focus to the link ref on close best-effort). *(Note: currently `minHeight: 44`; align to `48` if enforcing `touchTargets.min`.)*
2. `start-empty-bar-button` (`PrimaryButton`, calls `startEmptyBar`).

## Screen 2 — Active Set (`ActiveSetScreen` in `app/index.tsx`)

**Resets:** `showRepGrid` and `adjustSheetOpen` reset to `false` whenever `currentSet?.key` or `currentSet?.liftId` changes.

**Empty fallback (`!currentSet`):** Flush-left `StatusPill` (`formatProgramWorkoutPill`), selected `SurfaceCard` (`readyTitle` / `readyBody`), footer `bank-workout-button`.

**Normal main order:**
1. Top row (`active-set-top-row`): flush-left `StatusPill` with `formatProgramWorkoutPill(plan.programName, workoutId)` (e.g., `StrongLifts 5×5 • Workout A`).
2. `empty-bar-primer-cue` (above the card, only when `role === 'warmup'`, `ordinal === 1`, and `shouldShowEmptyBarPrimerCue` is `true`).
3. Active Set card (`active-set-card`):
   - `StatusPill` (`active-set-status-pill`, `tone: 'warmup' | 'work'`, `formatSetRoleLabel`).
   - Heading row: lift name (`h2`) + `AdjustWeightTrigger` (**work sets only**).
   - Tabular `display-1` (`formatRepsWeight`). No helper line on work sets.
   - `warmup-set-cue` (**warm-up sets only**).
   - `BarbellSleeve` (`active-barbell-sleeve`, `showNote={false}`, `caption={activeSetRoundedNote}`) or `EmptyBarSleeve` (`caption={activeSetRoundedNote}`), wrapping `PlateChangeStrip`. Renders `EmptyBarSleeve` when `targetPlatesPerSideKg` is empty and either `clearBar` is true or `loadedPlatesPerSideKg` is empty with `currentWeightKg <= barWeightKg`.

**Pinned footer order (top → bottom):**
1. `bank-today-button` — calls `bankSession()` if `completedSets.length > 0`, else `resetToLaunch()`.
2. `hit-fewer-reps-button` (**work sets with `reps > 1` only**, `accessibilityState.expanded`).
3. `NeutralRepGrid` (rendered when `!isWarmupSet && showRepGrid`).
4. `done-reps-button` (`PrimaryButton`, `formatDoneButtonLabel`).

**Work-set `Adjust` sheet:** Mounted only when `!isWarmupSet` (`WeightAdjustSheet`, `mode="single"`). Applying closes `showRepGrid`, calls `applyWeightAdjustments({ [liftId]: weightKg })`, and closes the sheet without mutating completed sets.

## Pre-work Breather & Exercise Transition Rest (`PreworkBreatherScreen`)

- Always runs in v1 (ADR 0002), distinguished by `isExerciseTransition`:
  - **Intra-lift breather:** `60s` between final warm-up and Work set 1; pre-commits Work set 1 plates on exit; exposes Undo.
  - **Exercise Transition Rest:** normal duration (`03:00`) between lifts after Station Shift; keeps Lift N plates on exit (no pre-commit); no Undo.
- **Layout & chrome:** Matches Screen 3's calm neutral card family (`Card Background`, `1px Border / Separator`, `12px` radius; no amber/yellow theme). Top row holds the borderless neutral context pill flush-left with no inline audio/mute toggle: `Breather • Next: {liftName}` (intra-lift) or `Rest • Next: {nextLiftName}` (transition).
- **Clock & progress:** Zero-padded `MM:SS` `display-timer` (`44px` bold `tabular-nums`, `Primary Ink`) over a quiet linear shrinking progress bar (`8px` track height, `4px` radius, `Border / Separator` track, `Primary Accent` fill).
- **Copy & target line:** Intra-lift: *"Load up now, then catch your breath."* / `Work set 1 • {reps} reps × {workingWeight} kg`. Transition: *"Switch stations or reset the bar, then take a breather."* / `Warm-up 1 • {reps} reps × {weightKg} kg` (or `Work set 1 • ...` if Lift N+1 generated 0 warm-up sets). Omit `Delta preview` label, `Next change:` prefix, and any helper line beneath strips.
- **Embedded live diff:** Shared `BarbellSleeve` + `PlateChangeStrip` (clearBar-aware; bare empty sleeve with only `Clear bar` when target is empty bar and `clearBar === true`).
- **Suppressed controls:** No T-minus 30s cue, no rest snacks, no `+30s`, no missed-rep banner, and no in-card secondary `Skip to set` button.
- **Pinned footer order (top → bottom):**
  - Intra-lift: `InlineUndoLink` (`Logged warm-up · Undo`, `breather-undo-button`) → `8–12px` gap → primary emerald CTA `Loaded — start Work set 1` (`52px`, `8px` radius, `body-lg` semibold).
  - Transition rest: primary emerald CTA `Ready — start {nextLiftName}` (no Undo link).
- **Skip / completion behavior:** CTA or silent `00:00` expiry transitions silently to Screen 2 with no audio or haptics, resetting `breatherEndsAt`/`pendingStationShift` and leaving `restEndsAt` null.

## Screen 3 — Rest Timer (`RestTimerScreen`)

- **Top row:** Borderless neutral status pill flush-left; no inline audio/mute toggle.
- **Timer card:** Drift-free wall-clock countdown (`display-timer` `44px` bold `tabular-nums`) from `restEndsAt` + quiet circular or linear shrinking progress bar.
- **Controls row (directly below countdown, `12px` gap):** Equal-width balanced horizontal row with `+30s` on the left (ceiling `7:00`, muted/disabled quietly at max; no `−30s`) and `Skip rest` on the right. Both use secondary styling (`Card Background`, `1px Border / Separator`, `Secondary Ink`, `8px` radius, `48px` min height; never emerald).
- **Undo link (below timer card, above delta preview):** Persistent centered `InlineUndoLink` (`Logged {reps} {reps === 1 ? 'rep' : 'reps'} · Undo`, `rest-undo-button`) for the full work-set rest phase.
- **Delta preview:** Unchanged straight work sets show `No plate change` (`delta-preview-instruction`, `13px`, `Secondary Ink`, left-aligned, no `Each side`/strips). Changed sets show `Next change:` wording + optional `Loading {achieved} kg instead of {requested} kg (nearest available)` caption.
- **Rest snack slot (active before T-minus 30s):** Rotating every 20s through `REST_SNACKS` (`💡 Mobility snack: 3 deep bodyweight hip hinges`, `💡 Bar check: Are collars locked?`, `💡 Focus: Where are your eyes looking on rep 1?`).
- **T-minus 30s alert banner:** Headline `Time to step up`, body *"Get positioned and lift whenever you're ready — don't wait on the timer."*, subtext *"Put down phone, set grip, find footing, and lift when braced."*
- **Transient missed-rep notice:** Shown only after a missed *work* set when ≥1 work set remains (`Card Background`, `1px Border / Separator`, `8–12px` radius, `12px` padding): `Gravity won that rep — set logged. Rest up for the next one.` / `{logged} of 5 reps logged. Same weight next time.` Cleared on expiry or `Skip rest`.

## Screen 4 — Station Shift (`StationShiftScreen`)

- **Header:** Borderless neutral context pill `Station shift • {prev} → {next}` flush-left (no inline audio/mute toggle) + title `Moving from {prev} to {next}`.
- **Environment switch:** Under quiet `Environment` caption, Option A segmented control `[ Same rack ]` | `[ Separate station ]` (`48px` min height, `8px` radius, `8px` gap, sticky preference, no checkmark).
- **Plan & steps:** Neutral bordered transition plan banner (`body-lg` semibold directive) + step cards with uniform neutral `28–32px` circular number badges and monochrome micro-labels (`− Unload`, `↕ Adjust`, `Keep`, `Setup`, `+ Load`). Same-rack vs separate-station branches follow `domain-rules.md` §7 (no rack-pin or hardware notes).
- **`Next:` summary card:** Targets Lift N+1's actual first set (`Empty bar`, `Warm-up 1`, or `Work set 1`) at `achievedWeightKg`, with `Bar is empty ({bar} kg) and ready.` for empty-bar targets and quiet nearest-available caption when rounded.
- **Pinned footer order (top → bottom):** `InlineUndoLink` (`Logged {reps} rep(s) · Undo`, `station-shift-undo-button`) → `8–12px` gap → primary emerald CTA `Continue to {nextLiftName}` (`52px` height).
- **Transition:** Tapping Continue clears `pendingStationShift` and `lastSetUndo` and opens the normal-duration Exercise Transition Rest Card without pre-committing Lift N+1 plates.

## Reduced-battery choice (`BatteryChoiceScreen`)

- **Shown after a reduced-battery (`half`/`low`) final planned set:** **Finish & bank** (`banked`, calls `finishReducedSession()`) or **Keep going** (calls `keepGoing()`, sets `sessionExtended: true`, returns to `active` retaining the chosen maintenance battery mode).
- **Layout:** Shared `ScreenContainer` with borderless neutral `StatusPill` (`battery-choice-context-pill`, `formatProgramWorkoutPill`, no audio toggle) above one neutral `SurfaceCard` (`battery-choice-card`, `12px` radius, `14px` padding, `10px` stack gap) holding:
  - `h2` bold title `REDUCED_SESSION_CHOICE_COPY.title` (`"Reduced session complete."`, `battery-choice-title`)
  - `body-md` `Secondary Ink` body from `formatReducedSessionChoiceBody(battery)` (`battery-choice-body`)
  - Quiet `MaintenanceCue` (`battery-choice-maintenance-cue`) for `half`/`low`
- **Pinned footer (`battery-choice-actions`, `8px` gap, top → bottom):**
  - Neutral outline `Keep going` (`REDUCED_SESSION_CHOICE_COPY.keepGoingCta`, `battery-choice-keep-going-button`, `keepGoingAccessibilityLabel`)
  - Primary emerald `Finish & bank` (`REDUCED_SESSION_CHOICE_COPY.finishCta`, `battery-choice-finish-button`, `finishAccessibilityLabel`, `52px` height)

## Screen 5 — Session Complete & Lifetime Vault (`SessionCompleteScreen`)

- Calls idempotent `ensureSessionCommitted()` on mount; hardware back dismisses quick-note keyboard first (`EffortLogger.onNoteFocusChange` + `Keyboard` events + `Keyboard.dismiss()`) before returning to Launch via `completeSessionAndReturnToLaunch()`.
- No Governor / Safe Bonus card (ADR 0001), no confetti icon, no 14-day rolling momentum bar, no audio toggle/gear in header, no Undo link, no Pause sheet.
- **Layout order (top → bottom):**
  1. Borderless neutral session context pill alone (e.g., `Low Battery session • Workout A`).
  2. Title: `Workout banked.` (`h1`, `28px` ExtraBold, no subtitle).
  3. Single affirmation banner (`selectedTint` fill, `1px` `#A7F3D0` light / `selectedBorder` dark, `8px` radius, `10px 14px` padding, checkmark prefix): committed quote from the 12-quote `DOPAMINE_SNACKS` pool, OR replaced in-banner when a *work* set fell short (`Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover.`).
  4. **Card 1 — `Today's workout`:** Upper two-column section (left: medallion + `NEW PR` / `TOP LIFT` / `WARM-UP` pill; right: work-set-only lift rows with inline `PR` pills or `TOP LIFT` weight-only emerald tint, or warm-up-only summary), `1px` divider, centered `+{formatted} kg` (`formatVolumeDeltaKg`) over `Volume today` / `Volume today · incl. warm-ups`.
  5. **Card 2 — `Lifetime vault`:** Hollow outline padlock + `Lifetime vault`, 50/50 split separated by `1px` vertical divider (left `{formatted} kg` / `Total volume`; right `{count}` / `Session` or `Sessions`).
  6. **Forward Momentum Bridge:** Compact neutral card (`#F8FAFC` / `#1B232C`, `1px` border, `8px` radius, `10px 12px` padding) with muted bookmark icon, Line 1 `Next up: {nextWorkout} • {nextLift} — {bookmarkLabel} ({reps} × {fmtKg(weightKg)} kg)` (non-wrapping weight segment; driven by `getFirstSetPreview()`), Line 2 `Your spot is saved.`.
  7. **Reflection (optional 2-tap logging):** `How did it feel today?`, Option A chips `Easy` | `Solid` | `Grind` (default `null`, no prior-session echo), `Quick note (optional)...` (`44px` height). Auto-saves on change and before close.
  8. **Deload notice card(s) (separate, conditional):** One neutral `SurfaceCard` per pending `'deload_triggered'` lift (`deload-message-{liftId}`) with `DELOAD_NOTICE_COPY.caption` (`deload-caption-{liftId}`), `formatDeloadNotice(deload.newWeightKg)` (`deload-notice-{liftId}` — explains 3 consecutive full shortfalls, 10% drop rounded down to the nearest loadable weight, and new target), and `formatDeloadWeightChange(liftName, previousWeightKg, newWeightKg)` (`deload-weight-change-{liftId}`). Floor deloads (`20 → 20`) still render. *(Exact slot relative to Reflection vs Forward Momentum Bridge: verify in `SessionCompleteScreen.tsx`.)*
  9. **Primary CTA (pinned bottom footer):** `Done` (`52px` solid emerald `#10B981`, `8px` radius, white ExtraBold `16px`).
<!-- VERIFY: SessionCompleteScreen.tsx and src/copy/sessionCompleteCopy.ts were not attached — confirm exact deload-card slot order, copy key names, and that the primary CTA is 'Done' (as both plan/styleguide docs state) rather than the earlier 'BANK WORKOUT & CLOSE' label. -->

## Supporting sheets & Settings routes

- **Settings — Root (`app/settings/index.tsx`):** Fixed section order:
  1. `Appearance` — `Light | Dark | System` (default `System`, Option A, no checkmarks).
  2. `Feedback` — `Sound & haptics | Tactile only` (default `Sound & haptics`, sole audio control app-wide, Option A).
  3. `Equipment & plates` — tappable nav row with right chevron and live one-line summary:
     - `Commercial gym · {fmtKg(barWeightKg)} kg bar · down to {smallestActive} kg` (default `down to 1.25 kg`)
     - `Commercial gym · {fmtKg(barWeightKg)} kg bar · bar only`
     - `Home rack · {fmtKg(barWeightKg)} kg bar · {fmtKg(maxLoadKg)} kg max` (default `97.5 kg max`)
  4. `Gentle reminders` — subtitle `Tied to your routine. Zero pressure, no counts.`, one non-collapsible card (`16px` radius) with 3 switch rows:
     - `Heading home?` / `A quiet question on the way home.` (`gentle-reminder-heading-home`)
     - `Sneakers on?` / `A gentle nudge before the day starts.` (`gentle-reminder-sneakers-on`)
     - `Gentle check-in` / `A friendly hello after a few days off. No catch-up needed.` (`gentle-reminder-gentle-check-in`)
  5. **Reset local data** (only when `isResetLocalDataEnabled()` / `EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA` is true; defaults enabled in testing) — quiet neutral row opening confirmation sheet titled `Reset local data?` with body `Clears saved workouts, weights, equipment, and settings on this device. This can't be undone.`, primary emerald `Cancel` first, destructive outline `#EF4444` `Reset data` second. Confirming cancels notifications, flushes queues, calls `multiRemove` on the 8 app-owned v1 AsyncStorage keys (never `AsyncStorage.clear()`), resets in-memory stores to defaults, refreshes the widget, and routes back to Launch via `onResetComplete`. Double-taps/closes disabled while running.
  6. Bottom caption: `Progress is saved on this device.`
- **Settings — Equipment & plates:** Three fixed cards (Cards 1 & 2 keep identical vertical positions across environments): `Environment` (`Commercial gym | Home rack`), `Bar weight` (`20 kg | 15 kg | 10 kg | Custom` with decimal input row, valid `> 0` and `<= 50 kg` rounded to `0.01 kg`, invalid-blur note `Enter 0.5–50 kg`), `Available plates` (Commercial 2×4 mini plate tiles `[25, 20, 15, 10, 5, 2.5, 1.25, 0.5]` vs Home rack 8 pair rows `0–20` + live `Max bar load` strip).
- **Sheets:**
  - `TodayWorkoutSheet` — read-only modal for current scheduled workout + selected battery (`StrongLifts 5×5` / `StrongLifts 5×5 adjusted for today.`, `MaintenanceCue` on Half/Low, `Workout A`/`B` card with exception-only sub-lines `Stays 1 × 5`, `Empty bar`, nearest-available rounding; no next workout or dates), read-only note, neutral outline `Close` footer.
  - `PauseWorkoutSheet` — `Pause workout?` with primary emerald `Keep lifting`, neutral outline `Save & leave`, quiet destructive text `Discard workout`. Confirm step replaces title with `Discard this workout?` and actions with neutral outline `Keep lifting` + quiet destructive text `Discard` (no emerald). Backdrop/Escape/`onRequestClose` behave as `Keep lifting`.
  - `WeightAdjustSheet` — multi-lift (`Pick your weights`, `Steps match your available plates.`, `Workout A`/`B` groups, emerald `Save weights` + `Cancel`) and single-lift (`{exerciseName}`, `Adjust working weight`, live settled sleeve preview, `Updates this set and remaining sets today.`, emerald `Apply weight` + `Cancel`).
- **Home-screen widget (`modules/tiny-lifts-widget/`):** Compact `2×2` or `4×1` card showing `TINY LIFTS`, immediate next action, and `Start`. Launch/banked uses `getFirstSetPreview()` (e.g., `Next: Squat — Empty Bar (5 reps × 20 kg)`, `Next: Squat — 30 kg (5 reps)`, `Next: Squat — 70 kg (5 reps)`); in-progress (`active`/`breather`/`rest`/`stationShift`/`batteryChoice`) follows the current planned next set from `liftWeights` (including Lift 2/3 first warm-up, empty-bar work set, extended keep-going sets, or transition-rest upcoming set). Deep links (`app/session/start.tsx`, `tinylifts://`) start from Launch/banked and preserve in-progress sessions instead of restarting them.