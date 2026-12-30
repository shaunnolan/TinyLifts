# Roadmap & Code Seams

Deferred work and intentional seams already marked in the codebase. None of the items below are active in v1.

## Deferred to v2
- **"The Governor" Safe Bonus card:** Single 3-minute capped assistance movement toggle on Screen 5 (Option A, no checkmark, calm boundary messaging). See ADR 0001.
- **Live progression undo delta:** `lastSetUndo.liveProgressionDelta` is reserved (currently always `null`) if progression ever evaluates mid-session instead of at bank time.
- **Notification copy consolidation:** Move `GENTLE_REMINDER_ROWS` and transition anchor labels from `src/notifications/notificationCopy.ts` into `src/copy/notificationsCopy.ts` (re-export for compatibility).
- **Custom/notification time pickers:** Not part of v1 Gentle reminders; schedule times remain fixed.

## Active code seams
- **Feature-flag runtime override:** `isResetLocalDataEnabled()` in `src/config/featureFlags.ts` marks where a future dynamic/remote override can plug in without modifying Settings UI.
- **Per-lift custom increments:** `getWeightAdjustStepsKg` marks where per-lift increments (e.g., `+1` / `+2 kg`) or custom plans can supply alternate step lists to `WeightAdjustSheet`.