# Tiny Lifts

Defeat workout overwhelm, eliminate setup friction, and build training consistency—one tiny set at a time.

Tiny Lifts is an ADHD-friendly strength-training app built with Expo (SDK 58), React Native, Expo Router, strict TypeScript, Zustand, and AsyncStorage. The Android home-screen widget and active-rest countdown notification use custom native code and require a development build rather than Expo Go.

## Quick start (Android)

```bash
npm install
npm run android
```

`npm run android` runs `expo run:android`, applying the local config plugins and installing a debug build on your connected device or emulator. After installing, long-press the home screen → **Widgets** → **Tiny Lifts** to add the widget.

## Verification

```powershell
npm run typecheck
$env:NODE_ENV='test'
npx jest --runInBand src/__tests__/<affected>.test.tsx
```

Use scoped Jest runs while iterating, run the full suite once at handoff for broad changes, and skip Jest for docs-only edits.

## Current scope

Implemented v1 flows cover Launch & energy triage (2-Minute Runway, battery selector, First-Set Contract card, read-only Today's workout sheet, tiered Shame-Free Re-entry Card, Unfinished workout recovery card), Active Set (per-lift scaled warm-up ramps, LIFO plate loading, `Clear bar` collapse, work-set `Adjust` sheet), always-on Pre-work Set Breather & Exercise Transition Rest Card, Rest Timer with T-minus 30s single cue and Android live countdown notification, Station Shift, reduced-battery `Finish & bank` / `Keep going` choice, Session Complete & Lifetime Vault (with no-repeat 12-quote affirmation rotation and inventory-rounded deload notices), Settings & Equipment/plates (with Settings-only feedback, Gentle reminders switches, and feature-flagged Reset local data), accidental-tap Undo / Android back handling / active-session persistence, the Android widget, and CI-signed Android releases. The Governor / Safe Bonus card is deferred to v2.

## Documentation

- [`AGENTS.md`](AGENTS.md) — Working rules, worktree workflow, and documentation routing for coding agents.
- [`docs/architecture.md`](docs/architecture.md) — Code map, session phase state machine, data flow, and AsyncStorage contracts.
- **Product:** [`principles.md`](docs/product/principles.md) · [`domain-rules.md`](docs/product/domain-rules.md) · [`screens.md`](docs/product/screens.md)
- **Design:** [`design-system.md`](docs/design/design-system.md) · [`components.md`](docs/design/components.md) · [`barbell-rendering.md`](docs/design/barbell-rendering.md)
- **Engineering:** [`copy-policy.md`](docs/engineering/copy-policy.md) · [`testing.md`](docs/engineering/testing.md) · [`android-and-releases.md`](docs/engineering/android-and-releases.md)
- **Context:** [`decisions/`](docs/decisions/) (ADRs) · [`roadmap.md`](docs/roadmap.md)