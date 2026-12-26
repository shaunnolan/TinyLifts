# Project instructions

- Always carry out work in a separate worktree unless told otherwise. Worktrees should be created in a folder off of the project folder
- Only `git push` changes when told to by the user
- Changes should be done in a logical manner with each changeset being committed before moving on to the next; include any matching documentation updates in that changeset before starting the next batch
- Follow `docs/copy_and_testing_guide.md` for all UI copy and tests:
  - All user-facing copy, static labels, and dynamic copy templates live in `src/copy/` modules. Production code and tests must import those shared constants/formatters instead of duplicating copy literals.
  - Keep existing exported helpers/constants compatible via re-exports when moving copy. Add shared cross-domain formatters to `src/copy/format.ts` (or the relevant domain copy module); widget copy shared with Kotlin/XML templates belongs in `src/copy/widgetCopy.json`.
  - Tests must not pin incidental prose. Use shared constants/formatters, testIDs/roles/accessibility state for structural labels, and explicit inputs for dynamic formatters. Keep meaningful behavior and copy-policy assertions (ordering, banned terms, grammar, constraints); avoid exact-wording or tautological tests.
  - Default verification is scoped: `npm run typecheck` plus only the affected Jest suites (`npx jest --runInBand <files>` or `--findRelatedTests`). Run the full suite once at handoff for broad changes; skip tests for docs-only changes. In PowerShell, set `$env:NODE_ENV='test'` when the shell has `NODE_ENV=production`. Delegated subagents should edit tests without running Jest; the integrating agent runs scoped tests.

## Context & worktree workflow
- Start by reading `README.md` and `docs/project_context.md` (product snapshot, screen-to-code map, state/data flow, persistence keys), then the relevant sections of the product/design specs and `docs/copy_and_testing_guide.md`. Check GitHub Issues/PRs for current work and decisions.
- Local `main` can be behind `origin/main`, and older worktrees may be stale. Fetch first, then create a fresh sibling worktree from `origin/main` (`issue-<number>-<slug>` for issue work; a descriptive name for docs/chores) and install its own dependencies before running typecheck, Jest, or Expo:
  ```powershell
  git fetch origin --prune
  git worktree add ../issue-<number>-<slug> -b issue-<number>-<slug> origin/main
  npm install
  ```
- Do not base new work on a stale local branch or reuse another worktree's `node_modules`. Check `git status --short --branch` and `git log --oneline -5 origin/main` when orienting.

## Documentation sync after every changeset
- Treat documentation as part of the implementation, not PR cleanup. After each logical batch—feature, bug fix, behavior or copy tweak, visual polish, refactor that changes contracts, or config/native/widget change—update the affected docs before committing the batch or moving on. A bug fix is not done until the docs describe the fixed behavior; do not leave doc debt for the PR gate.
- Before committing any batch, review `git diff --name-only` against the documentation impact table below. Commit matching doc updates on the same branch/PR as the code, in the same logical changeset (or as the immediately following docs commit before starting the next task). If the implementation already matches the existing docs and no update is needed, state that explicitly in your handoff or commit summary.
- Bug fixes count as feature changes for documentation purposes: if a fix changes user-visible behavior, layout, copy, thresholds, edge cases, error/empty states, persistence, or tests, update the relevant spec/guide even when the change is small or affects a non-happy path. If a fix restores behavior the specs already describe, verify the docs still match and fix any stale wording.
- When renaming or retiring copy, identifiers, flows, session keys, or defaults, search the docs for the old term/rule and update every reference (including combined/cross-issue docs), not just the primary spec section. Check nearby code comments if they restate the old contract.

| Change type | Review and update |
| :--- | :--- |
| Behavior, flows, calculations, thresholds, edge cases, screen states | `docs/tiny_lifts_app_plan.md` |
| Layout, components, tokens, spacing, visual states, motion, accessibility, responsive behavior | `docs/design_system_styleguide.md` |
| Copy constants/formatters, copy policy, test policy/coverage/verification | `docs/copy_and_testing_guide.md` and the owning `src/copy/` module |
| Implementation snapshot, screen-to-code map, state/data flow, persistence keys/payloads, native/widget/notification setup, workflow | `docs/project_context.md` |
| Project overview/status, setup/development instructions, documentation links | `README.md` |

Definition of done for a batch:
- Code and tests match the intended behavior.
- Every impacted doc row above is updated (or explicitly confirmed unchanged) and committed with the batch.
- For bug fixes, the old behavior/wording no longer remains in docs (or comments) where it would mislead future work.

## Before creating a PR (final docs gate)
- Do not rely on this step to catch docs missed after earlier batches: every changeset and bug fix must already have synced docs per the section above. Review the full diff since `origin/main` and confirm `docs/project_context.md` covers changes to the implementation snapshot, screen-to-code map, state/data flow, persistence keys, native/widget/notification setup, or workflow; update `README.md` if the overview/status or setup/development instructions changed.
- Confirm the affected specifications and guides are current: `docs/tiny_lifts_app_plan.md` for behavior or flow changes, `docs/design_system_styleguide.md` for visual or component changes, and `docs/copy_and_testing_guide.md` for copy or test-policy changes.
- If no documentation update is required for the PR overall, state that explicitly in the PR description. Do not create a PR while documentation is stale or a docs sync is still pending.
- When asked to open a PR, describe what changed and link issues in the body with `Closes #<number>` for the resolved issue and `Refs #<number>` for follow-ups.

## General project conventions
- Stack is Expo + React Native + strict TypeScript, tested with Jest/jest-expo. Treat `docs/design_system_styleguide.md` and `docs/tiny_lifts_app_plan.md` as the product/design specification; keep docs, `src/copy/` constants, production UI, and tests in sync when changing behavior or copy.
- Preserve existing public exports, testIDs, accessibility labels, storage keys/payload shapes (list in `docs/project_context.md`), and user-visible behavior unless the task explicitly changes them. Prefer re-exporting relocated helpers/constants over breaking callers.
- Architecture: `app/index.tsx` owns Launch and the session phase state machine; screen components live in `src/components/`, domain logic in `src/program/`, `src/solver/`, `src/rest/`, `src/breather/`, `src/ledger/`, `src/settings/`, `src/notifications/`, and `src/widget/`, Zustand stores in `src/store/`, and AsyncStorage wrappers in `src/storage/`. See `docs/project_context.md` for the full screen-to-code map.
- Keep copy modules pure: constants and pure formatters only, with no React, store, or app-state imports (avoid circular dependencies). Numeric weight formatting lives in `src/copy/weight.ts`.
- Use real worktree-local `node_modules`; never junction or symlink `node_modules` across worktrees.
- Do not hand-edit or commit generated/native build output (`android/` and local module build directories like `modules/*/android/build/` are generated and gitignored). Expo config plugins (`expo-notifications`, `withTinyLiftsWidget`, `withAndroidCmakeObjectPath`, `withReleaseSigning`) apply during `npx expo prebuild --platform android --no-install --clean`; `app.config.js` layers CI version overrides (`EXPO_APP_VERSION`, `EXPO_ANDROID_VERSION_CODE`) over `app.json` without mutating tracked config. Release builds run through `.github/workflows/android-release.yml` and read signing secrets from environment variables only.
- Windows CMake/Ninja path-length workaround lives in `plugins/withAndroidCmakeObjectPath.js`: it sets `expo.android.cmakeObjectPathMax=255` and relocates AGP's CMake staging directory from `android/app/.cxx` to the gitignored repo-root `.cxx`, so CMake can hash long codegen object paths below Windows' 260-character limit in long worktrees. Preserve both settings.
- Widget native templates live in `plugins/tiny-lifts-widget/**` and use `__WIDGET_*__` tokens substituted by `plugins/withTinyLiftsWidget.js` from `src/copy/widgetCopy.json`. Treat native API/preference/resource identifiers as contracts, not copy, and keep generated plugin output consistent with tests.
- Environment gotcha: shells may default to `NODE_ENV=production`, which makes React Testing Library fail (`React.act` undefined). Run `$env:NODE_ENV='test'` before Jest in PowerShell. Do not add npm test scripts unless the user asks.
- Never weaken or delete behavioral tests to make a change pass; update copy assertions via shared constants/formatters or structural checks, and keep copy-policy tests intact.
- Do not commit unrelated files or pre-existing untracked artifacts. Create PRs only when explicitly asked.
