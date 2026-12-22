# Project instructions

- Always carry out work in a separate worktree unless told otherwise. Worktrees should be created in a folder off of the project folder
- Only `git push` changes when told to by the user
- Changes should be done in a logical manner with each changeset being committed before moving on to the next
- Follow `docs/copy_and_testing_guide.md` for all UI copy and tests:
  - All user-facing copy, static labels, and dynamic copy templates live in `src/copy/` modules. Production code and tests must import those shared constants/formatters instead of duplicating copy literals.
  - Keep existing exported helpers/constants compatible via re-exports when moving copy. Add shared cross-domain formatters to `src/copy/format.ts` (or the relevant domain copy module); widget copy shared with Kotlin/XML templates belongs in `src/copy/widgetCopy.json`.
  - Tests must not pin incidental prose. Use shared constants/formatters, testIDs/roles/accessibility state for structural labels, and explicit inputs for dynamic formatters. Keep meaningful behavior and copy-policy assertions (ordering, banned terms, grammar, constraints); avoid exact-wording or tautological tests.
  - Default verification is scoped: `npm run typecheck` plus only the affected Jest suites (`npx jest --runInBand <files>` or `--findRelatedTests`). Run the full suite once at handoff for broad changes; skip tests for docs-only changes. In PowerShell, set `$env:NODE_ENV='test'` when the shell has `NODE_ENV=production`. Delegated subagents should edit tests without running Jest; the integrating agent runs scoped tests.
