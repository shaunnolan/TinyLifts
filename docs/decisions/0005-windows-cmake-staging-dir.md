# 0005 — Relocate AGP CMake staging directory on Windows

- **Status:** Accepted
- **Context:** CMake 3.22 codegen object paths (e.g., `RNGestureHandlerDetectorShadowNode.cpp.o`) exceed Windows' 260-character path limit inside sibling worktrees.
- **Decision:** `plugins/withAndroidCmakeObjectPath.js` sets `expo.android.cmakeObjectPathMax=255` and relocates `buildStagingDirectory` from `android/app/.cxx` to the gitignored repo-root `.cxx/`.
- **Consequences:** Both settings must stay paired; deleting either breaks Windows native builds in worktree paths.