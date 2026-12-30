# Domain Rules & Pure Logic

Canonical rules, formulas, defaults, and thresholds for Tiny Lifts. Code owners are listed under each section so rules and implementation stay synced.

## 1. Equipment & bar configuration (`src/settings/settings.ts`)

- **Defaults (`DEFAULT_APP_SETTINGS`):**
  - `theme`: `'system'` (`'light' | 'dark' | 'system'`)
  - `feedback`: `'sound_and_haptics'` (`'sound_and_haptics' | 'tactile_only'`, mapped to `'sound-and-haptics'` / `'haptics-only'`)
  - `equipment.environment`: `'commercial'` (`'commercial' | 'home'`)
  - `equipment.barWeightPreset`: `'20'` (`'20' | '15' | '10' | 'custom'`), `barWeightKg`: `20`, `customBarWeightKg`: `20`
- **Canonical plate sizes (`PLATE_SIZES_KG`):** `25, 20, 15, 10, 5, 2.5, 1.25, 0.5` kg (descending).
- **Default commercial plates:** `[25, 20, 15, 10, 5, 2.5, 1.25]` (`0.5 kg` off by default). `maxLoadKg` is `null`.
- **Default home plate pairs:** `{ 25: 0, 20: 1, 15: 0, 10: 1, 5: 1, 2.5: 1, 1.25: 1, 0.5: 0 }` (max load with a `20 kg` bar = `97.5 kg`).
- **Home pair limit:** Clamped to integer `[0, 20]` (`MAX_HOME_PLATE_PAIRS = 20`) per plate size.
- **Custom bar validation:** `CUSTOM_BAR_WEIGHT_MAX_KG = 50`. Valid values satisfy `Number.isFinite(v) && v > 0 && v <= 50`. Input parsing accepts `.` or `,` decimal separators, rounds to 2 decimal places (`roundCustomBarWeightKg`), and `clampCustomBarWeightKg` bounds finite values to `[0.01, 50]`.
  - *Action item:* Sync `CUSTOM_WEIGHT_VALIDATION_NOTE` in `src/copy/settingsCopy.ts` if it still reads `Enter 0.5–50 kg`.

## 2. Program baseline & battery matrix (`src/program/strongLiftsBaseline.ts`)

- **Workout order (`stronglifts-5x5`):**
  - Workout A: `squat`, `bench-press`, `barbell-row`
  - Workout B: `squat`, `overhead-press`, `deadlift`
- **Day-one working weight:** `roundPlateWeight(emptyBarWeightKg + startingWeightOffsetKg)`.
- **Progression parameters:** `stallLimit = 3`, `deloadFactor = 0.9` (−10%), `maintenanceBatteryModes = ['half', 'low']`.

| Lift | Day-1 offset | Full (`full`) | Half (`half`) | Low (`low`) |
| :--- | :--- | :--- | :--- | :--- |
| Squat | `+0 kg` | `5×5`, `+2.5 kg` | `3×5`, hold (`0`) | `1×5`, hold (`0`) |
| Bench press | `+0 kg` | `5×5`, `+2.5 kg` | `3×5`, hold (`0`) | `1×5`, hold (`0`) |
| Overhead press | `+0 kg` | `5×5`, `+2.5 kg` | `3×5`, hold (`0`) | `1×5`, hold (`0`) |
| Barbell row | `+10 kg` | `5×5`, `+2.5 kg` | `3×5`, hold (`0`) | `1×5`, hold (`0`) |
| Deadlift | `+20 kg` | `1×5`, `+5 kg` `< 100 kg` / `+2.5 kg` `>= 100 kg` | `1×5`, hold (`0`) | `1×5`, hold (`0`) |

- **Non-StrongLifts fallback (`getCompleteLiftIncrementKg`):** Reduced battery always returns `0`; full complete returns Deadlift threshold (`+5 kg` `< 100 kg`, `+2.5 kg` `>= 100 kg`) or `+2.5 kg` for other lifts.

## 3. Warm-up ramp generation (`src/program/warmup.ts`)

- **Battery-independent:** Energy triage scales work-set volume only, never warm-up sets.
- **Empty ramp condition:** If `workingWeightKg <= barWeightKg + 1e-9`, returns `[]`.
- **4-step template:**
  - Percentages (`WARMUP_RAMP_PERCENTAGES`): `[0.4, 0.55, 0.7, 0.85]`
  - Reps (`WARMUP_RAMP_REPS`): `[5, 5, 3, 2]`
  - Added-weight rounding: `addedKg = max(0, workingWeightKg * pct - barWeightKg)`, rounded half-up (with `1e-9` epsilon) to `5 kg` steps (`2.5 kg` per side).
  - Steps `>= workingWeightKg` are dropped; duplicate weights collapse, keeping the **earlier, higher-rep** step.
- **Plate snapping:** Snaps each step to the nearest loadable weight strictly below `workingWeightKg` using plates `>= 2.5 kg` (avoiding `1.25 kg` / `0.5 kg` change plates). Falls back to micro-plates only if a non-bar step collapses to the bar and fractional plates are in inventory. Re-deduplicates after snapping (keeping earlier, higher-rep step). If all snapped steps equal the bar and `workingWeightKg` is exactly loadable, returns `[]`.
- **Worked example (`60 kg` work weight, `20 kg` bar, default commercial plates):** `25 kg × 5`, `35 kg × 5`, `40 kg × 3`, `50 kg × 2`.
- **Optional empty-bar primer cue (`shouldShowEmptyBarPrimerCue`):** Shown only on warm-up ordinal `1` when `warmups.length > 0`, `warmups[0].weightKg >= barWeightKg + 10`, and the lift is not `deadlift` (case/punctuation-normalized).

## 4. Plate solver & inventory rounding (`src/solver/plateSolver.ts`)

- **Constants & interim defaults:** `DEFAULT_BAR_WEIGHT_KG = 20`, `EPSILON = 1e-9`, `INFINITE_COINS = 1_000_000_000`, `MAX_GENERAL_SCALED_SUM = 100_000`. When neither `availablePlatesKg` nor `platePairLimits` is supplied, `resolvePlateInventory` falls back to `DEFAULT_AVAILABLE_PLATES_KG = [20, 15, 10, 5, 2.5, 1.25]` with `DEFAULT_PLATE_PAIR_LIMITS = { 20: Infinity, 15: 1, 10: 1, 5: 1, 2.5: 1, 1.25: 1 }`. (Settings-driven callers pass explicit Commercial or Home rack inventory, which includes `25 kg` and optional `0.5 kg`.)
- **Inventory resolution (`resolvePlateInventory`):**
  - If `platePairLimits` is `undefined`, returns deduplicated sanitized `availablePlatesKg` (finite `> 0`, rounded via `roundPlateWeight`) with unbounded pairs (`platePairLimits: undefined`).
  - If `platePairLimits` is supplied, filters candidate weights (from `availablePlatesKg`, or positive finite keys of `platePairLimits`) to `normalizePlateLimit > 0` (`Infinity` kept, finite positive values floored with `Math.floor`), sorted descending.
- **Exact coin-change DP (`findNearestPlateCombination`):**
  - Converts rounded per-side weights to integer units via `Math.round(roundPlateWeight(weightKg) * WEIGHT_PRECISION)` scaled by the GCD of available denominations.
  - Uses `addUnlimitedCoin` for unbounded denominations and monotone-queue DP (`addBoundedCoin`, `O(maxSum)` per denomination) for bounded denominations.
  - Fast path `findNearestLargeUnlimitedBase` triggers when `coins[0].limit === Infinity && maxSumScaled > MAX_GENERAL_SCALED_SUM`, building a suffix DP table over `maxRemainder = (baseUnits - 1) * (baseUnits - 1)`.
  - Tie-breaking prefers minimum `|sumUnits - targetUnits|`, then lower total weight, then fewer plates, then lexicographically heaviest inside-to-outside stack (`reconstructStack` tries `maxTake` descending; large-target fast path prefers higher `baseCount`).
- **Exact LIFO swap rule (`diffPlateStacks`):**
  - `normalizeStack` preserves physical inner → outer order (never re-sorts kept plates), filtering finite `> 0` and rounding via `roundPlateWeight`.
  - Finds the longest shared prefix using `Math.abs(current[i] - target[i]) < EPSILON`.
  - `toRemove = current.slice(sharedCount).reverse()` (LIFO, outermost first); `toAdd = target.slice(sharedCount)` (innermost first).
- **`warmup` vs `workset` mode (`solvePlateLoading`, alias `solveLifoPlateLoading`):**
  - `mode` defaults to `'workset'`, which always rebuilds a clean heaviest-inside stack from `findNearestPlateCombination(requestedSideWeight, coins)`.
  - `'warmup'` computes `desiredAddition = max(0, roundPlateWeight(requestedSideWeight - currentSideWeight))`, solves `additive`, builds `additiveStack = [...currentStack, ...additive.platesKg]`, and keeps the additive stack instead of rebuilding clean only when all three hold:
    1. `plateLimits === undefined || stackRespectsPlateLimits(additiveStack, plateLimits)`
    2. `plateLimits === undefined || additiveStack.length <= clean.platesKg.length`
    3. `additiveDistance <= cleanDistance + EPSILON`
  - Sets `rounded = Math.abs(achievedWeightKg - requestedWeightKg) > EPSILON`; generates `note = rounded ? formatRoundedWeightNote(achievedWeightKg, requestedWeightKg) : null` and `instruction = formatSolverInstruction(delta, addPerSideKg, removePerSideKg)`.
- **`clearBar` trigger (`getPlateChange`):**
  - Calls `diffPlateStacks(prevPlatesPerSide, nextPlatesPerSide)` and returns `{ unchangedCount, remove, add, clearBar }`.
  - `clearBar = prevPlatesPerSide.length >= 4 && unchangedCount === 0` — always `false` when `prevPlatesPerSide` is empty (note: checks raw input `prevPlatesPerSide.length` rather than the normalized stack). `remove` and `add` always retain the full LIFO diff for callers and accessibility.
- **`roundDownToLoadable(targetWeightKg, emptyBarWeightKg, inventory?)` boundary rules:**
  - `barWeightKg` uses `roundPlateWeight(emptyBarWeightKg)` if finite and `> 0`, otherwise falls back to `DEFAULT_BAR_WEIGHT_KG` (`20`). (By contrast, `findNearestLoadableWeightKg` and `solvePlateLoading` check only `Number.isFinite` on `barWeightKg`.)
  - Non-finite `targetWeightKg`, `roundedTargetKg <= barWeightKg + EPSILON`, `(roundedTargetKg - barWeightKg) / 2 <= 0`, or empty `availablePlatesKg` all return `barWeightKg`.
  - Delegates to `findNearestLoadableWeightKg` with exclusive bound `belowWeightKg: roundedTargetKg + 1e-9` so exact boundaries stay reachable without IEEE-754 drift (e.g., `60 × 0.9 = 54` with `1.25 kg` plates → `52.5`).
  - If the achieved load is `<= barWeightKg + EPSILON` or `> roundedTargetKg + 1e-9`, returns `barWeightKg`; otherwise returns `roundPlateWeight(achievedWeightKg)`.

## 5. Progression, stall counts & deloads (`src/program/progression.ts`)

- Reduced battery (`half` / `low`) holds target weight and pauses the stall counter (`maintenanceBatteryModes`).
- Three consecutive full-battery shortfalls (`stallLimit: 3`) trigger a deload (`deloadFactor: 0.9`, inventory-rounded via `roundDownToLoadable`—never hardcoded `nearest 2.5 kg` wording).
- Adjusting a lift's target weight (`applyWeightAdjustments`) or applying a tiered re-entry ease-back resets `stallCounts` only for lifts whose effective target changed; no-op saves preserve the streak.
- **Battery / extended-session progression matrix (`evaluateLiftProgression`, branches strictly on `batteryMode`):**

| Mode | Result | Next target weight | `stallCount` | Logged `outcome` |
| :--- | :--- | :--- | :--- | :--- |
| `full` | Complete | Advance (`+2.5 kg` standard; Deadlift `currentWeight < 100 ? 5 : 2.5 kg`) | Reset to `0` | `'complete'` |
| `full` | Shortfall (1st / 2nd consecutive) | Hold | `+1` | `'shortfall'` |
| `full` | Shortfall (3rd consecutive, `stallLimit: 3`) | `roundDownToLoadable(currentWeight × 0.9, emptyBarWeight, inventory)`, floored at bar weight | Reset to `0` (even on floor deload, e.g. `20 → 20`) | `'deload_triggered'` |
| `half` | Complete | Hold (maintenance) | Pause unchanged | `'complete'` |
| `half` | Shortfall | Hold (maintenance) | Pause unchanged | `'shortfall'` |
| `low` | Complete | Hold (maintenance) | Pause unchanged | `'complete'` |
| `low` | Shortfall | Hold (maintenance) | Pause unchanged | `'shortfall'` |

- **Extended reduced sessions (`sessionExtended: true`):** Clicking `Keep going` on `BatteryChoiceScreen` extends the plan to the remaining full-workout sets, but keeps the chosen `half`/`low` `batteryMode` as the progression/logging mode (weight holds, stall counter pauses).
- **Partial-session & missed-rep behavior:** Warm-up sets never trigger missed-rep state or stall counts. On early exit (`Bank today & head home` with ≥1 set), lifts with no completed work sets leave working weights unchanged and do not touch `stallCount`; lifts with ≥1 but fewer than prescribed work sets are incomplete and log `'shortfall'` (still governed by `batteryMode`, so `half`/`low` pause `stallCount`).
- **Per-lift logs (`liftLogs`):** `{ liftId, batteryMode, targetWeight, prescribedSets, completedReps, outcome }`, where `completedReps` is the lossless per-set work-rep array in ordinal order. Legacy records missing `liftLogs`, `batteryMode`, `outcome`, or `stallCounts` hydrate safely.
- **`pendingDeloads` lifecycle:** Populated when a lift logs `'deload_triggered'` and rendered on Screen 5 as one plain neutral notice card per entry (including bar-floor deloads).
<!-- VERIFY: src/program/progression.ts was not attached — confirm exact pendingDeloads clearing/persistence rules and any helper signature differences. -->

## 6. Shame-free re-entry (`src/program/reentry.ts`, `src/program/reentryLifts.ts`)

- **Fixed 3-tier ladder (`getReentryTier`):**
  - `14–27` days: tier `'couple-of-weeks'`, `dropPct = 0.10`, headline `Been a couple of weeks`, pill `−10%`, CTA `Ease back in (−10%)`.
  - `28–59` days: tier `'little-while'`, `dropPct = 0.20`, headline `Been a little while`, pill `−20%`, CTA `Ease back in (−20%)`.
  - `60+` days: tier `'fresh-start'`, `dropPct = 0.30`, headline `Welcome back — fresh start`, pill `−30%`, CTA `Ease back in (−30%)`.
- **Weight suggestion (`getReentryWeightKg`):** `roundDownToLoadable(currentWeightKg × (1 − dropPct), barWeightKg, inventory)` (multipliers `0.9` / `0.8` / `0.7`), floored at `barWeightKg`; returns `barWeightKg` when `currentWeightKg <= barWeightKg` or no plate combination fits. Re-evaluated live on bar weight, Plate Profile, or `liftWeights` changes.
- **Hidden conditions (returns `null`, renders zero wrapper/gap):** `< 14` days, `0` banked sessions, future/invalid `bankedAt`, matching `dismissedReentryForSessionId === getReentrySessionKey(lastSession)`, or when no unique lift in the active program's Workout A/B list resolves to `suggestedWeightKg < currentWeightKg` (e.g., all lifts at the bar).
- **Session-key dismissal:** `getReentrySessionKey(lastSession)` prefers non-empty trimmed `lastSession.id`, else falls back to `String(lastSession.completedAt ?? lastSession.bankedAt)`. Persisted under `tiny-lifts/reentry-dismissal/v1` as `{ "dismissedReentryForSessionId": "<key>" }`. All three actions (`Ease back in`, `Keep current weights`, multi-lift `Save weights`) immediately set and persist the dismissal (never clear it); only a newly banked session produces a new key. `Keep current weights` includes an inline `Undo` link during the `~2500ms` confirmation card that clears the timer and resets `dismissedReentryForSessionId = null`. Never display exact elapsed day counts anywhere in UI copy.
<!-- VERIFY: src/program/reentry.ts and reentryLifts.ts were not attached — confirm exact gapDays rounding/flooring and any internal helper signatures. -->

## 7. Station Shift & timers (`src/program/stationShift.ts`, `src/rest/`, `src/breather/`)

- **Pre-work breather (always on):** Fixed `60s` intra-lift breather between the final warm-up and Work set 1 whenever a lift generates at least one warm-up set (see ADR 0002; no Settings toggle, legacy pref ignored).
- **Exercise Transition Rest Card (always on):** Normal-duration rest (`03:00` / `180s`) between Lift N and Lift N+1 after Station Shift.
- **Rest timer defaults & thresholds:**
  - Default work-set rest duration: `03:00` (`180s`).
  - `+30s` step up to a soft ceiling of `7:00` (`420s`, disabled quietly at max; plan §2.F notes `5:00` as an optional editorial tuning aside). No `−30s` button.
  - T-minus `30s` (`30_000 ms`) threshold: schedules local cue via `expo-notifications` (`tinylifts-rest-single-cue`) solely on Screen 3 work-set rest when remaining time is strictly `> 30_000 ms` and not already fired/scheduled. Re-arm rule on `+30s`: once fired, small bumps keep it spent; re-arms only when remaining time is pushed strictly past `1:00` (`60_000 ms`).
  - Android T-minus 30s channel omits `sound` when audio cues are enabled (system default — never `'default'`) and sets `sound: null` when muted.
  - Cancelled immediately on `Skip rest`, expiry, `Undo`, `Save & leave`, `Discard workout`, `Bank today & head home`, reset, or reaching Screen 5 (not on backgrounding/screen lock).
- **Drift-free countdowns:** Displayed remaining time strictly computes `Math.max(0, endMs - Date.now())`, resynced on `AppState` active. `0:00` is strictly silent (no audio, haptic, or notification).
- **Live countdown notification:** Silent Android chronometer via local Expo module `modules/tiny-lifts-countdown` (`TinyLiftsCountdown`), channel `tiny-lifts-active-rest-timer` (`Active rest timer`), ID `tinylifts-active-rest-countdown` / native `1701`. Mirrors all three active timers (`rest`, intra-lift `breather`, transition `breather`) with zero JS polling and silent expiry cancellation at `endsAt`. See ADR 0003.
- **Station Shift transition rules (T1A–T4A / E1A):**
  - **E1A (No rack hardware):** Omit rack-pin steps, pin numbers, J-cup/hook/safety/catch-arm notes everywhere.
  - **T4A (Target = Lift N+1 actual first set):** Targets `Warm-up 1` if warm-ups exist, else `Work set 1`, at solver `achievedWeightKg` (`fmtKg`; quiet nearest-available caption if rounded). `oldPlates` outer-to-inner (LIFO); `newPlates` inner-to-outer; every plate list includes `per side` (or `per side on ground bar`). Sentence case prose; capitalized headings/`Next:`/CTA; true Unicode minus `−`.
  - **T3A (Empty source / target):** Empty source always prints an explicit already-empty line (never `slide off  per side`). Empty target (`newPlates.length === 0`) omits the final `+ Load` step.
  - **Rack → Rack (`Squat → Bench press` / `Squat → Overhead press`):**
    - `Same rack`:
      - Both empty → `Set up {next} with the empty bar.` (`Bar is already empty ({bar} kg).` + rack setup)
      - Empty → loaded → `Adjust plates for {next}.` (`Bar is already empty ({bar} kg).`, rack setup, `+ Load` `Add {newPlates} per side · {achieved} kg for {next}`)
      - Loaded → empty → `Drop weight down: Strip bar to empty` (`− Unload` `Remove all plates: slide off {oldPlates} per side · return plates to tree`, rack setup)
      - Loaded → loaded exact match → `Keep plates loaded — weight matches next target.` (`Keep` `Keep {newPlates} per side · {achieved} kg for {next}`, rack setup)
      - Loaded → loaded partial overlap (`unchangedCount > 0`) → `Adjust plates for {next}.` (`↕ Adjust` `Adjust plates: {lifoDeltaPerSide} · {achieved} kg for {next}`, rack setup)
      - Loaded → loaded zero overlap (`unchangedCount === 0`) → `Drop weight down: Remove heavy plates for {next}` when `achieved < prevAchieved`, else `Adjust plates for {next}.` (`− Unload` all plates, rack setup, `+ Load` new plates)
      - Rack setup line: `Roll flat bench into rack` (Bench) or `Clear standing space inside rack` (OHP).
    - `Separate station` (**T2A**): never reuses plates; never emits `Keep plates loaded`, `Adjust plates`, `Keep`, or `↕ Adjust`. Directives: both empty `Set up {next} with the empty bar.`; target empty / source loaded `Move to {bench | press} station · empty bar target.`; target loaded / source empty `Move to {bench | press} station for {next}.`; both loaded `Unload and move to {bench | press} station.` Steps: `− Unload` `{sourceBar}: slide off {oldPlates} per side · leave station tidy` (or `{SourceBar} is already empty ({bar} kg) · leave station tidy`), `Setup` `Move to bench station` / `Move to press station`, optional `+ Load`. `{sourceBar}` is `squat bar`, `bench bar`, or `press bar`.
  - **Floor / Platform (`Bench press → Barbell row` / `Overhead press → Deadlift`, T1A):** Directive `Transition to ground platform.` in both modes; copy generalized to `{next}`. `Same rack`: unload/already-empty rack bar → `Clear flat bench from rack` **only** when leaving Bench press → `Move to floor platform by your rack for {next} · set up ground bar` → optional `+ Load` `Add {newPlates} per side on ground bar · {achieved} kg for {next}`. `Separate station`: unload/already-empty `{sourceBar}` → `Move to floor platform for {next} · set up ground bar` (no bench clear) → optional `+ Load`.
  - **Negative guards:** Transitions between Squat and OHP (and OHP → Deadlift) never mention a bench.
<!-- VERIFY: src/rest/ and src/program/stationShift.ts were not attached — confirm exact exported constant/helper names. -->

## 8. Notifications (`src/notifications/notificationCopy.ts`, `src/notifications/notificationPreferences.ts`)

- **Transition anchors (fixed daily times, no v1 time picker):**
  - `'heading-home'` — label `'Heading home?'`, `17:30`, 3 copy variants.
  - `'sneakers-on'` — label `'Sneakers on?'`, `08:00`, 3 copy variants.
- **Gentle check-in (`'reengagement'` / ID `'gentle-check-in'`):** Offered after `INACTIVITY_REENGAGEMENT_DAYS = 3` (`259,200 s`), title `'Tiny Lifts'`, 5 copy variants.
- **Live countdown copy module:** Separate file `src/copy/notificationsCopy.ts` owns `ACTIVE_REST_TIMER_CHANNEL_COPY`, `ACTIVE_REST_COUNTDOWN_COPY`, and the three countdown copy formatters.
- **Persisted shape:** Stored at `tiny-lifts/notification-preferences/v1` using **nested `anchors`** (not flat booleans):

```json
{
  "anchors": {
    "heading-home": false,
    "sneakers-on": false
  },
  "reengagement": false
}
```

- TypeScript interface `NotificationPreferences`: `{ anchors: Record<TransitionAnchorId, boolean>; reengagement: boolean }`.
- `createDefaultNotificationPreferences()` (and `DEFAULT_NOTIFICATION_PREFERENCES`) initialize all three flags to `false`.
- `normalizeNotificationPreferences(value: unknown)` checks `isRecord(value)` (`typeof value === 'object' && value !== null`), falls back to defaults for non-records, and coerces each boolean strictly with `=== true`.

## 9. Ledger math & affirmation rotation (`src/ledger/`)

- **Effective set weight (`effectiveSetWeightKg`):** Uses `achievedWeightKg` when finite, else `targetWeightKg`, then legacy warm-up/work fallbacks — shared across volume calculation, PR comparison, Screen 5 lift rows, and the commemorative medallion so nearest-available rounding (e.g., target `73 kg` / achieved `72.5 kg`) matches everywhere.
- **Volume math (warm-up-inclusive):** `Volume today` and `Lifetime` sum `repsLogged × (achievedWeightKg ?? targetWeightKg)` across all logged sets (warm-ups + work sets from every lift, including warm-up-only early exits and uneven reps like `5, 5, 4 @ 70 kg` = `980 kg`). The unlogged empty-bar primer cue adds `0 kg`.
- **Fractional volume formatting (`src/copy/format.ts`):** `formatVolumeNumber` applies drift-safe 2-decimal rounding (`roundVolumeKg`), `en-US` thousands separators, and keeps 2 decimals unless both are zero (`00` dropped). `formatVolumeDeltaKg` renders `+{formatted} kg` (no space after `+`); `formatWeightKgLabel` renders `{formatted} kg`; session counts use `formatLocalizedNumber(totalSessions)`.
- **PR & medallion priority:** Warm-ups are excluded from work-set counts, rows, PR comparisons, and medallion priority (except warm-up-only exits, which fall back to the highest logged warm-up load). A lift's first logged work set counts as a PR; otherwise top work weight is compared against the previous saved best. Medallion displays highest working weight among today's PR lifts (even if a non-PR lift is heavier), else highest work weight today, else highest warm-up load.
- **12-quote no-repeat affirmation pool (`DOPAMINE_SNACKS`, aliased as `SESSION_AFFIRMATIONS`, in `src/copy/ledgerCopy.ts`):**
  1. `Inertia: defeated. You got under the bar today. Future you says thanks.`
  2. `Even the smallest deposit earns interest. Banked. Go rest.`
  3. `Showing up was the hard part. The rest is already saved.`
  4. `Bar moved, session banked. Nothing else required today.`
  5. `Consistency isn't all-or-nothing. Today counts.`
  6. `Zero guilt, zero catch-up. Just one solid deposit in the vault.`
  7. `You met your energy where it was and still lifted. Well banked.`
  8. `Some days build strength; other days keep the habit warm. Both matter.`
  9. `No chasing perfection — just another brick laid calmly.`
  10. `Quiet progress is still progress. Take the rest.`
  11. `You started, and that broke the hardest barrier. Logged and done.`
  12. `Enough for today. Let recovery do the rest.`
- **Selection & persistence:** Selected once on session commit (`completeCurrentSet` auto-bank, `bankSession`, `finishReducedSession`, or `ensureSessionCommitted`), avoiding the immediately preceding banked session's `affirmationIndex` (picks from remaining `pool.length - 1` entries; null/missing/invalid previous index uses the full pool; `pool.length <= 1` returns `0`). Persisted as optional `affirmationIndex` on `BankedSessionLog`; legacy logs backfill a stable quote on Screen 5 open without swapping on re-render/reopen.
<!-- VERIFY: src/ledger/ledgerMath.ts and src/ledger/dopamineSnacks.ts were not attached — confirm exact computeBankedKg signature/edge cases and the 50-log cap constant/behavior. -->