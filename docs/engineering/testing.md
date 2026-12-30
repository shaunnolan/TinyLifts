# Testing & Verification Guide

## Verification workflow

Use scoped verification while iterating:

```powershell
npm run typecheck
$env:NODE_ENV='test'
npx jest --runInBand src/__tests__/<affected>.test.tsx
# or:
npx jest --findRelatedTests <changed-source-file> --runInBand
```

- **PowerShell `NODE_ENV` gotcha:** Shells may default to `NODE_ENV=production`, making React Testing Library fail (`React.act` undefined). Always set `$env:NODE_ENV='test'` before running Jest.
- **Full suite:** Run `npm test -- --runInBand` once at handoff for broad or refactor changes.
- **Docs-only / non-code rebases:** Skip Jest entirely.
- **Subagents:** Delegated subagents edit tests only; the integrating agent runs Jest once after merging.
- Do not add new npm test scripts unless asked.

## Writing resilient tests

- **Import shared copy & tokens:** Import constants, formatters, policy lists, colors, radii, and touch-target constants from `src/copy/` and components rather than duplicating prose or raw hexes.
- **Pass explicit inputs to formatters:** Test grammar, pluralization, and rounding edges (e.g., `1000.25`, `1000.5`, `14.5 * 5`, `0.1 + 0.2`, `1.005`) compositionally instead of hardcoding full rendered sentences.
- **Assert structure & behavior:** Prefer `testID`, accessibility roles/states (`accessibilityState.checked`/`expanded`/`selected`, `aria-pressed`, `aria-describedby`), render order, style tokens, phase transitions, geometry, and persisted payloads.
- **Avoid tautologies & prose pinning:** Never replace behavior checks with `expect(text).toBe(sameFormatter(...))`. Test exact wording once in pure copy-policy tests (if the wording itself is the contract), not across every UI flow test.
- **Keep negative/policy tests explicit:** Keep checks for banned tone terms, date suppression, hidden stall counters, reps-before-weight ordering, and retired-artifact absence using shared `*_POLICY` exports.
- **Modal dismissal:** Simulate hardware back / Escape on RN Modals by firing `requestClose` on the modal `testID` (e.g., `weight-adjust-modal`) and asserting no mutation occurred.
- **Countdown timers:** Inject mock native adapters (`TinyLiftsCountdownNativeModule`, `hasPermission`, `now`); do not mock 1-second JS timers.

## Test suite index

| Domain | Test files (`src/__tests__/`) | Key invariants covered |
| :--- | :--- | :--- |
| Launch & Today's workout | `todayWorkoutSheet.test.tsx`, `workflowFooterCtaOrder.test.tsx` | Footer CTA order & pinned geometry (`360`/`390`), current-workout-only overview, live solver/battery sync, stacked exceptions, zero side effects, D1A/tone checks. |
| Re-entry & weight adjust | `reentry.test.ts`, `reentryLifts.test.ts`, `reentryCopy.test.ts`, `reentryCard.test.tsx`, `weightAdjustCopy.test.ts`, `weightAdjustSheet.test.tsx`, `activeWeightAdjustFlow.test.tsx` | 14/28/60-day tiers, hidden states, inventory-rounded ease-backs, session-key dismissal & Undo, multi/single-lift sheet chrome & steppers, live sleeve/diff updates without mutating completed sets. |
| Active Set & breather | `activeSetLooseEnds.test.tsx`, `preworkBreather.test.tsx` | No setup/hardware copy, rounding caption placement, work-set-only `Hit fewer than 5 reps` toggle lifecycle, always-on breather ignoring legacy `false` preference. |
| Progression & solver | `progressionMatrix.test.ts`, `roundDownToLoadable.test.ts`, `progressionFlow.test.ts`, `progressionCopy.test.ts`, `progressionUi.test.tsx`, `progressionStorage.test.ts`, `ledgerStorage.test.ts` | 7-row battery matrix, Deadlift threshold, exact bounded floor rounding, `batteryChoice` pause/finish/`keepGoing`, changed-only stall resets, `liftLogs` & legacy hydration, hidden stall counter. |
| Recovery, back & timers | `recoveryCopy.test.ts`, `sessionUndo.test.ts`, `sessionPersistenceReopen.test.ts`, `sessionBackHandling.test.ts`, `restCueScheduling.test.ts`, `restCueTimerScreen.test.tsx`, `recoveryUndoUi.test.tsx`, `pauseWorkoutFlow.test.tsx`, `unfinishedWorkoutCard.test.tsx`, `startupHydration.test.tsx`, `integratedProgressionRecovery.test.tsx` | Persistent Undo in 3 phases (no double-undo), `BackHandler` matrix + Screen 5 keyboard-first close, `PauseWorkoutSheet` + discard confirm, `<24h` auto-resume vs `≥24h` card, silent catch-up, combined `batteryChoice` recovery. |
| Notifications & countdown | `activeRestCountdown.test.ts`, `activeRestCountdownNative.test.ts` | All 3 active timers, `+30s` replacement, expiry/cancel/no-op guards, native channel/ID/chronometer/alarm invariants, no `expo-notifications` countdown scheduling. |
| Reset, flags & D1A | `featureFlags.test.ts`, `resetLocalData.test.tsx`, `dateSuppression.test.tsx` | `EXPO_PUBLIC_ENABLE_RESET_LOCAL_DATA` parsing, conditional row rendering, sheet tokens, 8-key `multiRemove` + queue flush + double-tap guard, cross-surface D1A regression sweep. |
| Native config plugins | `releaseSigningConfigPlugin.test.ts`, `cmakeObjectPathConfigPlugin.test.ts` | `withReleaseSigning` fail-loud/env checks, `withAndroidCmakeObjectPath` `.cxx` staging & max path setting. |

*(Update this table when adding a new test domain—do not paste per-assertion prose logs here.)*