# TinyLifts
Defeat workout overwhelm, eliminate setup friction, and build training consistency—one tiny set at a time.

Tiny Lifts is an ADHD-friendly strength-training app built with Expo + React Native, strict TypeScript, Zustand, and AsyncStorage. The Android home-screen widget and local notifications use custom native code and require a native development build.

## Project status

Implemented flows include Launch & energy triage (2-Minute Runway, battery selector, Empty Bar Contract with first-set preview, and the automatic tiered Shame-Free Re-entry Card with its multi-lift weight sheet), the active set with universal scaled warm-up ramps on every lift, LIFO plate loading (including the quiet `Clear bar` collapse), and work-set `Adjust` single-lift sheet, the Pre-Work Set Breather and Exercise Transition Rest Card, Rest Timer, Station Shift, Session Complete & Lifetime Vault, Settings (including the inline Gentle reminders toggle card) and Equipment & plates, the Android home-screen widget, and local notification scheduling.

The documents below are the product/design specification. Check the code, tests, and GitHub Issues/PRs for the latest implementation state and open decisions.

## Documentation

- [`docs/tiny_lifts_app_plan.md`](docs/tiny_lifts_app_plan.md) — product requirements, behavior rules, and screen flow.
- [`docs/design_system_styleguide.md`](docs/design_system_styleguide.md) — visual language, tokens, plate rendering, and component specs.
- [`docs/copy_and_testing_guide.md`](docs/copy_and_testing_guide.md) — copy source of truth and testing conventions.
- [`docs/project_context.md`](docs/project_context.md) — code map, state/data flow, persistence keys, and workflow orientation.
- [`AGENTS.md`](AGENTS.md) — working conventions for coding agents.

## Running on Android

The Android home-screen widget and local notifications use custom native code, so they are not available in Expo Go. Build and install the native debug app instead:

```bash
npm install
npm run android
```

The `android` script runs `expo run:android`, which applies the local widget config plugin and installs a development build on the connected emulator/device. After installation, long-press the home screen → Widgets → Tiny Lifts to add the widget.

## Development

```powershell
npm run typecheck
$env:NODE_ENV='test'
npx jest --runInBand src/__tests__/<affected>.test.tsx
```

Run the full Jest suite once at handoff for broad changes; skip Jest for docs-only changes. See [`docs/copy_and_testing_guide.md`](docs/copy_and_testing_guide.md) for copy and test policy, and [`AGENTS.md`](AGENTS.md)/[`docs/project_context.md`](docs/project_context.md) for worktree setup and the code map.
