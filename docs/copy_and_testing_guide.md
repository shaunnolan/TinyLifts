# Copy & Testing Guide

This project keeps user-facing copy and its tests in sync by making `src/copy/` the single source of truth. Changing a copy constant or formatter updates both the UI and the test expectations; tests should not need edits merely because wording in the design docs changed.

## Copy resource layout

| Module | Responsibility |
| :--- | :--- |
| `src/copy/weight.ts` | Numeric weight rounding/formatting (`roundPlateWeight`, `formatWeightKg` / `fmtKg`, `WEIGHT_PRECISION`) shared by settings summaries, plate math, and labels. |
| `src/copy/format.ts` | Cross-domain formatters and shared copy helpers (set pills, prescriptions, target lines, optional empty-bar primer cue, solver instructions, delta preview strings, station status/CTA, next-up labels, accessibility/status labels, volume/lifetime formatting, etc.). |
| `src/copy/activeSetCopy.ts` | Static launch/active-set copy (`ACTIVE_SET_COPY`, including the warm-up set cue), shared first-set labels (`FIRST_SET_LABELS`), and plate-change strip labels (`PLATE_CHANGE_COPY`). |
| `src/copy/launchCopy.ts` | Batteries, runway checklist, launch copy policy (`LAUNCH_POLICY`, including retired homepage carryover copy), lift/program display names, widget TS-side copy and widget formatters. |
| `src/copy/restCopy.ts` | Rest snacks, single-cue copy, cue modes, rest controls, delta preview caption, breather copy, and exercise-transition rest copy/formatters (`EXERCISE_TRANSITION_COPY`, `formatExerciseTransitionTargetLine`, `formatExerciseTransitionCtaLabel`, `formatExerciseTransitionTimerAccessibilityLabel`). |
| `src/copy/settingsCopy.ts` | Settings and Equipment & plates copy: screen titles, segmented option labels/arrays, custom bar weight validation and accessibility labels, local-save caption, equipment summary/max-load/bar-weight formatters, mini plate tile labels/accessibility, and home pair stepper accessibility labels. |
| `src/copy/stationShiftCopy.ts` | Station-shift labels, plate descriptions, neutral setup directives/step templates, and policy patterns (no rack-hardware setup copy). |
| `src/copy/sessionCompleteCopy.ts` | Session-complete hero, bridge, governor, effort, vault labels and legacy-copy guards. |
| `src/copy/progressionCopy.ts` | Progress/deload/missed-rep messages and templates. |
| `src/copy/notificationsCopy.ts` | Gentle reminders Settings copy (section heading/subtitle, `Gentle check-in` row, channel copy), toggle accessibility label formatter, and the notification UI copy catalogue. |
| `src/copy/ledgerCopy.ts` | Effort labels, carryover/vault/hero-summary fragments, and dopamine snacks. |
| `src/copy/widgetCopy.json` | Cross-runtime widget copy consumed by TS and injected into Kotlin/XML plugin templates via `__WIDGET_*__` tokens. |

Existing domain modules may re-export copy symbols from `src/copy/` for backward compatibility (for example `restTimer.ts`, `breatherTimer.ts`, `stationShift.ts`, `progression.ts`, `widgetNextAction.ts`). Keep those public exports stable unless intentionally migrating callers.

## Settings, feedback & selection copy

- **Settings copy:** `src/copy/settingsCopy.ts` owns Settings and Equipment & plates UI text—titles (`Settings`, `Equipment & plates`, card titles), segmented option labels and arrays (`THEME_OPTIONS`, `FEEDBACK_OPTIONS`, `ENVIRONMENT_OPTIONS`, `BAR_WEIGHT_OPTIONS`), the exact custom-weight validation note (`CUSTOM_WEIGHT_VALIDATION_NOTE`: `Enter 0.5–50 kg`), accessibility labels, the local-save caption (`Progress is saved on this device.`), and all settings formatters:
  - `formatEquipmentSummary(equipment)` → `Commercial gym · {bar} kg bar · down to {smallest} kg` or `bar only`, and `Home rack · {bar} kg bar · {max} kg max` (`fmtKg` strips trailing `.0`; defaults are `down to 1.25 kg` with 0.5 kg off, and `97.5 kg max`).
  - `formatMaxBarLoadKg`, `formatBarWeightKg`, `formatPlateTileLabel` / `formatPlateTileAccessibilityLabel` / `formatPlateTileAccessibilityHint`, and home pair stepper accessibility label formatters.
  - Settings components should import these constants/formatters rather than inlining user-facing strings.
- **Feedback copy:** Settings labels live in `settingsCopy.ts` (`FEEDBACK_LABELS` / `FEEDBACK_OPTIONS` = `Sound & haptics` | `Tactile only`); active-screen cue-mode labels/accessibility copy live in `src/copy/restCopy.ts` (`CUE_MODE_META`), and the mute-toggle label formatter lives in `src/copy/format.ts` (`formatMuteToggleLabel`). Keep `Tactile only` mapped to the existing `haptics-only` cue vocabulary and keep the legacy `off` (silent) state reachable through the cue cycle.
- **Gentle reminders copy:** `src/copy/notificationsCopy.ts` owns the Root Settings section heading (`GENTLE_REMINDERS_HEADING`: `Gentle reminders`), subtitle (`GENTLE_REMINDERS_SUBTITLE`: `Tied to your routine. Zero pressure, no counts.`), `NOTIFICATION_PREFERENCES_COPY` (`Gentle check-in` / `A friendly hello after a few days off. No catch-up needed.`, plus legacy `header`/`intro` aliases), channel copy, `formatGentleReminderToggleAccessibilityLabel`, and `allNotificationUiCopy()`. Transition anchor labels/descriptions and the ordered Settings rows (`GENTLE_REMINDER_ROWS` with stable switch testIDs `gentle-reminder-*`) live in `src/notifications/notificationCopy.ts`; `allNotificationCopy()` includes every row for copy-policy tests. The card renders through `GentleRemindersSection` and `ToggleSwitch` (`src/components/settings/`) and reads/calls the existing notification preferences store actions unchanged. The accordion count summary (`2 on`), chevron glyphs, and `checkedGlyph` were removed with the Launch accordion.
- **Selection policy:** Option A styling is token-driven rather than a copy constant—use `selectionFill`, `selectionBorder`, and `selectionInk` from `src/theme/tokens.ts` alongside `selectedTint` / `selectedBorder`. Single-select controls must not use checkmark copy. The Battery helper line is plain `Secondary Ink` text directly on the canvas (no `selectionFill`/`selectionBorder` fill or border, no checkmark), so passive descriptions never resemble selectable controls. The only permitted checkmark/tick copy is on the existing Runway checklist multi-select chips (`CHECKMARK` in `launchCopy.ts`) and the Screen 5 affirmation prefix. Settings Boolean preferences (Gentle reminders) use pill toggle switches (`ToggleSwitch`: emerald ON track, neutral OFF track, white thumb, `role="switch"` / `aria-checked`) with no checkmarks, checkbox chips, or accordion chrome; switch tokens `switchTrackOn`, `switchTrackOff`, `switchThumb`, and card row `divider` live in `src/theme/tokens.ts`. No new selection-policy copy constant is currently introduced; if one is added later, define it in the owning copy module and assert against it in tests.
- **Warm-up ramp copy:** Warm-up generation and the optional primer visibility predicate live in `src/program/warmup.ts` (`generateWarmupRamp`, `shouldShowEmptyBarPrimerCue`). Every lift in Half/Full Battery gets its own generated ramp from its actual working weight (per-lift `Set {ordinal} of {N}` counters, 0 warm-ups at or below bar), and the primer cue applies to every qualifying lift. The dynamic uncounted cue template lives in `src/copy/format.ts` as `formatOptionalEmptyBarPrimerCue(barWeightKg)` and reuses `fmtKg`.
- **First-set preview & bookmark copy:** `getFirstSetPreview()` in `src/program/firstSetPreview.ts` is the single source of truth for the homepage card, Screen 5 forward bookmark, active Workout Set 1, and the widget's Launch/banked next-action preview (always the session's Lift 1 actual first set). While a session is in progress, `buildWidgetSnapshot()` in `src/widget/widgetNextAction.ts` instead shows the current planned next set using `liftWeights` (including Lift 2/3's first warm-up and the upcoming set during a transition rest card); widget deep links preserve an in-progress `breather`/transition-rest phase. First-set labels (`Empty bar`, `First warm-up`, `First work set`), the first-set contract caption, and `Start first set` live in `activeSetCopy.ts`. Header/metric/next-up formatters (`formatFirstSetCardTitle`, `formatRepsWeight`, `formatNextUpLabel`, `formatNextUpPrefix`, `formatNextUpWeight`) live in `format.ts`. Screen 5 work-set counts/top-lift metrics exclude warm-ups from every lift while volume remains warm-up-inclusive.
- **Plate-change copy & diffing:** `getPlateChange(prevPlatesPerSide, nextPlatesPerSide)` in `src/solver/plateSolver.ts` owns the physical common-prefix LIFO diff and returns `{ unchangedCount, remove, add, clearBar }`; `clearBar` is true when `unchangedCount === 0` and `prev.length >= 4` (empty prev never collapses). `PlateChangeStrip` renders the borderless Remove/Add strips, the quiet `Clear bar` collapse (no `Each side` above it, Add strip below when `add` exists), or the quiet `No plate change` line. Strip labels live in `PLATE_CHANGE_COPY` (`activeSetCopy.ts`, including `clearBar`) and the accessibility summary formatter is `formatPlateChangeAccessibilityLabel` in `format.ts`; tests assert the shared copy constants/testIDs (`plate-change-clear-bar`, `plate-change-add`, `plate-change-remove`) rather than chip counts for collapsed stacks.
- **Exercise-transition rest copy:** The shared `PreworkBreatherScreen` renders both the intra-lift breather (`BREATHER_COPY` / `BREATHER_CTA_LABEL`, 60s) and the normal-duration exercise transition rest card (`EXERCISE_TRANSITION_COPY`, `formatExerciseTransitionTargetLine` for `Warm-up 1` / `Work set 1`, `formatExerciseTransitionCtaLabel`, `formatExerciseTransitionTimerAccessibilityLabel`, `Rest • Next: {lift}` via `formatRestStatusLabel`). Tests import these shared constants/formatters and structural testIDs rather than retyping the copy.
- **Testing settings & feedback:** Import shared constants/formatters (for example `CUSTOM_WEIGHT_VALIDATION_NOTE`, `formatEquipmentSummary`, `formatPlateTileLabel`) and assert structure, palette tokens, fonts, and state directly: Option A selected fill/border/bold ink with no checkmark text, plate tile solid-vs-dashed rings and `aria-pressed` / selected state, custom draft not overwriting the last valid bar weight before blur, and feedback/settings/toggle synchronization. Schema defaults, validation, and normalization live in `src/settings/settings.ts` and local persistence in `src/storage/settingsStorage.ts`.
- **Testing gentle reminders & switches:** Import `GENTLE_REMINDER_ROWS`, `GENTLE_REMINDERS_HEADING` / `GENTLE_REMINDERS_SUBTITLE`, `NOTIFICATION_PREFERENCES_COPY`, `formatGentleReminderToggleAccessibilityLabel`, and the `ToggleSwitch` constants. Assert root-/Section-placement order, switch role / `accessibilityState.checked` (`aria-checked`), title/description association via `nativeID` (`accessibilityLabelledBy` / `aria-describedby`), `44px+` touch target, palette tokens for card/dividers/typography/tracks/thumb, immediate persistence and notification schedule/cancel through the existing store, and focus outline; test `ToggleSwitch` motion and `useReducedMotion` via `Animated.timing` spies. Copy-policy tests keep banned-term/count checks and verify the `Gentle check-in` description has no repeated `quiet` wording without pinning incidental prose.

## Adding or changing copy

1. **Static UI text:** add/edit a named constant in the relevant `src/copy/` module. Do not leave user-facing literals inline in screens/components when a copy module can own them.
2. **Dynamic text:** add/edit a pure formatter in `src/copy/format.ts` (cross-domain) or the domain copy module (e.g., `formatEquipmentSummary(equipment)` in `settingsCopy.ts`). Take explicit primitive/plain-shape inputs so both production code and tests can call it; do not import stores/React/app state into copy modules (avoid circular dependencies).
3. **Production code:** import the constant/formatter from `src/copy/`. If moving an existing exported constant/helper, re-export it from its old module so existing imports keep working.
4. **Widgets:** TS copy lives in `src/copy/widgetCopy.json` (re-exported by `launchCopy.ts`). The config plugin substitutes `__WIDGET_*__` tokens in `plugins/tiny-lifts-widget` Kotlin/XML templates; update the JSON rather than editing generated values in multiple places. Native API/preference/resource identifiers are contracts, not UI copy, and stay explicit.
5. **Policy/tone copy:** banned-term lists, legacy-copy guards, formatting constraints (e.g. reps × weight order), and tone rules belong in copy modules as named policy constants. Tests should assert against those shared policy constants/patterns rather than scattering duplicate literals.

## Writing resilient tests

- Import the same copy constants/formatters used by production code. A wording change in `src/copy/` should not break tests.
- For dynamic copy, pass explicit test inputs to the formatter (for example `formatAddPerSide(5)`, `formatPlateChangeAccessibilityLabel({ remove: [2.5], add: [5, 0.5] })`, `buildHeroLiftRows(sets, targetWeightKg)`, `formatEquipmentSummary(equipment)`) rather than retyping the full expected sentence.
- For incidental labels, prefer structural assertions: `testID`, accessibility role/state, child order, counts, style, phase/state transitions, geometry, colors, and persisted data.
- Keep tests meaningful:
  - Do **not** replace behavior coverage with a single `expect(renderedText).toBe(sameFormatter(...))` tautology; pair copy checks with behavior/state/structure assertions.
  - Do **not** pin exact prose for a live screen just to assert a label exists; use the shared constant or a structural check.
  - **Do** keep copy-policy tests (banned shame/urgency terms, no missed-workout counts, reps-before-weight ordering, copy-length/parallelism constraints, legacy/removed copy absence) explicit, using shared policy constants.
  - Keep formatter unit tests for grammar/pluralization/interpolation edge cases, expressed compositionally from shared pieces/data where possible.
- Do not add a test that fails only because approved copy changed. If wording itself is the product contract, assert it once against the copy resource rather than duplicating the sentence across UI/integration tests.

## Verification workflow

Use scoped verification while iterating:

```powershell
npm run typecheck
$env:NODE_ENV='test'
npx jest --runInBand src/__tests__/<affected>.test.tsx
# or:
npx jest --findRelatedTests <changed-source-file> --runInBand
```

- Set `$env:NODE_ENV='test'` in PowerShell when the shell environment has `NODE_ENV=production`; otherwise React Testing Library cannot resolve `React.act`.
- Run the full suite (`npm test -- --runInBand`) once at handoff for broad/refactor changes, or in the background when practical. Skip Jest entirely for docs-only changes or rebases that do not alter code.
- Delegated subagents should edit tests only; the integrating agent runs the scoped Jest suite once after merging their changes.
- Do not add npm test scripts unless the user asks.
