# 0004 — Feedback/audio controls live solely in Settings

- **Status:** Accepted (v1)
- **Context:** Inline audio/mute toggles previously appeared across Launch, Active Set, Breather/Transition Rest, Rest Timer, Station Shift, and Screen 5, adding visual chrome and competing with flush-left status pills.
- **Decision:** Remove all inline audio/mute toggles and 3-state cue cycles app-wide. Root Settings `Feedback` (`Sound & haptics` | `Tactile only`) is the single user-facing control.
- **Consequences:** Top rows on session screens hold only their flush-left status pill. Legacy internal `off` (silent) cue state remains supported for compatibility without an inline UI control.