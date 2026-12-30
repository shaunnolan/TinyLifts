# Product Principles & Global Invariants

Rarely changing product foundations for Tiny Lifts. Screen-level behavior lives in `screens.md`; math and thresholds live in `domain-rules.md`; copy-policy regexes live in `docs/engineering/copy-policy.md`.

## Core mission

Defeat workout overwhelm, eliminate setup friction, and build training consistency—one tiny set at a time. Tiny Lifts is an ADHD-friendly strength-training app designed around low activation energy, guilt-free re-entry, and zero mental math.

## Four pillars

1. **Progressive Disclosure:** Show only the very next physical action (one set, one loading step). Hide the horizon. Never display total workout duration, future exercises, or full upcoming set lists during active lifting.
2. **The First-Set Contract:** Reduce the initiation threshold to the lowest imaginable effort. The homepage card shows the actual first logged set from the shared first-set preview (a warm-up, the empty bar, or a work set). StrongLifts 5×5 day-one working weights are bar-relative (Squat/Bench Press/Overhead Press = emptyBarWeight, Barbell Row = emptyBarWeight + 10, Deadlift = emptyBarWeight + 20), so the default 20 kg bar opens on the empty bar (20 kg × 5, 0 warm-ups) until the lifter tunes weights with the active work-set Adjust sheet or progresses; a 70 kg Squat override still starts at 30 kg × 5. An optional uncounted empty-bar primer cue appears inside the active workout when appropriate. Give explicit, guilt-free permission to stop and bank the session immediately after that first set.
3. **Zero-Math Delta Loading:** Offload plate arithmetic entirely. State only what to add or remove per side using a Last-In, First-Out (LIFO) stack based on the user's available gym inventory.
4. **Elastic Consistency:** No rigid streaks, point economies, rolling consistency bars, or overdue penalties. Consistency is treated as a gentle, rolling participation rhythm—always welcoming the user back without friction or shame.

## Global invariants (non-negotiable)

- **D1A date suppression:** No user-visible screen, accessibility label, notification, or widget template may expose calendar dates, weekday/month names, wall-clock times, exact elapsed day/week/month/hour counts, or streak/overdue/missed counts. Only vague re-entry phrasing, non-calendar relative words (`today`, `next session`), rough durations, active `MM:SS` countdowns, and localized volume/session counts are allowed.
- **Anti-shame vocabulary:** Punitive/urgency language (`missed`, `overdue`, `failed`, `stalled`, `streak`, `broken`, `skipped`, `behind`, `guilt`, `shame`, `lazy`, `punish`, etc.) is banned from recovery and notification copy (see `BANNED_NOTIFICATION_TERMS` in `src/notifications/notificationCopy.ts` and `*_POLICY` constants in `src/copy/`).
- **Consistent battery metaphor:** Energy triage uses a single consistent battery metaphor (`full`, `half`, `low`).
- **Hidden stall counter:** Never show stall counters (`1/3`, `2/3`, `Try 2 of 3`) or bump/shortfall nudges anywhere in the UI.
- **No rack-hardware assumptions:** Station Shift copy never names rack hardware (J-cups, hooks, pins, safeties, catch arms).
- **Explicit visual exclusions:** No 14-day rolling momentum bar and no confetti reward icons anywhere in the app.
- **Settings-only feedback control:** No inline audio/mute toggles on Launch or session screens (see ADR 0004).
- **Selection checkmark discipline:** Checkmarks are restricted to Runway multi-select checklist chips and the Screen 5 affirmation banner prefix—never single-select (Option A) controls, battery helper lines, or Settings switches.