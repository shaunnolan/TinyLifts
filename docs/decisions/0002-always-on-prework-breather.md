# 0002 — Always-on Pre-work Set Breather in v1

- **Status:** Accepted (v1)
- **Context:** A legacy toggle (`tiny-lifts/prework-breather/v1`) previously allowed skipping the 60s intra-lift breather between the final warm-up and Work set 1.
- **Decision:** Remove the Settings toggle and always run the 60s breather whenever a lift generates at least one warm-up set. Also always run the normal-duration Exercise Transition Rest Card between lifts after Station Shift.
- **Consequences:** The legacy AsyncStorage key stays in `APP_OWNED_STORAGE_KEYS` and hydrates defensively for backward compatibility, but is ignored as a gate. `Reset local data` still deletes it. Flow tests skip explicitly via `skipBreather()`.