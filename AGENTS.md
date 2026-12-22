# Project instructions

- Always carry out work in a separate worktree unless told otherwise. Worktrees should be created in a folder off of the project folder
- Only `git push` changes when told to by the user
- Changes should be done in a logical manner with each changeset being committed before moving on to the next
- Follow `docs/copy_and_testing_guide.md` for all UI copy and tests:
  - All user-facing copy, static labels, and dynamic copy templates live in `src/copy/` modules. Production code and tests must import those shared constants/formatters instead of duplicating copy literals.
  - Keep existing exported helpers/constants compatible via re-exports when moving copy. Add shared cross-domain formatters to `src/copy/format.ts` (or the relevant domain copy module); widget copy shared with Kotlin/XML templates belongs in `src/copy/widgetCopy.json`.
  - Tests must not pin incidental prose. Use shared constants/formatters, testIDs/roles/accessibility state for structural labels, and explicit inputs for dynamic formatters. Keep meaningful behavior and copy-policy assertions (ordering, banned terms, grammar, constraints); avoid exact-wording or tautological tests.
  - Default verification is scoped: `npm run typecheck` plus only the affected Jest suites (`npx jest --runInBand <files>` or `--findRelatedTests`). Run the full suite once at handoff for broad changes; skip tests for docs-only changes. In PowerShell, set `$env:NODE_ENV='test'` when the shell has `NODE_ENV=production`. Delegated subagents should edit tests without running Jest; the integrating agent runs scoped tests.

## General project conventions
- Stack is Expo + React Native + strict TypeScript, tested with Jest/jest-expo. Treat `docs/design_system_styleguide.md` and `docs/tiny_lifts_app_plan.md` as the product/design specification; keep docs, `src/copy/` constants, production UI, and tests in sync when changing behavior or copy.
- Preserve existing public exports, testIDs, accessibility labels, storage keys, and user-visible behavior unless the task explicitly changes them. Prefer re-exporting relocated helpers/constants over breaking callers.
- Keep copy modules pure: constants and pure formatters only, with no React, store, or app-state imports (avoid circular dependencies). Numeric weight formatting lives in `src/copy/weight.ts`.
- Use real worktree-local `node_modules`; never junction or symlink `node_modules` across worktrees.
- Do not hand-edit or commit generated/native build output (`android/` is generated and gitignored, including the pre-existing untracked `modules/tiny-lifts-widget/android/build/`). Expo config plugins (`expo-notifications`, `withTinyLiftsWidget`, `withAndroidCmakeObjectPath`) apply only after `npx expo prebuild --platform android --no-install --clean`.
- Windows CMake/Ninja path-length workaround lives in `plugins/withAndroidCmakeObjectPath.js` (`expo.android.cmakeObjectPathMax=255`); preserve it.
- Widget native templates live in `plugins/tiny-lifts-widget/**` and use `__WIDGET_*__` tokens substituted by `plugins/withTinyLiftsWidget.js` from `src/copy/widgetCopy.json`. Treat native API/preference/resource identifiers as contracts, not copy, and keep generated plugin output consistent with tests.
- Environment gotcha: shells may default to `NODE_ENV=production`, which makes React Testing Library fail (`React.act` undefined). Run `$env:NODE_ENV='test'` before Jest in PowerShell. Do not add npm test scripts unless the user asks.
- Never weaken or delete behavioral tests to make a change pass; update copy assertions via shared constants/formatters or structural checks, and keep copy-policy tests intact.
- Do not commit unrelated files or pre-existing untracked artifacts. Create PRs only when explicitly asked.
