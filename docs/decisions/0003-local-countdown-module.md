# 0003 — Local Expo module for Android live rest countdown

- **Status:** Accepted (v1)
- **Context:** `expo-notifications@58.1.12` does not expose Android chronometer fields, target `when` timestamps, per-notification lock-screen visibility, or `onlyAlertOnce`. Polling a notification from JS every second wastes battery and drifts in the background.
- **Decision:** Ship a minimal autolinked local Expo module (`modules/tiny-lifts-countdown`, `TinyLiftsCountdown`) using the OS chronometer on a dedicated silent low-importance public channel (`tiny-lifts-active-rest-timer`, fixed ID `1701`) with an `AlarmManager` silent expiry receiver.
- **Consequences:** Zero JS polling, read-only v1 notification (no `+30s`/Skip actions), silent no-op off Android/in Expo Go/without permission. T-minus 30s cues remain exclusively in `expo-notifications` (`tinylifts-rest-single-cue`) for Screen 3 work-set rest.