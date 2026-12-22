# Copy & Testing Guide

This project keeps user-facing copy and its tests in sync by making `src/copy/` the single source of truth. Changing a copy constant or formatter updates both the UI and the test expectations; tests should not need edits merely because wording in the design docs changed.

## Copy resource layout

| Module | Responsibility |
| :--- | :--- |
| `src/copy/weight.ts` | Numeric weight rounding/formatting (`roundPlateWeight`, `formatWeightKg`, `WEIGHT_PRECISION`). |
| `src/copy/format.ts` | Cross-domain formatters and shared copy helpers (set pills, prescriptions, target lines, solver instructions, delta preview strings, station status/CTA, next-up labels, accessibility/status labels, volume/lifetime formatting, etc.). |
| `src/copy/activeSetCopy.ts` | Static launch/active-set copy (`ACTIVE_SET_COPY`). |
| `src/copy/launchCopy.ts` | Batteries, runway checklist, lift/program display names, widget TS-side copy and widget formatters. |
| `src/copy/restCopy.ts` | Rest snacks, single-cue copy, cue modes, rest controls, delta preview caption, breather copy. |
| `src/copy/stationShiftCopy.ts` | Station-shift labels, plate descriptions, directives, step templates, and policy patterns. |
| `src/copy/sessionCompleteCopy.ts` | Session-complete hero, bridge, governor, effort, vault labels and legacy-copy guards. |
| `src/copy/progressionCopy.ts` | Progress/deload/missed-rep messages and templates. |
| `src/copy/notificationsCopy.ts` | Notification preferences card/channel copy, summaries, and accessibility labels. |
| `src/copy/ledgerCopy.ts` | Effort labels, carryover/vault/hero-summary fragments, and dopamine snacks. |
| `src/copy/widgetCopy.json` | Cross-runtime widget copy consumed by TS and injected into Kotlin/XML plugin templates via `__WIDGET_*__` tokens. |

Existing domain modules may re-export copy symbols from `src/copy/` for backward compatibility (for example `restTimer.ts`, `breatherTimer.ts`, `stationShift.ts`, `progression.ts`, `widgetNextAction.ts`). Keep those public exports stable unless intentionally migrating callers.

## Adding or changing copy

1. **Static UI text:** add/edit a named constant in the relevant `src/copy/` module. Do not leave user-facing literals inline in screens/components when a copy module can own them.
2. **Dynamic text:** add/edit a pure formatter in `src/copy/format.ts` (cross-domain) or the domain copy module. Take explicit primitive/plain-shape inputs so both production code and tests can call it; do not import stores/React/app state into copy modules (avoid circular dependencies).
3. **Production code:** import the constant/formatter from `src/copy/`. If moving an existing exported constant/helper, re-export it from its old module so existing imports keep working.
4. **Widgets:** TS copy lives in `src/copy/widgetCopy.json` (re-exported by `launchCopy.ts`). The config plugin substitutes `__WIDGET_*__` tokens in `plugins/tiny-lifts-widget` Kotlin/XML templates; update the JSON rather than editing generated values in multiple places. Native API/preference/resource identifiers are contracts, not UI copy, and stay explicit.
5. **Policy/tone copy:** banned-term lists, legacy-copy guards, formatting constraints (e.g. reps × weight order), and tone rules belong in copy modules as named policy constants. Tests should assert against those shared policy constants/patterns rather than scattering duplicate literals.

## Writing resilient tests

- Import the same copy constants/formatters used by production code. A wording change in `src/copy/` should not break tests.
- For dynamic copy, pass explicit test inputs to the formatter (for example `formatAddPerSide(5)`, `formatKeepOnBar([20])`, `formatHeroSessionSummary(sets, targetWeightKg)`) rather than retyping the full expected sentence.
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
