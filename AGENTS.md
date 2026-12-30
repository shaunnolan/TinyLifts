# AGENTS.md

Working instructions for coding agents in Tiny Lifts. Keep edits scoped, preserve contracts, and treat docs as part of every changeset.

## Git & worktree workflow

- Always work in a sibling worktree outside the repo folder unless told otherwise. Never reuse or junction/symlink another worktree's `node_modules`.
- Local `main` can trail `origin/main`. Fetch first and branch from `origin/main`:
  ```powershell
  git fetch origin --prune
  git status --short --branch
  git log --oneline -5 origin/main
  git worktree add ../issue-<number>-<slug> -b issue-<number>-<slug> origin/main
  npm install
  ```
- Commit logical changesets before starting the next batch, including matching doc updates in the same changeset (or an immediately following docs commit).
- Do **not** `git push`, create PRs, or commit unrelated/untracked artifacts unless explicitly asked.
- When asked to open a PR, link issues with `Closes #<number>` / `Refs #<number>`, and explicitly state if no doc updates were needed.

## Orientation order

1. Read `docs/architecture.md` (code map, state flow, storage contracts).
2. Read only the owning doc(s) for your task from the routing table below—do not load every spec speculatively.
3. Check GitHub Issues/PRs for active decisions and in-flight work.
4. If code and docs disagree, treat it as a sync issue and flag/reconcile it rather than silently picking one.

## Documentation routing (single owner per change)

Update **only** the owning doc(s) affected by `git diff --name-only` before committing a batch (bug fixes count as behavior changes when they alter user-visible behavior, edge cases, persistence, or stale wording):

| Change type | Owning doc |
| :--- | :--- |
| Pillars, global copy/UX bans, anti-shame or D1A invariants | `docs/product/principles.md` |
| Formulas, program rules, warm-ups, plate solver, progression, re-entry, timers, volume/PR math | `docs/product/domain-rules.md` |
| Screen flow, actions, states, footer order, back handling, sheets, widget next-action behavior | `docs/product/screens.md` |
| Tokens, palettes, typography, spacing, Option A, switches, motion, sound, voice/tone | `docs/design/design-system.md` |
| Component layout/visual specs, card/sheet chrome, Screen 5 medallion | `docs/design/components.md` |
| Barbell SVG geometry, shading, plate identity colors, arrows, `PlateChangeStrip` | `docs/design/barbell-rendering.md` |
| `src/copy/` module layout, formatters, copy-policy constants | `docs/engineering/copy-policy.md` |
| Verification rules or test-suite coverage mapping | `docs/engineering/testing.md` |
| Code map, stores, data flow, AsyncStorage keys/payloads | `docs/architecture.md` |
| Prebuild, Expo config plugins, `.cxx` workaround, native modules, feature flags, CI releases | `docs/engineering/android-and-releases.md` |
| Architectural trade-offs, retired/deferred features | `docs/decisions/` + `docs/roadmap.md` |
| Project overview, quick start, top-level doc links | `README.md` |

Before creating a PR, verify the full diff since `origin/main` against this table; do not open a PR with stale docs. When renaming/retiring copy, identifiers, keys, or defaults, grep all docs and nearby comments for the old term.

## Engineering conventions

- **Stack:** Expo (SDK 58) + React Native + Expo Router, strict TypeScript, Zustand, AsyncStorage, Jest + `jest-expo` + RNTL.
- **Contracts to preserve:** Existing public exports, `testID`s, accessibility labels/roles, AsyncStorage keys/payload shapes (`docs/architecture.md`), and user-visible behavior unless the task explicitly changes them. Prefer re-exporting relocated helpers over breaking callers.
- **Copy source of truth:** Follow `docs/engineering/copy-policy.md`. Keep `src/copy/*` pure (constants and pure formatters only—no React, store, or app-state imports). Numeric weight formatting lives in `src/copy/weight.ts`. Cross-runtime widget copy lives in `src/copy/widgetCopy.json`. Native API/preference/resource IDs are contracts, not copy.
- **Generated & native build output:** Do not hand-edit or commit `android/` or `modules/*/android/build/`. Modify config plugins (`plugins/`) or local modules (`modules/`) and regenerate with `npx expo prebuild --platform android --no-install --clean`. Preserve both Windows CMake settings in `plugins/withAndroidCmakeObjectPath.js` (see `docs/engineering/android-and-releases.md`).
- **Secrets:** Release signing reads environment variables only; never commit keystores or `keystore.properties`.

## Verification

- Default while iterating: `npm run typecheck` + scoped Jest (`npx jest --runInBand <files>` or `--findRelatedTests <files>`).
- PowerShell gotcha: shells may default to `NODE_ENV=production`, causing `React.act` errors in RNTL. Run `$env:NODE_ENV='test'` before Jest.
- Run `npm test -- --runInBand` once at handoff for broad changes; skip Jest for docs-only edits.
- Delegated subagents edit tests without running Jest; the integrating agent runs scoped tests.
- Never weaken/delete behavioral tests to pass, never pin incidental prose, and do not add npm test scripts unless asked.