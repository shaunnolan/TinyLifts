# Tiny Lifts — Product Requirements & Functional Specification
## An ADHD-Friendly Strength Training App for Overcoming Executive Dysfunction

---

## 1. Problem Statement & Core Philosophy

### The ADHD Friction Points in Traditional Strength Apps
1. **Task Initiation Paralysis:** Opening an app to a daunting 60-minute list of heavy compound lifts triggers immediate executive dysfunction, dread, and avoidance.
2. **The "Prep Runway" Friction:** The unacknowledged mental overhead of getting ready—finding shoes, packing water, untangling headphones, clearing a lifting spot—creates an executive bottleneck before the first rep is even reached.
3. **Cognitive Math & Setup Tax:** Calculating plate arithmetic, warm-up jumps, and plate/bar setup drains finite executive stamina before lifting begins.
4. **Attention Drift & Time Blindness:** 3-to-5 minute rest intervals invite phone doomscrolling, leading to complete session abandonment mid-workout.
5. **Novelty Decay (The 4-to-6 Week Drop-off):** As initial rapid linear progression slows and lifts feel heavy, repetitive, and grinding, dopamine levels crash, leading to abandonment.
6. **All-or-Nothing Perfectionism & RSD:** Rigid streaks, point systems, and aggressive "FAILED" or "OVERDUE" labels induce guilt and shame, turning a single missed day into permanent drop-off.

### The Four Pillars
1. **Progressive Disclosure:** Show only the very next physical action (one set, one loading step). Hide the horizon. Never display total workout duration, future exercises, or full upcoming set lists during active lifting.
2. **The First-Set Contract:** Reduce the initiation threshold to the lowest imaginable effort. The homepage card shows the actual first logged set from the shared first-set preview (a warm-up, the empty bar, or a work set; default Commercial 70 kg Squat / 20 kg bar starts at 30 kg × 5), plus an optional uncounted empty-bar primer cue inside the active workout when appropriate. Give explicit, guilt-free permission to stop and bank the session immediately after that first set.
3. **Zero-Math Delta Loading:** Offload plate arithmetic entirely. State only what to add or remove per side using a Last-In, First-Out (LIFO) stack based on the user's available gym inventory.
4. **Elastic Consistency:** No rigid streaks, point economies, rolling consistency bars, or overdue penalties. Consistency is treated as a gentle, rolling participation rhythm—always welcoming the user back without friction or shame.

---

## 2. Core Behavioral Features & Mechanics

### A. The "2-Minute Runway" (Prep Step Zero)
* **Purpose:** Deconstruct the chaotic mental transition of getting ready into frictionless physical actions.
* **Mechanism:** An optional, rapid checklist on the launch screen:
  - Water bottle filled
  - Shoes on
  - Audio connected / playlist queued
  - Rack cleared & ready
* **Behavior:** Strictly optional and collapsed by default; never gates or delays starting the first lift. Checking items updates a simple completion count (`0/4` to `4/4`) and collapses again once all items are ticked.

### B. Task Triage / Battery Level Selector (Launch Only)
* **Purpose:** Eradicate task initiation anxiety before a workout starts by matching the planned session scope to the user's starting energy.
* **Timing Rule (Start of Workout Only):** The energy check happens **once**, on the launch screen (Screen 1), before the first set begins.
* **No Mid-Workout Prompts:** Once a session starts, **do not** prompt the user to re-check, confirm, or update their energy/battery level between sets (Screen 2), during rest intervals (Screen 3), or during station shifts (Screen 4). Active lifting stays single-action and low-input.
* **Mechanism:** Before touching the barbell, the user selects their starting battery state:
- **Low Battery (1-Lift Maintenance • ~10 min):** Full warm-up ramp + 1 top work set of the primary scheduled lift (e.g., Squat). Done, banked, guilt-free.
  - **Half Battery (3×5 Reduced Volume • ~30 min):** Full warm-up ramp for every planned lift + 3 working sets across planned lifts (drops from 5×5 to 3×5) to lock in consistency with half the fatigue.
  - **Full Battery (Standard Volume • ~55 min):** Full warm-up ramp for every planned lift + the complete scheduled program (e.g., 5×5 across scheduled lifts).
* **Warm-Up Invariant (Constant Across Tiers):** Battery level scales **work-set volume** (and exercise count on Low Battery) only. It must **never** cut, truncate, or skip warm-up sets for any lift included in the session. Low, Half, and Full Battery all run the exact same 4-step warm-up ramp for a given lift and working weight. In Half and Full Battery every planned lift (not just Lift 1) generates its own ramp from its actual working weight (`liftWeights` overrides included), with per-lift counters (`Warm-up • Set {ordinal} of {N}` resets for Lift 2 and Lift 3), and `0` warm-up sets when the working weight is at or below the configured bar weight. Warm-up cards on every lift stay identical (neutral pill, `Smooth, controlled reps` cue, no work-set-only controls such as an `Adjust` action).
* **Stopping Early vs. Switching Modes:** Users who run low on energy mid-session do not need to change battery mode—they use the existing Screen 2 escape hatch (`Bank today & head home`). If at least 1 set has been logged (including warm-up-only), route directly to Screen 5 to bank the session and advance the workout rotation. If 0 sets have been logged, return quietly to Screen 1 without opening Screen 5 or advancing the schedule.
* **Distinction from Effort Logging:** Subjective effort tagging (`Easy` | `Solid` | `Grind`) happens once at session completion (Screen 5), not per set.
* **Text Framing:** States are strictly described as `Low Battery`, `Half Battery`, and `Full Battery`. Visual rendering of the battery state indicator is governed entirely by the style guide.
* **Selection Style (Option A):** Single-select segmented control with no checkmarks; selected state uses mint fill, `1px` emerald border, and bold dark-emerald text. The battery helper line below the tiles is plain muted text with no checkmark, fill, border, radius, or card box (style guide §5.2, §5.15).
* **Compact Helper Line:** Render the active battery description as plain muted helper text directly on the app background—no background fill, border, border-radius, or card padding; `13px` regular/medium weight, left-aligned with the header/greeting, `Secondary Ink` (`#56606B` Light / `#94A3B8` Dark), with compact balanced vertical spacing. Keep the copy compact and single-line for all three states so switching energy levels never wraps or shifts the launch layout.

### C. The First-Set Contract
* **Rule:** The homepage card, Screen 5 forward bookmark, active Workout Set 1, and the widget's Launch/banked next-action preview all derive from the shared `getFirstSetPreview()` helper (next exercise, planned work weight/reps, configured bar weight, and active Plate Profile). Run the scaled warm-up generator first and use `warmups[0]` when present; otherwise use the planned work set. Label the actual first set `Empty bar` when its weight is at or below the bar, `First warm-up` when a warm-up above the bar exists, or `First work set` when no warm-up exists (e.g. default Commercial 70 kg Squat / 20 kg bar -> `Squat — First warm-up`, `5 reps × 30 kg`). Bar weight and plate profile changes in Settings apply immediately when returning home. The home preview and Screen 5 bookmark always stay on the session's opening lift (Lift 1); later lifts still receive their own generated warm-up ramps inside the workout flow. During an in-progress session, the widget instead tracks the current planned next set (including Lift 2/3's first warm-up or a transition-rest upcoming set).
* **Psychological Permission:** Prominent, reassuring messaging: *"Hit just this first set. If you choose to stop right after, you bank the workout. No guilt."* Do not add an empty-bar primer note or footnote on the homepage; the optional cue lives strictly inside the active workout screen above Set 1.

### D. Zero-Math Delta Loading (LIFO Stack)
* **Inventory Registration:** Saved locally from Settings (`Equipment & plates`): bar weight preset/custom and environment inventory (Commercial gym ticked sizes with unlimited pairs, or Home rack pair counts with a live max load). There is no setup wall—defaults are ready to lift immediately.
* **Delta Display:** Shows exact, differential physical actions:
  - `+ 5 kg per side` (default-bar illustration; values follow the configured bar weight and active plate inventory)
  - `− 10 kg per side`
* **Clear bar collapse (4+ plates per side):** `getPlateChange(prevPlatesPerSide, nextPlatesPerSide)` returns `clearBar = true` when `unchangedCount === 0` and `prevPlatesPerSide.length >= 4` (an empty `prev` never sets `clearBar`). `PlateChangeStrip` then replaces the individual circular Remove chips with a single quiet borderless warm-amber `Clear bar` strip and never places `Each side` above it. If plates are also added, `Each side` and the `+ Add` strip render below the `Clear bar` strip with the normal sleeve loading arrow and emerald span bracket (`unchangedCount` is `0`). When stripping all the way to the empty bar (`add` empty), only the `Clear bar` strip renders alongside a bare empty sleeve with no loading arrow or emerald span bracket. Stacks of 1–3 removed plates keep the existing individual LIFO Remove chips. Visual tokens live in the design guide §8.6.
* **Barbell Sleeve Diagram:** Inner-to-outer open-ended plate graphic with distinct weight-color identity, clear outlines, prominent directional add/remove indicators, and physical labels, including the optional `0.5 kg` plate when enabled (no collar rendered; visual tokens governed by the style guide).
* **Hybrid Solver Rules:**
  - *Warm-up Sets:* Use a casual-first percentage ramp scaled down from the first work set (max 4 logged warm-up sets; details in §4 Hybrid Rules) rounded for plate convenience and snapped through the active Plate Profile, respecting Home rack pair limits. The generator runs for every lift in Half/Full Battery (and Low Battery's single lift) using that lift's actual working weight (`liftWeights` overrides included), producing per-lift sets and counters and `0` warm-ups when `workWeightKg <= barWeightKg`. Pair it with an optional uncounted empty-bar primer cue on Screen 2; battery level never changes warm-up volume.
  - *Work Sets:* Anchored clean loading (heaviest plates inside, orderly progression).
  - *Fallback:* If the exact target weight is mathematically impossible with the active inventory (including above Home rack max load), load the nearest achievable barbell load and show `Loading 72.5 kg instead of 73 kg (nearest available)` without mutating stored lift history or planned weights.

### E. Pre-Work Set Breather & Exercise Transition Rest Card
* **Timing:** Runs once between the **final warm-up set** and **`Work set 1`** of each lift whenever the lift has at least 1 warm-up set (skip if the effective working weight equals the configured bar weight and no warm-up sets apply, including below-bar weights clamped to the bar). Intermediate warm-up sets (`1` through `N − 1`) skip the rest screen entirely and advance straight to the next warm-up set on Screen 2.
  - This optional 60-second intra-lift breather is gated by the Pre-work Set Breather preference. The separate Exercise-to-Exercise Transition Rest Card below always appears after Station Shift and uses the normal work-set rest duration.
* **Mechanism:** A short 60-second mental transition pause (45–60s range) before the first working set, styled in Screen 3's calm neutral card family (no amber/yellow theme) with a neutral top context pill, the global sound/cue toggle, a zero-padded `MM:SS` countdown in `Primary Ink`, and a quiet linear shrinking progress bar beneath the clock.
* **Copy:** Present-tense instruction: *"Load up now, then catch your breath."* Quiet target context line: `Work set 1 • {reps} reps × {workingWeight} kg` (e.g., `Work set 1 • 5 reps × 70 kg`). Omit the internal `Delta preview` label and `Next change:` prefix.
* **Live Delta Graphic:** Embed the shared §8 barbell sleeve SVG showing the transition from the final warm-up stack to `Work set 1`'s stack, solved against the active bar weight and plate inventory—slide-in animation (`320ms`, `cubic-bezier(0.16, 1, 0.3, 1)`, respecting reduced motion), prominent vector arrow (`←` or `→`), true Unicode minus (`−`), emerald new-plate span bracket, and the borderless `PlateChangeStrip` rows (Remove strip above Add strip on swaps, `Clear bar` + Add for 4+ plate strip-downs, or quiet `No plate change`). Suppress the quiet helper line beneath the strips on the breather because the target context line and live delta already communicate it; Screen 2 retains the helper-line inclusion/exclusion rules. For a default 70 kg Squat, the warm-up ramp is `30 × 5, 40 × 5, 50 × 3, 60 × 2` and the final warm-up stack is `[5, 5, 5, 5]` in Commercial default inventory; Work set 1 rebuilds a clean 70 kg stack (`[25]`): `clearBar` applies (no unchanged plates, 4 plates per side), so show the quiet `Clear bar` strip above `Each side` / the Add strip (`25`) and keep the emerald `←` arrow and span bracket, with no helper line.
* **Invariant:** Warm-up sets are always strictly lighter than working sets, so the transition from the final warm-up to `Work set 1` always involves a weight increase.
* **Cue & Completion:** Suppress the T-minus 30s ramp-up cue, rest snacks, `+30s`, and missed-rep banner on this short breather so it doesn't interrupt plate loading. At `0:00`, follow the silent rule—transition quietly to `Work set 1` on Screen 2 with no audio or haptics.
* **Control:** Move the action out of the timer card into the standard pinned bottom footer as the primary emerald forward-action button (`#10B981`, `52px` height, `8px` radius, `body-lg` semibold, sentence case): `Loaded — start Work set 1`. Do not render an in-card secondary `Skip to set` button; Screen 3's `Skip rest` remains the quiet neutral secondary control.
* **Work set 1 Handoff:** Leaving the breather—whether via the CTA or silent `00:00` expiry—commits the tracked bar stack to `Work set 1`'s target plates before rendering Screen 2. `Work set 1` therefore renders as an unchanged loaded bar matching Work set 2+ (settled plates at full opacity, no directional arrow, no slide-in animation replay, no plate-change strips, and no helper line). If a lift has 0 warm-up sets (effective working weight equals the configured bar weight), skip the breather and leave `Work set 1` as an empty unchanged bar (`0 → 0`) with no subline.
* **Exercise-to-Exercise Transition Rest Card (Lift N → Lift N+1):** After Lift N's final work set, Screen 4 Station Shift remains as specified in §2.G. Tapping `Continue to {next lift}` does **not** jump directly to Screen 2 and does **not** pre-commit Lift N+1's target plates. Instead it clears the pending station shift and opens a calm transition rest card before Lift N+1's first active set—always, regardless of the Pre-work Set Breather preference. It reuses the breather card's neutral layout, timer display, pinned footer primary CTA, and silent expiry, but uses the app's **normal work-set rest duration** (`03:00`), not the 60-second breather duration, and uses the normal delta preview (so no-change, removal, and empty-bar cases stay accurate rather than being forced into an increase).
  - **Copy & target context:** Context pill `Rest • Next: {nextLiftName}`; prompt *"Switch stations or reset the bar, then take a breather."* (the intra-lift breather keeps `Breather • Next: {liftName}` and *"Load up now, then catch your breath."*). Upcoming line: `Warm-up 1 • {reps} reps × {fmtKg(weightKg)} kg` when the next set is a warm-up, or `Work set 1 • {reps} reps × {fmtKg(weightKg)} kg` when Lift N+1 generated 0 warm-up sets. Footer CTA: `Ready — start {nextLiftName}`.
  - **Delta & sleeve:** The shared barbell sleeve and `PlateChangeStrip` diff Lift N's last completed plate stack → Lift N+1's first set (including the `Clear bar` collapse for heavy full-bar strip-downs; when the next target is the empty bar and `clearBar` applies, render a bare empty sleeve with only the `Clear bar` strip and no loading arrow/span bracket). Intermediate warm-ups and the intra-lift breather continue using the same clearBar contract.
  - **Controls & completion:** Suppress the T-minus 30s cue, rest snacks, `+30s`, and missed-rep banner on this transition card; Screen 3's `+30s` / `Skip rest` controls remain untouched on RestTimerScreen. At the CTA or silent `00:00` expiry, transition to Lift N+1's first active set. Lift N's completed plates remain tracked (no pre-commit), so the active set shows the same transition diff; completing that first set commits its actual warm-up/work plates as usual. Reset `breatherEndsAt`/`pendingStationShift` and leave `restEndsAt` null across the transition.

### F. Multi-Sensory Rest Ramp-Up (The Single-Cue Rule)
* **Purpose:** Defeat attention drift during rest without interrupting the lifter's physical setup, un-racking, or bracing, and completely remove countdown anticipation.
* **The Single-Cue Trigger (at T-minus 30s):**
  - Gentle double-vibration pulse + subtle audio chime (if enabled).
  - Primary directive: *"Time to step up. Get positioned and lift whenever you're ready — don't wait on the timer."*
  - Subtext: *"Put down phone, set your grip, find your footing, and lift when braced. The app will be ready when you return."*
  - This is the single, non-rushed intervention prompting the user to transition physically to the bar on their own timeline.
* **The 0:00 Silent Rule:**
  - When the timer reaches 0:00, **no haptics, no audio, no alarms, and no buzzers**.
  - To protect the lifter's concentration, bracing, and walkout under heavy load, the app remains completely silent and still.
  - The screen quietly transitions to the Active Set view, resting on the bench or floor, waiting for the user to complete their set and return to tap completion.
* **Rest Snacks:** Optional, rotating 20-second low-stakes prompts on the timer screen visible before the T-minus 30s transition:
  - *"Mobility snack: 3 deep bodyweight hip hinges"*
  - *"Bar check: Are collars locked?"*
  - *"Focus: Where are your eyes looking on rep 1?"*
* **Controls:**
  - **Global sound/cue toggle:** Cycles `Sound + haptics` → `Haptics only` → `Silent` → `Sound + haptics` and syncs both ways with the persisted Settings `Feedback` setting (`Sound & haptics` | `Tactile only`). `Tactile only` / `Haptics only` mute audio cues while keeping haptics enabled; the legacy `Silent` state remains reachable through the cycle (Settings stays on `Tactile only`). Omitted on Screen 5.
  - **Rest adjustment (`+30s`):** Adds 30 seconds to the active rest countdown, up to a soft ceiling of `7:00` *(adjust to `5:00` if you prefer tighter sessions)*. At the ceiling, `+30s` disables quietly with no warning, toast, or guilt copy. Do **not** include a `−30s` decrement button.
  - **Skip action (`Skip rest`):** Immediately ends the rest interval and transitions straight to Screen 2 (Active set).
  - **Single-cue edge cases:** Tapping `Skip rest` before `0:30` cancels and suppresses any pending T-minus 30s audio or haptic cue so nothing triggers while un-racking. If `+30s` is tapped after the `0:30` cue has already fired, the cue does **not** repeat for small bumps; it only re-arms if remaining time is pushed strictly past `1:00`.

### G. Station Shift & Transition Scenarios
* **Purpose:** Guide physical transition between exercises with zero guess-work or cognitive fatigue, specifically tailored to weight disparities and gym environments.
* **Environmental Toggle (sticky user preference, Option A single-select, no checkmark):**
  - `[ Same rack ]` vs `[ Separate station ]`
* **No Rack-Hardware Steps:** Station shift plans intentionally omit rack-pin adjustment steps, pin-position numbers, and rack-hardware setup notes—do NOT add rack-pin, hook, or catch-arm notes to any station-shift scenario or screen. Guidance uses only neutral setup instructions (bench into rack, clear bench/standing space, move to press/station/platform). Setup and target weights follow the configured bar weight and active inventory.
* **Scenario 1: Weight Drop / Strip Down (e.g., Squat → Bench Press or Overhead Press)**
  - Context: Target exercise starts much lighter or as an empty bar.
  - Directive: "Drop weight down: Strip bar to empty" when the next target is empty bar; otherwise "Drop weight down: Remove heavy plates for {lift name}".
  - Action steps:
    1. Unload plates: "Remove all plates: slide off the {plates} per side · return plates to tree" (outer-to-inner, actual loaded plates).
    2. Setup (exercise-specific):
       - *If moving to Bench Press:* "Roll flat bench into rack" (Same rack) or "Move to bench station" (Separate station).
       - *If moving from Bench Press to another lift:* "Clear flat bench from rack" (Same rack only).
       - *If moving between Squat and Overhead Press:* "Clear standing space inside rack" (Same rack) or "Move to press station" (Separate station) — do not mention a bench.
    3. Load/keep (only when the next target is loaded): "Add {plates description} per side · {achieved weight} kg for {lift}" or "Keep the {plates description} per side · {achieved weight} kg for {lift}". Skip any redundant final "Load" step when the bar stays empty, letting the "Next:" summary card own that confirmation.
* **Scenario 2: Moving to Floor / Platform (e.g., Bench/Squat → Deadlift or Barbell Row)**
  - Directive: "Transition to ground platform."
  - Action steps:
    1. Clear unload: "Unload rack bar completely: remove the {plates} per side · leave station tidy" (or "Unload rack bar completely · bar is already empty ({barWeight} kg), leave station tidy" when empty).
    2. Platform setup: "Move to floor platform by your rack for {lift} · set up ground bar" (Same rack) or "Move to floor platform for {lift} · set up ground bar" (Separate station).
    3. Plate check: "Next target: Deadlift empty bar (5 reps × {barWeight} kg) · set up ground bar empty" or, for a loaded target, "Next target: Deadlift 60 kg ({plates} on ground bar)".
* **Scenario 3: Direct Transfer / Re-use (e.g., Warm-up weight or Bench → Row)**
  - Directive: "Keep plates loaded (weight matches next target)." or, when plates must change, "Adjust plates for {lift} and reuse your station."
  - Action steps: if the plates differ, "Adjust plates: {solver instruction}"; then neutral setup, "Stay at rack · set up for {lift}" (Same rack) or "Move to {lift} station" (Separate station). No rack-hardware step.
* **Scenario 4: Moving from Bench to Overhead Press (Rack setup shift)**
  - Directive: "Set up at collarbone height. Empty bar setup."
  - Action steps: strip plates if loaded; then "Clear flat bench from rack" (Same rack) or "Move to press station" (Separate station); load only if the next target is loaded. No rack-hardware step.

### H. Shame-Free Failure Handling & RSD Reframing
* **Rule:** Never use judgmental words like `FAILED`, `MISSED`, or `STALLED`.
* **Work Sets Only:** Missed-rep input and stall/deload logic apply strictly to *work* sets. Warm-up sets omit `Hit fewer than 5 reps` and never write to stall or `"Same weight next time"` state (stopping early uses `Bank today & head home`; mis-set weights are handled via weight adjustment).
* **Rep Input (Work Sets):** Primary `Done — 5 reps` + secondary `Hit fewer than 5 reps`, which reveals a neutral 4-button row `[ 1 ] [ 2 ] [ 3 ] [ 4 ]`.
* **Objective Language (Scoped by Screen):**
  - *Screen 3 (transient rest notice, more work sets remaining):* `"Gravity won that rep — set logged. Rest up for the next one."` / `"{logged} of 5 reps logged. Same weight next time."`
  - *Screen 5 (affirmation banner, no `"Rest up"`):* `"Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover."`
* **Automated 3-Stall 10% Deload:** If the same working weight falls short across 3 consecutive sessions, seamlessly reduce the target by 10%: *"Building speed: dropping weight 10% to move the bar fast today."*
* **Deload Floor:** Deloads clamp at the configured bar weight (default `20 kg`), never a hardcoded 20 kg floor.

### I. "The Governor" (Hyperfocus Safeguard) — Deferred to v2
* **v1 status:** Deferred to v2. Screen 5 renders no Governor / Safe Bonus card, toggle, testID, wrapper, divider, or spacing gap on any battery tier (Full, Half, or Low Battery). Do not add an extra-exercise toggle or `"Safe Bonus"` card/copy back to v1 Screen 5; `GovernorCard` and `GOVERNOR_COPY` are removed from v1, along with the store `safeBonusEnabled`/`toggleSafeBonus` wiring. Unrelated side cards such as the deload notice stay unchanged.
* **Legacy tolerance:** Older persisted session records may still contain the optional legacy `safeBonus` field; hydration ignores it silently without throwing or failing schema parsing, and new v1 session logs no longer write it.
* **v2 intent (not part of v1):** One strictly capped 3-minute single assistance movement offered through a toggle using Option A selected styling with no checkbox/checkmark and calm boundary messaging.

### J. Object Permanence & Anchor Triggers
* **Android Widget:** Displays only the very next tiny action, plus a direct tap-to-start trigger. On Launch/banked it uses the next scheduled workout's shared first-set preview (`Next: Squat — 30 kg (5 reps)` for the default Commercial 70 kg / 20 kg bar first warm-up, `Next: Squat — Empty Bar (5 reps × {fmtKg(barWeightKg)} kg)` when Set 1 is the empty bar, or weighted actions such as `Next: Squat — 70 kg (5 reps)`). While a session is in progress (`active`/`breather`/`rest`/`stationShift`), snapshots follow the current planned next set using the active bar weight, plate inventory, and `liftWeights` — including Lift 2/3's first warm-up, an empty-bar work set, or the upcoming set during a transition rest card. Deep links start a session from Launch/banked and preserve an in-progress session (including a `breather`/transition-rest phase) instead of restarting it.
* **Transition Anchors:** Prompt reminders tied to real-world routines (*"Heading home?"*, *"Sneakers on?"*) rather than rigid calendar alarms.
* **Zero-Guilt Notifications:** If untouched for days, avoid "You missed your workout." Instead: *"The bar is right where you left it. Just do 5 empty-bar reps today?"*

### K. Shame-Free Re-entry
* **Automatic & Shame-Free:** The Shame-Free Re-entry Card appears automatically on Screen 1 when the most recent banked session is at least 14 days old (`gapDays >= 14`, computed from the last session's `bankedAt` timestamp), the current tier is not dismissed for that session's stable key (`getReentrySessionKey(lastSession)`), and at least one lift in the active program's actual Workout A/B lift list resolves to a lower suggested weight. There is no toggle, no settings control, no streak/absence count, and **no exact elapsed day count anywhere in UI copy**. The optional `Gentle check-in` notification under gentle reminders in Root Settings is separate.
* **Fixed 3-Tier Ladder (`getReentryTier`):**
  - `14–27` days: `dropPct = 0.10` (`couple-of-weeks`) → headline `Been a couple of weeks`, pill `−10%`, primary CTA `Ease back in (−10%)`.
  - `28–59` days: `dropPct = 0.20` (`little-while`) → headline `Been a little while`, pill `−20%`, primary CTA `Ease back in (−20%)`.
  - `60+` days: `dropPct = 0.30` (`fresh-start`) → headline `Welcome back — fresh start`, pill `−30%`, primary CTA `Ease back in (−30%)`.
- Hidden (`null`) for fewer than 14 days, 0 banked sessions, a future/invalid `bankedAt`, a matching `dismissedReentryForSessionId === getReentrySessionKey(lastSession)`, or when every lift in the rotation already resolves at or above its current weight (e.g., all lifts at the bar).
* **Weight Suggestion (`getReentryWeightKg(currentWeightKg, barWeightKg, dropPct, plateProfile)`):** If `currentWeightKg <= barWeightKg`, return `barWeightKg`. Otherwise compute with integer grams or `+ 1e-9` epsilon: `raw = currentWeightKg × (1 − dropPct)`, `added = max(0, raw − barWeightKg)`, `flooredAdded = floor((added + 1e-9) / 5) × 5`, `target = barWeightKg + flooredAdded`. Snap `target` **downward** to the nearest loadable weight in `[barWeightKg, target]` for the active Plate Profile: first pass uses plates `>= 2.5 kg`; fall back to `1.25 kg` / `0.5 kg` micro-plates only if no `>= 2.5 kg` load fits above the bar; otherwise return `barWeightKg`. The formula is authoritative (e.g., `70 kg` on a `20 kg` bar at `−10%` → `60 kg`; `70 kg` on a `7 kg` bar → `62 kg`; `52 kg` on a `7 kg` bar → `42 kg`; Home Rack `1×20 + 1×10`, bar `20 kg`, work `80 kg`, `−10%` → target `70` snaps down to `60 kg`).
* **Dismissal & Persistence:** Derive one stable, deterministic session key with `getReentrySessionKey(lastSession)`: prefer a non-empty trimmed `lastSession.id`; otherwise fall back to `String(lastSession.completedAt ?? lastSession.bankedAt)`. Store `dismissedReentryForSessionId` in reactive session state and under `tiny-lifts/reentry-dismissal/v1` (`{ "dismissedReentryForSessionId": "session-2" }`; clearing removes the key). Only a dismissal matching the current session key hides the card; a stale id from an older session never hides a new tier. **All three actions set `dismissedReentryForSessionId = sessionKey` immediately and persist (never clear it):** `Ease back in` updates all unique program lift baselines, sets dismissal, persists progression, refreshes the first-set preview/sleeve live, and shows its confirmation; `Keep current weights` sets dismissal only without changing weights; multi-lift `Save weights` writes all baselines, sets dismissal, persists progression/dismissal, closes the sheet, refreshes the preview/sleeve, and shows its confirmation. Do not manually clear dismissal in these handlers—it naturally stops matching once a new workout banks and produces a new key. Dismissal survives reload for the same session key.
* **In-Place Confirmation & Collapse:** After any of the three actions, do not snap the card away instantly. Hold a lightweight local `reentryAck` (`kind: 'kept' | 'eased' | 'custom'`) and render a compact single-row neutral confirmation card in the same conditional slot, with no full action buttons visible (prevents double-tapping `Ease back in`):
  - `Keep current weights`: `"Got it — keeping your current weights."` + subtle inline `Undo` link (borderless, muted emerald `#059669` Light / `#34D399` Dark, compact row height with an invisible `>= 44px` hit area). Tapping `Undo` clears the active timer, resets `dismissedReentryForSessionId = null` in reactive state and storage, and restores the full re-entry card.
  - `Ease back in`: `"All lifts eased back — ready when you are."` (no Undo; updated entry card and sleeve below confirm the new weight).
  - Multi-lift `Save weights`: `"Weights saved — ready when you are."` (shown after the sheet closes; no Undo).
  Confirmation styling: neutral card surface matching the app (`#FFFFFF` / `1px solid #DDE3E8` Light; dark card surface/hairline Dark), compact single-row padding, `13–14px` muted/primary text, no checkmarks, no emerald border, no toast overlay. Dismissal and weight writes persist immediately on tap so closing/reloading mid-animation remembers the choice. After `~2500ms`, smoothly collapse the confirmation height and fade opacity out (`240ms`, respecting reduce motion), then clear `reentryAck` so `Quick prep (optional) · 0/4` sits cleanly beneath the greeting with zero leftover gap; clean up active timers on unmount.
* **Homepage Placement & Card:** Conditional slot directly below the greeting `"Welcome back. Zero pressure today."` and directly above `Quick prep (optional) · 0/4`; when hidden, render nothing with zero wrapper/gap. The card is White (`#FFFFFF` Light / Dark card surface) with a `1px` border (`#DDE3E8` / `#26303B`), `16px` radius, and balanced padding. Header: bold headline left + borderless neutral pill right (`−10%`/`−20%`/`−30%`, `#F1F5F9` fill / `#475569` text Light, `#1E2630` / `#CBD5E1` Dark, no border). Body copy: `"Easing down slightly helps your first session back feel smooth. Adjust all lifts, keep going as-is, or pick your own weights."` Inline preview line (`13px` medium, `tabular-nums`, opening lift only, omitted if unchanged): e.g. `Squat: 70 kg → 62 kg` using `fmtKg`. Actions stacked full-width: primary emerald `Ease back in (−10%)`/`(−20%)`/`(−30%)` updating every unique lift in the active program's actual Workout A and B lists to its suggestion (never hardcoded mockup lifts), setting dismissal for the current session key, persisting progression, refreshing the first-set preview/sleeve, and showing the eased confirmation; secondary neutral outline `Keep current weights` (Light `#FFFFFF` fill / `1px #CBD5E1`; Dark card fill / existing neutral border; never emerald) setting dismissal only and showing the keep confirmation with Undo; quiet centered `13px` secondary-ink text link `Pick my own weight…` (`>= 44px` tap height, no underline/box) opening `WeightAdjustSheet` in multi-lift mode. Re-evaluate live when the bar weight, Plate Profile, or lift weights change in Settings/state. All re-entry copy/formatters/policy live in `src/copy/reentryCopy.ts`.
* **Retired Mockup Artifacts:** Do not reintroduce the stale dimmed-backdrop artifacts: no bordered `Low Battery` helper box (the battery helper stays plain muted text on the canvas), no `Last session banked` card, no `Keep the ... on the bar` helper line, and no `←` loading arrow on the homepage barbell sleeve.

### L. Local-Device Settings & Equipment Profile
* **Persistence & Defaults:** Settings persist locally on the device (AsyncStorage), hydrate before the app renders, and normalize corrupt or older payloads to valid defaults. Defaults are ready to lift immediately—no setup wall or onboarding gate—and Root Settings displays the quiet caption `Progress is saved on this device.`
* **Schema & Defaults:**
  - `theme`: `light | dark | system`; default `system`. Applies immediately and persists; `system` follows the device color scheme (dark fallback).
  - `feedback`: `sound_and_haptics | tactile_only`; default `sound_and_haptics`. `Tactile only` mutes audio cues while keeping haptics enabled; syncs both ways with the existing sound/mute toggle and cue cycle; persists immediately.
  - `equipment.environment`: `commercial | home`; default `commercial`. Commercial and Home rack inventories persist independently, so switching preserves the other mode.
  - `equipment.barWeightKg`: Active bar weight used everywhere; default `20`. Derived from the selected preset or the last valid custom value.
  - `equipment.barWeightPreset`: `20 | 15 | 10 | custom`; default `20`.
  - `equipment.customBarWeightKg`: Last valid custom weight (valid `> 0` and `≤ 50 kg`); default `20`.
  - `equipment.commercialPlates`: Default `[25, 20, 15, 10, 5, 2.5, 1.25]` (`0.5` off; unlimited pairs for each active size; an empty list means bar-only).
  - `equipment.homePlatePairs`: Default `{25: 0, 20: 1, 15: 0, 10: 1, 5: 1, 2.5: 1, 1.25: 1, 0.5: 0}` → `97.5 kg` max with a `20 kg` bar; `maxLoadKg = barWeightKg + Σ(size × 2 × pairs[size])`; each size accepts integer pairs `0–20`.
  - Gentle reminder flags: `heading-home`, `sneakers-on`, and `reengagement`; all default off and persist separately in `tiny-lifts/notification-preferences/v1`. Their controls live in Root Settings; preference, permission, and notification scheduling logic is unchanged.
* **Settings Entry & Screens:** The Launch header gear (`Open settings`) opens Root Settings; the entry is shown on Launch only. Root Settings contains four sections in fixed order: three cards (Appearance, Feedback, Equipment & plates summary row) followed by the Gentle reminders section (section heading and subtitle above one inline three-row toggle card), plus the centered local-save caption. Equipment & plates contains three cards (Environment, Bar weight, Available plates); Cards 1 and 2 keep identical vertical starting positions when switching environments, and shorter viewports scroll vertically.
* **Theme & Feedback Behavior:** Theme selection applies immediately across canvas, cards, text, controls, and status bar and persists. Feedback selection writes the persisted setting, active cue mode (`sound-and-haptics` / `haptics-only`), and legacy audio-mute state together; choosing either option unmutes, and the speaker/mute toggle switches between `Sound & haptics` and `Tactile only` both ways. The active-screen 3-state cue cycle (`Sound + haptics` → `Haptics only` → `Silent` → `Sound + haptics`) still works: entering `Haptics only` selects `Tactile only` in Settings, while entering `Silent` keeps `Tactile only` selected and audio muted so the legacy silent state remains reachable through the cycle without adding a third Settings option.
* **Equipment Behavior:** All equipment changes persist and apply live to warm-ups, solvers, delta previews, labels, station shift, Screen 5 next-up, and the widget. Commercial gym defaults include every standard size except `0.5 kg`; each size can be toggled freely, including enabling `0.5 kg` or unticking every size for bar-only lifting. Home rack defaults allow one pair each of `20`, `10`, `5`, `2.5`, and `1.25 kg` (`97.5 kg` max with a `20 kg` bar); each size supports `0–20` pairs and updates max load live. Custom bar weight keeps the last valid value for calculations while input is invalid and shows the quiet note `Enter 0.5–50 kg` on invalid blur; the draft stays as typed (no snapping), and re-selecting `Custom` restores the last valid value. No setup is required before the first lift.
* **Gentle Reminders Behavior:** Gentle reminders render only in Root Settings—never on Launch. The section heading is `Gentle reminders` (no `(optional)` suffix and no summary count) with subtitle `Tied to your routine. Zero pressure, no counts.` above one non-collapsible card with three rows: `Heading home?` / `A quiet question on the way home.`, `Sneakers on?` / `A gentle nudge before the day starts.`, and `Gentle check-in` / `A friendly hello after a few days off. No catch-up needed.` Each row has a pill toggle switch; there are no checkmarks, mint row fills, emerald row borders, chevrons, accordion rows, or nested borders. Toggling calls the existing notification preference store actions, requests permission when enabling, schedules or cancels notifications, and persists immediately; timing and permission behavior stay unchanged (no new time pickers).

### M. Weight Adjustment Sheet & Active Work-Set `Adjust`
* **Shared `WeightAdjustSheet` Bottom Sheet (`src/components/WeightAdjustSheet.tsx`):** Reusable full-screen `Modal` overlay with a dimmed scrim, `24px` rounded top corners, centered drag handle, × close icon (`>= 44px` target), backdrop tap, Escape/hardware-back dismissal (`onRequestClose` plus web keydown), focus management on open (focuses the close control), `accessibilityViewIsModal`, accessible roles/labels, and `tabular-nums` on all numeric values. Light surface `#FFFFFF` / scrim `rgba(15, 23, 42, 0.45)`; Dark elevated sheet surface `#1B232C` / scrim `rgba(0, 0, 0, 0.6)`. Keyboard-free stepping uses the sorted unique loadable weights from `getWeightAdjustStepsKg` for the active Plate Profile (including stocked `1.25 kg` / `0.5 kg` micro-plates; Home Rack capped at `maxLoadKg`; Commercial capped at `max(300, currentWeightKg + 40)`). Disable `−` at the bar/lowest step and `+` at the profile/cap max. All stepper buttons are `>= 44×44` (`44×44` rows, `56×56` single-lift hero) with soft `#F1F5F9` fill / `#334155` icon Light and `#1E2630` / `#CBD5E1` Dark, no border, clear disabled opacity/accessibility state. A code comment marks the seam where future per-lift custom progression increments (e.g., `+1`/`+2 kg`) or custom plans can supply alternate steps.
* **Multi-Lift Mode (`Pick your weights`):** Header bold `Pick your weights` + ×; subtitle `Steps match your available plates.` Scrollable list grouped by quiet muted `Workout A` / `Workout B` eyebrows derived from `PROGRAMS[programId]` actual lifts (shared lifts such as Squat appear once, under Workout A) with thin dividers (`#EEF2F5` Light / `#26303B` Dark). Each row shows bold sentence-case exercise name + small muted `Was {fmtKg(baseline)} kg` only while the draft differs from the stored baseline, and a right-side `−` button, bold tabular `{fmtKg(weight)} kg`, `+` button. Rows prepopulate with `getReentryWeightKg(...)` suggestions. Pinned footer: solid emerald `Save weights` + quiet centered `Cancel`. `Save weights` writes all program baseline weights, records dismissal for `getReentrySessionKey(lastSession)`, persists progression/dismissal, closes the sheet, and refreshes the homepage preview/sleeve. `Cancel`, backdrop tap, ×, or Escape/hardware back closes without saving and leaves the re-entry card visible and weights unchanged.
* **Single-Lift Mode (`Adjust working weight`):** Header bold sentence-case `{exerciseName}` + ×; quiet muted subtitle `Adjust working weight`. Fixed-geometry layout prevents sheet jumps while tapping: the 3-column stepper uses fixed side tracks (`56px` each) around a flexible centered readout (`flex: 1`, `minWidth: 0`, single-line `tabular-nums`) so `−`/`+` never shift across narrow/wide values; the `Was {fmtKg(baselineKg)} kg · Reset` row is locked at `28px` tall with Reset inline (`minHeight: 0`, zero padding, inherited line-height, expanded invisible hit area via `hitSlop`) and conditionally rendered only while dirty; the compact live sleeve preview frame has a fixed height matching the tallest plate (loaded and `EmptyBarSleeve` share one footprint), and the `Each side: …` / `Empty bar` caption reserves a two-line minimum height (top-aligned, centered text). When dirty, Reset restores the baseline. Live compact barbell sleeve preview reuses the shared renderer with the target stack settled as unchanged (no `←` loading arrow and no emerald span bracket; bare `EmptyBarSleeve` when weight is the bar). Caption directly beneath: `Each side: {plates.map(fmtKg).join(' + ')} kg` or `Empty bar` when zero plates. Quiet centered note: `Updates this set and remaining sets today.` Pinned footer: solid emerald `Apply weight` + quiet centered `Cancel`. `Apply weight` calls `applyWeightAdjustments({ [liftId]: weightKg })` (no dismissal options), updating the stored baseline for that exercise and the current + remaining uncompleted work sets today; completed sets keep their captured `targetWeightKg` and solved `achievedWeightKg`; the active card recomputes sleeve, `platesPerSide`, and `PlateChangeStrip` diff against the previous completed set's plates with no toast/confirmation modal. Cancel/backdrop/×/Escape leave weights unchanged.
* **Active Work-Set `Adjust` Trigger:** Rendered only on active **work-set** cards (never warm-up cards on any lift, breather/transition rest, rest timer, or station shift). A quiet borderless ghost button flush right on the same row as the bold exercise heading: small pencil icon (`react-native-svg`) + `Adjust` (`13px` medium, `#56606B` Light / `#94A3B8` Dark, no fill/border/green tint, `>= 44px` tap target, `accessibilityLabel="Adjust working weight"`). Tapping opens `WeightAdjustSheet` single-lift mode initialized to the current work-set weight and stored/current work-set baseline. No `Keep the ... on the bar` helper line returns. Screen 5 top-lift/volume math remains derived from actual logged sets: each completed set records its captured `targetWeightKg` and the plate solver's actual `achievedWeightKg`, and `effectiveSetWeightKg` resolves `achievedWeightKg` first (then `targetWeightKg`, then legacy warm-up/work fallbacks) for rows, differing-weight grouping, PR comparisons, the top-lift medallion, and volume.

---

## 3. Screen-by-Screen User Flow

### Screen 1: Launch & Energy Triage
1. **Top Header:**
   - Program context: `StrongLifts 5x5 • Workout A`
   - App branding: `Tiny Lifts`
   - Subtitle: *"Welcome back. Zero pressure today."*
   - Settings entry: `48×48` gear button (`Open settings`) in the top row beside the global sound toggle; opens Root Settings. Shown on Launch only—never on Active Set, Breather, Rest, Station shift, or Screen 5.
   - No homepage carryover card: do not render a `Last session banked` card, text line, banner, or placeholder between the greeting and Quick prep. The automatic Shame-Free Re-entry Card (§2.K) is the only conditional slot here: when active it renders directly below the greeting and directly above `Quick prep (optional) · 0/4`; when hidden it renders nothing with zero gap. Persisted session history, last-session effort/note, and `bankedAt` timestamps remain stored for Screen 5 and re-entry tier evaluation.
2. **The 2-Minute Runway (Optional Prep):**
   - Optional and collapsed by default directly beneath the greeting (or directly beneath the active re-entry card slot; never below a carryover card or placeholder); never placed above the app title and never gates the first lift.
   - Expands on demand to four short toggles: `Water` | `Shoes` | `Audio` | `Rack` (showing completion progress from `0/4` to `4/4`).
   - Collapses again when toggled or automatically once all four items are checked.
   - Visual treatment and layout are governed by the style guide.
3. **Energy Triage (Launch Only):**
   - Three-option selector shown once at workout launch before lifting begins:
     - `Low Battery`: 1 Lift • ~10 min • 1 top set • Go home guilt-free
     - `Half Battery`: 3×5 Reduced • ~30 min • 3 sets • Half fatigue
     - `Full Battery`: 5×5 Standard • ~55 min • Full program
   - The active battery description is a plain muted helper line directly on the app background below the tiles—no background fill, border, border-radius, or card padding; `13px` regular/medium weight, left-aligned, `Secondary Ink` (`#56606B` Light / `#94A3B8` Dark), with compact balanced spacing above and below. No passive emerald-bordered boxes remain on Screen 1; emerald borders/fills stay reserved for the selected battery tile and other active controls. Copy stays compact and single-line across all three states: `Low Battery: 1 top work set, guilt-free.` | `Half Battery: Reduced volume, half the fatigue.` | `Full Battery: Full program, standard volume.`
   - Sets the starting session scope; do not re-prompt during active sets, rest, or station shifts.
   - Visual rendering of the battery state indicator is governed by the style guide.
4. **Homepage First-Set Card (shared `getFirstSetPreview()`):**
   - Header: `{exerciseName} — {firstSetLabel}` where the label comes from the actual first logged set: `Empty bar`, `First warm-up`, or `First work set`.
     - 70 kg Squat / 7 kg bar -> `Squat — First warm-up`, `5 reps × 27 kg` (loaded sleeve showing 10 kg per side).
     - 30 kg OHP / 20 kg bar -> `Overhead press — Empty bar`, `5 reps × 20 kg` (bare sleeve).
     - 20 kg Squat / 20 kg bar -> `Squat — Empty bar`, `5 reps × 20 kg` (bare sleeve; 0 warm-up sets after Start).
     - 100 kg Deadlift / 20 kg bar -> `Deadlift — First warm-up`, `5 reps × 40 kg` (loaded sleeve showing 10 kg per side).
     - 22.5 kg work / 20 kg bar with no warm-up loadable below work weight -> `Squat — First work set`, `5 reps × 22.5 kg` (loaded sleeve).
   - Hero metric: `{reps} {reps === 1 ? 'rep' : 'reps'} × {fmtKg(weightKg)} kg` (`fmtKg` strips trailing `.0`).
   - Graphic: Reuse the active barbell sleeve renderer fed by `platesPerSide` from the same Plate Profile loader (preferring `>= 2.5 kg` plates for warm-ups), matching the displayed weight and using a bare sleeve when weight equals the bar; keep existing IWF plate colors and flat styling in both themes (no caption beneath the graphic).
   - Reassurance: *"Hit just this first set. If you choose to stop right after, you bank the workout. No guilt."* No empty-bar primer note or footnote on the homepage.
   - Equipment metadata: none. Rack-pin, hook, and catch-arm setup notes are intentionally omitted from Launch (and everywhere else); do not add them back. Neutral setup guidance appears only in Station shift (§2.G).
5. **Actions:**
   - Primary: `Start first set` across all states
   - Secondary: `View full overview`
   - Context footer: `Squat first • Bench next • Row last`
6. **Screen End:** Launch ends cleanly beneath `Start first set` with balanced bottom safe-area padding. Do not render a reminder accordion, toggle switches, chevrons, counts, or reminder helper text on Launch; gentle reminder controls live in Root Settings (Screen A).

### Screen 2: Active Set (Work Set 1 Example)
1. **Top Header:**
   - `StrongLifts 5×5 • Workout A`
   - Borderless active status pill (`Warm-up • Set 1 of 4` or `Work set • Set 1 of 5`) above the exercise heading (`Squat`); never prefix the pill with the lift name. Warm-up counters are per lift (`Warm-up • Set 1 of 4` resets for Lift 2 and Lift 3), and warm-up cards on every lift stay identical to Lift 1: neutral pill, `Smooth, controlled reps`, and no `Adjust` control (reserved for work sets). On work-set cards only, place the quiet borderless ghost `Adjust` trigger (pencil icon + `Adjust`, `13px` medium secondary ink, `>= 44px` target, `accessibilityLabel="Adjust working weight"`) flush right on the same row as the bold exercise heading; tapping opens `WeightAdjustSheet` single-lift mode (§2.M).
2. **Primary Target:**
   - Giant display: `5 reps × 70 kg`
   - Subtext: Warm-up sets show the quiet `Smooth, controlled reps` cue (`13px`, `Secondary Ink` `#56606B` / `#94A3B8`); do not echo `Target: {reps} clean reps` beneath the giant display. Work sets omit the redundant rep-target echo and preserve only genuinely informative cues (progression notes, missed-rep instructions, or rest guidance) if present.
   - **Optional Empty-Bar Primer Cue (First Warm-Up Set of Every Qualifying Lift):** Quiet inline muted note directly above the first warm-up set on Lift 1, Lift 2, or Lift 3: `Optional: 5–10 reps with the empty bar ({fmtKg(barWeightKg)} kg).` Show only when that lift has at least 1 warm-up set, its first generated warm-up is at least 10 kg above the bar (`warmups[0].weightKg >= barWeightKg + 10`), and the exercise is not Deadlift (match by id/slug or case-insensitive name). Strictly non-interactive and uncounted: no checkbox/completion state, never logged as a set or counted in work-set totals (actual logged warm-up reps still count in Screen 5's warm-up-inclusive volume). Hidden on 0 warm-up sets and on later warm-up sets.
3. **Delta Loading Card:**
   - Header: `Barbell sleeve (per side): 25 kg`
   - Visual: Horizontal open-ended barbell sleeve showing the target stack. Added plates slide on from the right with a single prominent inward `←` arrow above the bare sleeve stub; swaps never draw ghost outgoing plates over incoming plates; pure removals shift outgoing plates right with a dashed red outline, legible labels, and one outward `→` arrow over the bare stub (no per-plate green/red borders, capsule badges, bottom underlines, or collar; exact dimensions in the style guide).
- Explicit instruction: Use the shared `getPlateChange(prevPlatesPerSide, nextPlatesPerSide)` common-prefix LIFO diff and the borderless `PlateChangeStrip` (`Each side` label + Remove strip above Add strip with individual circular mini-plate chips, no `×` shorthand; or a quiet `No plate change` line when nothing changes). When `clearBar` is true (no unchanged plates and 4+ plates per side on the previous stack), collapse the Remove chips into one quiet, full-width, left-aligned borderless warm-amber `Clear bar` strip with no `Each side` above it; if plates are also added, render `Each side` + the full-width Add strip below the `Clear bar` strip (the sleeve keeps the add arrow and emerald span bracket). When the target is the empty bar and `clearBar` is true, show only the full-width `Clear bar` strip with a full-width bare empty sleeve at the same height/spacing as a loaded sleeve and no loading arrow or span bracket. Use a true minus sign (`−`, U+2212) in `− Remove`; strips are borderless amber Remove (or `Clear bar`) above mint Add, and the green loading arrow plus emerald new-plate span bracket inside the barbell graphic stay unchanged. Do **not** render a `Keep the ... kg on the bar` or `Slide off ...` helper line beneath the strips in any state—the strips already show every plate individually; on empty unchanged bars (`0 → 0`), the strip shows only the quiet `No plate change` line with no arrows or span bracket. Only a genuine nearest-achievable rounding caption remains as a quiet caption beneath the sleeve.
   - Breather handoff: After the final warm-up's Pre-work set breather (§2.E), `Work set 1` arrives with its target stack already committed—render it as a settled unchanged bar (no plate-change strips, directional arrow, slide-in replay, or helper line), matching Work set 2+.
   - Exercise transition handoff: After Lift N's Station Shift and Exercise Transition Rest Card (§2.E/§2.G), Lift N+1's first active set keeps Lift N's completed plate stack until that set is completed, so it shows the same transition diff (including `Clear bar` / empty-bar sleeve handling). Completing the first set commits its actual warm-up/work plates for the following set.
    - Dynamic loading: Solver target stacks and deltas use the configured bar weight and active plate inventory. If the exact target is unavailable (including above Home rack max load), the headline keeps the planned target, the sleeve loads the nearest achievable stack, and a quiet caption shows `Loading {achieved} kg instead of {requested} kg (nearest available)`; stored progression and `liftWeights` history are never mutated. If a planned working weight is below the configured bar weight, session display/calculation clamps it to the bar (empty bar, no warm-ups) without overwriting stored lift history.
4. **Equipment Metadata:**
   - None. Do not add rack-pin, hook, or hardware setup notes to Active Set; neutral setup guidance lives only in Station shift (§2.G).
5. **Actions (Pinned Stable Footer):**
   - *Warm-up sets (0–4 generated sets):*
     - Primary: `Done`
     - Escape hatch: `Bank today & head home` (direct exit permission; routes to Screen 5 if ≥ 1 set is logged, or quietly back to Screen 1 if 0 sets are logged—never leaves Screen 2 hanging on a missed-rep banner)
     - Omit `Hit fewer than 5 reps`. Warm-up sets never write to missed-rep, stall, or `"Same weight next time"` state.
     - *Warm-up subtext:* Show the quiet `Smooth, controlled reps` cue (`13px`, `Secondary Ink`) on every warm-up set instead of an echoed rep-target line. Never assume Set 1 is the empty bar.
      - *Warm-up progression rule:* Every lift with warm-ups uses its own per-lift counters (`Warm-up • Set {ordinal} of {N}` starts at 1 for Lift 1, Lift 2, and Lift 3) and identical warm-up cards. Tapping `Done` on warm-up sets `1` through `N − 1` advances directly to the next warm-up set on Screen 2 (no rest screen). Tapping `Done` on the **final** warm-up set (`N`) transitions to the Pre-work set breather (§2.E) before `Work set 1` when that preference is enabled; otherwise the normal rest timer runs.
      - *0–4 set handling:* Show only the generated sets in order with accurate per-lift count/indexing (`Warm-up • Set {ordinal} of {N}`). With 0 warm-up sets, hide the warm-up block/cue/empty-bar primer and open straight on `Work set 1` with no empty state or blank card. Leave Screen 5 layout untouched: omit `· incl. warm-ups` when 0 warm-up sets are logged and sum actual logged warm-ups + work sets when 1+ warm-up sets are logged; work-set counts and top-lift metrics exclude warm-ups from every lift.
   - *Work sets (including Low Battery's `Work set • Set 1 of 1`):*
     - Quiet heading-row `Adjust` trigger (work sets only; never on warm-ups, breather, rest, or station shift): opens single-lift `WeightAdjustSheet`; `Apply weight` updates the exercise's stored baseline weight and the current + remaining uncompleted work sets today, refreshes sleeve/`platesPerSide`/`PlateChangeStrip` diff against the previous completed set (including `Clear bar` collapse and bare empty-sleeve rules), leaves completed sets and their captured `targetWeightKg`/`achievedWeightKg` untouched, and shows no toast or confirmation modal (§2.M).
     - Primary: `Done — 5 reps` (one tap advances the set; fixed footer so it never shifts between sets or exercises)
     - Secondary: `Hit fewer than 5 reps` (reveals neutral rep picker grid: `[ 1 ] [ 2 ] [ 3 ] [ 4 ]`)
     - Escape hatch: `Bank today & head home` (direct exit permission)
     - If `< 5` reps is logged on the **final** work set of the session (no more work sets remain), advance cleanly to Screen 5 rather than remaining on Screen 2 with `"Rest up"` copy and active logging buttons.
   - Visual styling and 3-tier hierarchy are governed by the style guide.
6. **Incoming-Set Clean Slate & No Check-Ins:**
   - Never display a missed-rep banner on Screen 2; leaving rest (timer completion or `Skip rest`) clears any transient banner state.
   - Do not display energy-level selectors, mood checks, or RPE prompts on this screen.

### Screen 3: Multi-Sensory Rest Timer & Delta Preview
1. **Context:** Full rest interval between **work sets** (`Work set 1` through `M − 1`, default `03:00`). Intermediate warm-up sets bypass this screen; the final warm-up uses the shorter Pre-work set breather (§2.E) before `Work set 1`. Exercise-to-exercise transitions use the separate Exercise Transition Rest Card (§2.E) with this same normal rest duration and its own pinned CTA/expiry affordance; Screen 3's `+30s`/`Skip rest` controls stay unchanged here.
2. **Visual Timer:** Countdown timer ticking down (e.g., `03:00`).
3. **Delta Preview:**
   - `Keep current weight on bar for Set 2` or `Next change: + 2.5 kg per side`
   - Solved against the configured bar weight and active plate inventory. If the upcoming target needs rounding, show the quiet caption `Loading {achieved} kg instead of {requested} kg (nearest available)` beneath the instruction.
4. **Active Rest Snacks (Active before T-minus 30s):**
   - Small, rotating prompts:
     - *"Active rest: 3 deep hip hinges"*
     - *"Bar check: Are collars tight?"*
     - *"Focus check: Where will your gaze rest on rep 1?"*
5. **The Ramp-Up Trigger (At T-minus 30s):**
   - Gentle double-pulse vibration + subtle audio chime.
   - Primary instruction: *"Time to step up. Get positioned and lift whenever you're ready — don't wait on the timer."*
   - Subtext: *"Put down phone, set your grip, find your footing, and lift when braced. The app will be ready when you return."*
6. **Rest Complete (At 0:00):**
   - Silent transition. No haptics, no audio alerts.
   - The app quietly displays Screen 2 (Active Set), resting waiting for the lifter to finish their set and return to tap completion.
7. **Rest Controls:**
   - `+30s` (adds 30 seconds up to the `7:00` soft ceiling; disables quietly at max; no `−30s` button).
   - `Skip rest` (cancels any pending T-minus 30s cue and returns immediately to Screen 2).
   - Layout and visual treatment are governed by the style guide.
8. **Missed-Rep Feedback (Transient):**
   - Display **only** during rest immediately following a missed *work* set when at least one more work set remains.
   - Copy: `Gravity won that rep — set logged. Rest up for the next one.` / `{logged} of 5 reps logged. Same weight next time.` (do not repeat `"next time"` on both lines).
   - **Lifecycle:** Clear this banner state when rest completes or `Skip rest` is tapped so it never leaks onto Screen 2 or into Screen 5.
   - Visual treatment is governed by the style guide.

### Screen 4: Station Shift & Transition
1. **Context:** Moving between exercises (e.g., Squat → Bench press).
2. **Header:**
   - Context pill: `Station shift • Squat → Bench press`
   - Title: `Moving from Squat to Bench press`
3. **Environment Segment Selector:** `[ Same rack ]` | `[ Separate station ]` (sticky single-select, Option A with no checkmark).
4. **Contextual Action Plan (Following §2.G exercise-specific rules):**
   - No rack-pin adjustment steps, pin-position numbers, or rack-hardware setup copy appear in any transition.
   - *If drop-down (e.g., Squat 70 kg → Bench press Empty bar, default 20 kg):*
     - Unload directive: `"Drop weight down: Strip bar to empty"`
     - Plate guidance (LIFO outer-to-inner order): `"Remove all plates: slide off the {plates} per side · return plates to tree"` (outer-to-inner, actual loaded plates).
     - Neutral setup: `"Roll flat bench into rack"` *(if Same rack)* or `"Move to bench station"` *(if Separate station)* — never mention a flat bench on transitions that do not involve Bench press. Moving from Bench press to another lift clears the bench only in Same rack; Squat ↔ Overhead press uses `"Clear standing space inside rack"` or `"Move to press station"` with no bench mention.
     - Omit any redundant `Load` step when the bar stays empty; let the `Next:` summary card own that confirmation. If the next target is loaded, include the solver's load/keep step (e.g., `"Add 5 kg plate per side · 25 kg for bench press"`).
   - *If floor transition (e.g., Bench/Squat → Deadlift/Row):*
     - Clear unload: `"Unload rack bar completely: remove the {plates} per side · leave station tidy"` (or the quiet already-empty variant with the configured bar weight)
     - Platform guidance: `"Move to floor platform by your rack for {lift} · set up ground bar"` (Same rack) or `"Move to floor platform for {lift} · set up ground bar"` (Separate station)
     - Weight prep: `"Next target: Deadlift empty bar (5 reps × 20 kg) · set up ground bar empty"` (default bar; `{barWeight}` follows Settings) or loaded `"Next target: Deadlift 60 kg (20 kg big plates on ground bar)"`
5. **Next-Lift Summary Card:** e.g., `Next: Bench press — Empty bar (5 reps × 20 kg)` with empty-bar subtext `Bar is empty (20 kg) and ready.` (`{fmtKg(barWeightKg)}` follows Settings; loaded targets show achieved weight; plain gym-floor copy, no internal state jargon).
6. **Primary Action:** `Continue to Bench press`
7. **Continue → Transition Rest:** Pressing `Continue to {next lift}` clears `pendingStationShift` and opens the normal-duration Exercise Transition Rest Card (§2.E) before Lift N+1's first active set; it does not pre-commit the next target plates. The rest card shows `Rest • Next: {next lift}`, transition copy, the upcoming `Warm-up 1` / `Work set 1` target line, and a clearBar-aware sleeve + `PlateChangeStrip` diff from Lift N's last completed stack. The CTA or silent `0:00` expiry then opens Lift N+1's first active set with that same diff still visible; completing the first set commits its actual plates.

### Screen 5: Session Complete & "Banked" Payoff
1. **Header & Affirmation:**
   - Session context pill: e.g., `Low Battery session • Workout A`.
   - Title: `Workout banked.` (`28px` extra-bold Figtree, primary ink `#12161A` / `#F8FAFC`). **No subtitle.**
   - Directly below the title: soft green affirmation banner with a checkmark prefix and one rotating anti-shame affirmation (visual treatment in the style guide). Display **one** message only—never stack a separate missed-rep banner.
     - **Affirmation pool:** Exactly these 12 quotes, in order, live in `DOPAMINE_SNACKS` (aliased as `SESSION_AFFIRMATIONS`) in `src/copy/ledgerCopy.ts`:
       1. `Inertia: defeated. You got under the bar today. Future you says thanks.`
       2. `Even the smallest deposit earns interest. Banked. Go rest.`
       3. `Showing up was the hard part. The rest is already saved.`
       4. `Bar moved, session banked. Nothing else required today.`
       5. `Consistency isn't all-or-nothing. Today counts.`
       6. `Zero guilt, zero catch-up. Just one solid deposit in the vault.`
       7. `You met your energy where it was and still lifted. Well banked.`
       8. `Some days build strength; other days keep the habit warm. Both matter.`
       9. `No chasing perfection — just another brick laid calmly.`
       10. `Quiet progress is still progress. Take the rest.`
       11. `You started, and that broke the hardest barrier. Logged and done.`
       12. `Enough for today. Let recovery do the rest.`
     - **Selection & persistence:** Pick one quote when the session commits (`completeCurrentSet` auto-bank, `bankSession` early exit, or `ensureSessionCommitted` on Screen 5 open), avoiding the immediately preceding banked session's quote index—if `previousIndex` would match, select from the remaining `pool.length - 1` entries (null/missing/invalid previous indices use the full pool; pools of length `<= 1` safely return index `0`). Persist the chosen index as optional `affirmationIndex` on the committed `BankedSessionLog` so re-mounting or reopening Screen 5 never swaps the banner mid-view. Legacy persisted sessions missing the field hydrate safely, resolve/backfill a stable quote on Screen 5 open without crashing or swapping on re-render/reopen.
     - **Default (all work sets hit target reps, or warm-up-only session):** Display the committed rotating affirmation from the 12-quote pool.
     - **Missed work set:** Derive from the session's recorded *work-set* outcomes only (never warm-ups, and never leftover banner state from Screen 3). Replace the rotating affirmation inside the same single banner with end-of-session copy omitting `"Rest up"` (e.g., `Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover.`, using the most recent missed work set if more than one fell short). Warm-up-only exits always keep the rotating pool quote.
   - No speaker/mute toggle in this header (there is no active timer or cue on Screen 5); keep the top row to the status pill so header controls never overlap. There is currently no settings gear or other header control on this screen.
2. **Automatic Commit & Persistence:**
   - Opening Screen 5 commits and persists the finished session immediately (ledger, session history, workout rotation, progression, and the selected `affirmationIndex`) so force-closing the app never loses it.
   - Opening Screen 5 is idempotent: re-opening/re-mounting re-persists without double-counting sessions, advancing the workout rotation twice, or swapping the committed affirmation quote.
   - Effort and quick note auto-save on selection/change and again before closing.
3. **Multi-Sensory Payoff Trigger:**
   - Haptic: Dual resonant "vault lock" tactile pattern (respecting the saved mute/haptics preference).
   - Audio: Warm, subtle mechanical thud/chime (respecting the saved mute preference; must not interrupt background audio).
   - Visual confirmation of the session being banked (commemorative top-lift medallion and card structure governed by the style guide; no confetti).
4. **Card 1 — "Today's workout" (Current Session Only):**
   - Separate card headed `Today's workout` (`14px` semibold sentence case), covering today's session only.
   - **Top-lift medallion & pill:** A responsive `76×76` (`72×72` at `≤360px` width) circular commemorative weight-plate medallion on an `80×80` viewBox showing only the dynamic token weight (auto-sized numeral horizontally centered and raised slightly above vertical center: `18px`/`y=44` for 1–2 digits, `15px`/`y=43` for 3 digits, `13px`/`y=42.5` for decimals or longer values, plus `7.5px` `KG` tucked 10.5 units beneath each numeral baseline at `y=54.5`/`53.5`/`53` respectively) with filled laurel wreaths and six paired leaf clusters per branch pushed out near the rim meeting at a bottom-center anchor dot, subtle notch ring, no inner green ring, larger collar, and light/dark token palettes. **No lift name inside the medallion.** Stack it above a horizontal pill (`6px` gap, `18px` height, `0 8px` padding, `10px` bold tracked text): `NEW PR` when 1+ work-set lifts are a PR, `TOP LIFT` when work sets exist but no PR, quiet `WARM-UP` for a warm-up-only exit.
   - **Token weight priority & PR logic:** If any completed work-set lifts are PRs, the coin shows the highest working weight among today's PR lifts (even when a non-PR lift is heavier, e.g. a `50 kg` Bench PR beats a `70 kg` non-PR Squat). Otherwise it shows the highest working weight among today's completed work sets; warm-up-only falls back to the highest logged warm-up load. Work-set counts, reps, PRs, and top-lift metrics exclude warm-up sets across **every** lift. A lift's first logged work set counts as a PR; each lift's top work weight is compared against its previous saved best (warm-ups never count). All comparisons resolve actual loads via `effectiveSetWeightKg` (`achievedWeightKg` when finite, else `targetWeightKg`, then legacy fallbacks), so nearest-available rounding (e.g. target `73 kg` / achieved `72.5 kg`) agrees with the volume ledger.
   - **Stacked two-column lift rows with identification:** One row per lift in first-logged order beside the medallion; lift name left-aligned in sentence case inside a `flex items-center` identity group, compact work-set-only summary right-aligned (`tabular-nums`, single line, no wrap before `@`, no `•` bullets or mixed `·`/`•` separators—only `×`, `@`, `·`, `,`):
     - Uniform work reps & weight (1+ work sets): `{sets} × {reps} @ {weight} kg` (e.g., `3 × 5 @ 70 kg`, `1 × 5 @ 70 kg`).
     - Uneven work reps at one weight: `{reps joined with ", "} @ {weight} kg` (e.g., `5, 5, 4 @ 70 kg`). Never join per-set rep counts with `/` after `×` (e.g., avoid `2 × 1/2`).
     - Fallback when work sets differ in weight: `{sets} sets · {total_reps} reps @ top {max_weight} kg`.
     - 0 logged work sets (abandoned during warm-ups): `{n} warm-up set · {total_reps} reps` (singular) / `{n} warm-up sets · {total_reps} reps` (plural) (e.g., `2 warm-up sets · 10 reps`).
      - Warm-up sets never mix into work-set counts, reps, or displayed working weights, across any lift (Lift 1, Lift 2, or Lift 3). Every row weight, differing-weight grouping, PR comparison, and the medallion uses `effectiveSetWeightKg` (`achievedWeightKg` when finite, else `targetWeightKg`, then legacy warm-up/work fallbacks) so nearest-available rounding (e.g. target `73 kg` / achieved `72.5 kg`) displays `72.5 kg` consistently.
     - **PR state (1+ PR lifts):** Render a compact flat inline `PR` pill directly after the lift name on EVERY PR row (multiple PRs supported): `15px` height, `0 4.5px` padding, `9999` radius, `9px` bold uppercase, `0.4px` tracking, line-height `1`, `5px` left margin, vertically centered. Light `#ECFDF5` fill / `1px #A7F3D0` border / `#047857` text; dark `#0D2820` fill / `1px #065F46` border / `#34D399` text. Keep set/weight strings in normal ink on PR rows.
     - **TOP LIFT state (work sets, no PRs):** No inline pills; tint ONLY the weight portion (e.g. `70 kg` in `1 × 5 @ 70 kg`) emerald (`#047857` light / `#34D399` dark, font-weight `600`) on rows matching the coin weight (tied rows all tint); leave non-matching rows and set/rep prefixes neutral.
     - **Warm-up-only state:** No PR pills or weight tinting; work-free warm-up summary and `WARM-UP` pill.
     - **Narrow viewport (`≤360px`):** Use the `72px` coin, `12px` gap before the lift list, `13px` row text, `flex items-center` on the lift-name + `PR` pill group, and no-wrap summary so lines like `Overhead press [PR]   5, 5, 4 @ 70 kg` stay on one clean line without overlap or awkward wraps.
   - **Centered session volume below divider (trimmed vertical padding):** `+{volumeToday.toLocaleString()} kg` (e.g., `+1,920 kg`) above one centered `13px` regular label: `Volume today · incl. warm-ups` when 1+ warm-up sets contributed, or `Volume today` when 0 warm-up sets were logged (keep the suffix inline, never stacked). Lift rows keep a comfortable `14–16px` gap from the token stack (`12px` at `≤360px`).
   - **Warm-Up-Inclusive Volume:** `Volume today` and `Lifetime` sum `weight × reps logged` across all logged sets (warm-ups + work sets from every lift) using each set's actual logged weight resolved through `effectiveSetWeightKg` (`achievedWeightKg` when finite, else `targetWeightKg`, with legacy warm-up/work fallbacks; each logged set persists optional `achievedWeightKg` from the plate solver), so every rep moved counts—including warm-up-only early exits and nearest-available rounding.
   - **Strict Additive Rule:** Never display streaks, overdue days, missed workouts, or calendar grids.
5. **Card 2 — "Lifetime vault" (Additive Cumulative Ledger):**
   - Separate card with breathing room below Today's workout, headed by a small hollow outline padlock icon + `Lifetime vault` (`13px` semibold sentence case).
   - **50/50 two-column stat split** separated by a vertical divider, with each column's value and label centered within its column—no prose sentences and no concatenated `Lifetime · N sessions` label: left `{lifetimeVolume.toLocaleString()} kg` above `Total volume`; right `{totalSessions.toLocaleString()}` above `Session` / `Sessions` (singular/pluralized).
6. **The Forward Momentum Bridge:**
   - Always advance the scheduled workout rotation once a session is banked (including warm-up-only and partial Low Battery sessions), e.g., `Workout A` → `Workout B` → `Workout A`.
   - Separate compact single-line card (small muted bookmark icon vertically centered with the first text line): use the shared `getFirstSetPreview()` for the next scheduled workout's opening lift: `Next up: {nextWorkout} • {nextLift} — {bookmarkLabel} ({reps} × {fmtKg(weightKg)} kg)`, where `bookmarkLabel` matches `Empty bar`, `First warm-up`, or `First work set` (or drops `First ` to `Warm-up` if needed on narrow screens). Default Commercial 70 kg / 20 kg bar renders `Next up: Workout B • Squat — First warm-up (5 × 30 kg)`; keep subtext `Your spot is saved.`. Wrap `({reps} × {fmtKg(weightKg)} kg)` in a non-wrapping nested text segment so `27 kg)` never splits or orphans onto its own line, and keep the card compact for long lift names (e.g. `Workout B • Overhead press`) at `360px` and `390px`. Include the upcoming workout label alongside its first lift so repeating a shared lift (like Squat) clearly signals progression.
7. **Optional 2-Tap Logging (Reflection):**
   - Effort question: `How did it feel today?` with three options: `Easy` | `Solid` | `Grind` (no pre-selection, no checkmarks).
   - Single-select chips use Option A styling: unselected = `Card Background`, `1px` `Border / Separator`, `Secondary Ink`; selected = `selectionFill` (`#ECFDF5` / `#0D2820`), `1px` `selectionBorder` (`#10B981`), bold `selectionInk` (`#047857` / `#34D399`), exposed via accessibility selected state.
   - **No Prior-Session Echo:** Do not display previous/carried-forward effort ratings anywhere on Screen 5 (including inside the Forward Momentum Bridge or beside the effort prompt).
   - **Default State:** Unselected (`null`) by default—closing without tapping leaves effort unrecorded.
   - Optional quick note text field (`Quick note (optional)...`).
   - **Auto-Save:** Effort and note selections persist on change and again before closing, with no duplicate session entries.
8. **Other Retained Elements:** Deload notices (e.g., `Next session` card with the `"Building speed: dropping weight 10% to move the bar fast today."` message and weight change; deloads clamp at the configured bar weight) render as a separate card. The `"The Governor"` / Safe Bonus card (style guide §5.10) is deferred to v2 and renders nothing on Screen 5 across all battery tiers (no wrapper, divider, or spacing slot).
9. **Primary CTA:** `Done` (pinned bottom footer; the session is already committed and persisted when Screen 5 opens; saves any entered effort/note and closes cleanly to Launch).

### Screen A: Settings (Root)
1. **Entry & Navigation:** Opened from the Launch header gear button (`Open settings`); Launch-only entry. Left back chevron (`Go back`) returns to Launch. Headline: `Settings`.
2. **Sections (four in fixed order; card tokens in style guide §5.13 and §5.16):**
   - **Appearance:** segmented `Light | Dark | System`; default `System`. Applies the selected theme immediately across the app and persists; Option A selected styling, no checkmarks.
   - **Feedback:** segmented `Sound & haptics | Tactile only`; default `Sound & haptics`. `Tactile only` mutes audio cues while keeping haptics enabled; syncs both ways with the sound/mute toggle and 3-state cue cycle; persists immediately; Option A selected styling, no checkmarks.
   - **Equipment & plates:** tappable navigation row with a right chevron and live muted one-line summary; opens Screen B. Exact summary formats (`fmtKg` strips trailing `.0`):
     - `Commercial gym · {fmtKg(barWeightKg)} kg bar · down to {smallestActive} kg` — default `Commercial gym · 20 kg bar · down to 1.25 kg`; enabling `0.5 kg` updates it to `down to 0.5 kg`.
     - `Commercial gym · {fmtKg(barWeightKg)} kg bar · bar only` — when no commercial plate sizes are active.
     - `Home rack · {fmtKg(barWeightKg)} kg bar · {fmtKg(maxLoadKg)} kg max` — default `Home rack · 20 kg bar · 97.5 kg max`.
   - **Gentle reminders:** fourth section, placed after Equipment & plates and before the spacer/caption. Left-aligned section heading `Gentle reminders` (no `(optional)`, no count) with `13px` muted subtitle `Tied to your routine. Zero pressure, no counts.` directly beneath, above one non-collapsible card (`16px` radius, Light `#FFFFFF` / `1px solid #DDE3E8`, Dark card surface / hairline border) with no nested borders. Three horizontal rows separated by `1px` hairline dividers (`#EEF2F5` Light / existing dark divider):
     - `Heading home?` / `A quiet question on the way home.`
     - `Sneakers on?` / `A gentle nudge before the day starts.`
     - `Gentle check-in` / `A friendly hello after a few days off. No catch-up needed.`
     - Row titles are bold primary ink (`#12161A` Light / light ink Dark); descriptions are smaller muted slate (`#56606B` Light / `#94A3B8` Dark) and wrap cleanly at `360px` without colliding with the switch. Each row ends with a right-aligned, vertically centered pill toggle switch (ON solid `#10B981`; OFF `#CBD5E1` Light / `#334155` Dark; white circular thumb sliding right/left, reduced-motion honored) with at least a `44×44px` tap target. Switches expose `role="switch"`, `aria-checked`, checked state, and title/description association via `aria-labelledby` / `aria-describedby` with `nativeID` on the row text, plus a focus-visible outline. No checkmarks, mint fills, emerald row borders, chevrons, or accordion chrome. Toggles persist immediately and reuse the existing notification permission/scheduling actions unchanged; no new time pickers or scheduling changes.
3. **Bottom Caption:** Quiet centered muted caption at the bottom of the canvas: `Progress is saved on this device.`
4. **Defaults & Persistence:** Theme, feedback, equipment, and gentle reminder preferences persist locally on the device (reminder flags in `tiny-lifts/notification-preferences/v1`); corrupt or older stored payloads normalize to defaults. Defaults are ready to lift immediately with no setup wall. Shadows, colors, and card/tile tokens are governed by style guide §5.13–§5.16.

### Screen B: Equipment & plates
1. **Header:** Left back chevron (`Go back`) returns to Root Settings; headline `Equipment & plates`.
2. **Layout:** Three stacked cards in fixed order—Environment, Bar weight, Available plates. Cards 1 and 2 keep identical vertical starting positions across `Commercial gym` and `Home rack` modes (no layout jump); the screen scrolls vertically on shorter viewports.
3. **Environment:** segmented `Commercial gym | Home rack`; default `Commercial gym`; Option A selected styling, no checkmarks. Commercial and Home rack inventories persist independently and switching preserves both.
4. **Bar weight:** segmented `20 kg | 15 kg | 10 kg | Custom`; default `20 kg`; compact `13px` labels at viewports `≤360px`; Option A selected styling, no checkmarks.
   - Selecting `Custom` expands one compact row: muted `Custom weight` left, compact right-aligned decimal input (`inputMode="decimal"`, inline muted `kg` suffix, tabular numerals).
   - Draft seeds from the last valid custom value (`customBarWeightKg`). Valid entries (`> 0` and `≤ 50 kg`, rounded to two decimals) apply live. Invalid text stays as typed (no snapping) and never overwrites the last valid bar weight used for calculations; on invalid blur, a quiet inline note reads `Enter 0.5–50 kg`. Selecting another preset and returning to `Custom` reseeds the last valid custom value and clears the note.
5. **Available plates — Commercial gym:** bold title `Available plates` with muted helper `Tap the sizes stocked here.`; 2×4 grid of flat circular mini plate tiles in standard order `[25, 20, 15, 10, 5, 2.5, 1.25, 0.5]`. No checkmarks; active tiles use a solid emerald outer rim + inner ring and Option A fill/ink, inactive tiles use a dashed neutral outer ring with no inner ring. Tiles toggle active/inactive and expose pressed/selected state; unticking every size is allowed (bar-only). Active sizes have unlimited pairs.
6. **Available plates — Home rack:** header row bold `Available plates` left with muted `Pairs` right; eight slim rows (`25 kg` … `0.5 kg`, tabular-nums) separated by hairlines, each with a compact `− count +` pair stepper (`0–20` pairs; `32×32px` compact buttons; disabled at bounds). Bottom summary strip below the final hairline: `Max bar load` left and bold `{fmtKg(maxLoadKg)} kg` right; `maxLoadKg = barWeightKg + Σ(size × 2 × pairs[size])` (default `97.5 kg` with a `20 kg` bar), updates live with bar weight/pair changes.
7. **Visual Tokens:** Card, tile, plate-ring, stepper, hairline, and summary-strip treatments are governed by style guide §5.14–§5.15.

---

## 4. Functional Plate Solver Rules

### Equipment Profile & Inventory Boundaries
* **Local settings drive inventory:** The solver reads the active equipment profile derived from local Settings (`barWeightKg`, environment, active plate sizes, and optional pair limits). Defaults are ready to lift immediately: Commercial gym, `20 kg` bar, active sizes `[25, 20, 15, 10, 5, 2.5, 1.25]` kg (`0.5` off).
* **Commercial gym:** Only sizes in `commercialPlates` are available, each with unlimited pairs per side. Unticking every size is allowed and yields bar-only loading. `maxLoadKg` is unbounded (`null`). `0.5 kg` is a standard optional size (off by default).
* **Home rack:** Only sizes with `homePlatePairs[size] > 0` are available, and the solver never loads more pairs of a size than `homePlatePairs[size]` per side (each size stores integer pairs `0–20`). `maxLoadKg = barWeightKg + Σ(size × 2 × pairs[size])`; the default Home rack (20 kg bar) has `97.5 kg` max load. Switching environments preserves both inventories independently.
* **Bar weight:** Configured as preset `20`, `15`, or `10 kg`, or a custom value (`> 0` and `≤ 50 kg`; last valid custom weight retained; draft not snapped; invalid blur shows `Enter 0.5–50 kg`). Every screen and calculation uses this configured bar weight—there is no hardcoded 20 kg floor.
* **Per-side math:** Solver calculates weights per single side: `(Target Weight - Bar Weight) / 2`.
* **Fractional precision:** Weights round to grams (`0.001 kg` precision via shared `roundPlateWeight`; custom bar input rounds to `0.01 kg`) and solver search uses integer units, avoiding floating-point drift for `0.5`, `1.25`, and `2.5 kg`.
* **Below bar weight:** A planned working weight below the configured bar is clamped to `max(workingWeight, barWeight)` for session display and calculation (bar-only, 0 warm-ups). Stored `liftWeights` and lift history are never overwritten.
* **Above max / unavailable load:** If the exact target cannot be loaded—including above Home rack max load—the solver loads the nearest achievable load (ties prefer lower total, fewer plates, and heaviest plates inside) and displays `Loading {achieved} kg instead of {requested} kg (nearest available)` without mutating stored lift history or planned weights. The active headline keeps the planned target while the sleeve/load instruction uses the achieved load.

### Dynamic Bar Weight Wiring
* The configured bar weight and derived equipment profile flow through: warm-up generation/counts, plate-loading solver/barbell sleeve, active-set displays, homepage first-set card, rest/breather delta previews and rounding notes, station shift plans/next-lift summaries, Screen 5 next-up bookmark (first-set preview label + reps × weight), Android widget snapshot (`liftWeights`-aware next action: Launch/banked first-set preview or in-progress current planned set, rendered as weighted or empty-bar label), and the deload floor (clamped at configured bar weight). No hardcoded 20 kg bar assumptions remain.

### Loading Order (LIFO)
* Plates stack from heaviest inside to lightest outside.
* Delta calculation compares current physical stack to target physical stack.
* Shared prefix remains untouched: outer plates only slide off (`toRemove`) and new outer plates slide on (`toAdd`).

### Hybrid Rules
* **Warm-up Progression (casual-first percentage ramp, applied to every lift):**
  - **Universal application:** Every exercise in Half and Full Battery (and Low Battery's single lift) runs this generator against its own actual working weight (including `liftWeights` overrides). Battery level never changes any lift's warm-up volume. The generated count is stored per exercise and expanded per lift with per-lift `Set {ordinal} of {N}` counters; each lift can independently generate `0` warm-up sets when its working weight is at or below the configured bar.
  - If `workWeightKg <= barWeightKg`, return `[]` (0 warm-up sets; go straight to work sets).
  - Fixed 4-step template ordered light to heavy: `40% × 5 reps`, `55% × 5 reps`, `70% × 3 reps`, `85% × 2 reps`.
  - Round the *added plate weight* (not total bar weight) to 5 kg increments (2.5 kg per side), computing in grams or with a small epsilon so decimal bar/work weights do not drift: `raw = workWeightKg × pct`, `added = max(0, raw − barWeightKg)`, `roundedAdded = roundHalfUp(added / 5) × 5`, `target = barWeightKg + roundedAdded`. Custom bars such as 7 kg therefore produce `27, 37, 47, 62` for a 70 kg lift.
  - Filter out any set where `target >= workWeightKg`, then deduplicate identical weights keeping the earlier, higher-rep entry.
  - **Plate-lazy Plate Profile snapping:** reuse the solver/inventory loader so every warm-up weight is loadable in the active environment (Commercial unlimited pairs or Home rack capped pairs). First pass: nearest loadable weight using only plates `>= 2.5 kg` within `[barWeightKg, workWeightKg)`, tie-breaking downward so warm-ups stay lighter. Fallback: if no usable non-fractional plate can produce a non-bar target, allow `1.25 kg` / `0.5 kg` plates within the same range; if still nothing fits below the working weight, fall back to `barWeightKg`. Re-run deduplication after snapping so collapsed steps keep the earlier, higher-rep entry. Never recommend an unavailable plate or exceed Home rack pair limits.
  - When the snapped ramp collapses to only the bar and the planned work weight is exactly loadable from the active profile, return `[]` so the first logged set is `First work set` (e.g. 22.5 kg work / 20 kg bar with no warm-up loadable below work weight). Otherwise keep the bar warm-up fallback.
  - Never pass battery level into the warm-up generator and never filter/truncate warm-ups by battery. Verified outputs with standard `>= 2.5 kg` plates: `20/20 -> []`; `30 -> 20×5, 25×2`; `40 -> 20×5, 30×3, 35×2`; `60 -> 25×5, 35×5, 40×3, 50×2`; `70 -> 30×5, 40×5, 50×3, 60×2`; `100 -> 40×5, 55×5, 70×3, 85×2`; `70` with `7 kg` bar -> `27×5, 37×5, 47×3, 62×2`.
  - **Optional uncounted empty-bar cue:** shown on the first warm-up set of every qualifying lift (Lift 1, 2, or 3) only when that lift's `warmups.length > 0`, `warmups[0].weightKg >= barWeightKg + 10`, and the exercise is not Deadlift (id/slug or case-insensitive name). Exact copy: `Optional: 5–10 reps with the empty bar ({fmtKg(barWeightKg)} kg).` It is never logged or counted as a set; Screen 5's warm-up-inclusive volume still counts actual logged warm-up reps.
* **Work Set Progression:** Anchor to standard, clean plate setups.
* **Rounding Fallback:** If exact target cannot be met by available inventory, round to the closest achievable increment and notify: *"Loading 72.5 kg instead of 73 kg (nearest available)"*.

---

## 5. Behavioral Edge Cases & System Rules

### A. Missed Reps & Deloading
* Missing target *work-set* reps never triggers punitive failure banners or Screen 2 banners. Transient feedback appears only on Screen 3 when another work set remains, and end-of-session messaging replaces the rotating quote in the Screen 5 affirmation banner (per §2.H and Screens 3 & 5).
* Warm-up sets never trigger missed-rep feedback and never count toward the 3-session deload rule.
* If the same working weight falls short for 3 consecutive sessions, trigger deload: reduce working weight by 10% for the next session.
* Deloads clamp at the configured bar weight rather than a hardcoded 20 kg floor.
* Prompt: *"Building speed: dropping weight 10% to move the bar fast today."*

### B. Long Absences
* If the return interval is 14 days or more, show the automatic Shame-Free Re-entry Card (§2.K) with the fixed 3-tier ladder: `14–27` days `−10%` (`Been a couple of weeks`), `28–59` days `−20%` (`Been a little while`), `60+` days `−30%` (`Welcome back — fresh start`), with `Ease back in (−10%/−20%/−30%)`, `Keep current weights`, and `Pick my own weight…` (multi-lift `WeightAdjustSheet`). The card hides below 14 days, on 0 banked sessions, on a matching dismissal, on a future/invalid timestamp, or when every lift is already at the bar.
* Never render exact day counts, dates, gaps, or missed-workout counts anywhere in UI copy. The old 15–20% tune-up copy and `Ease in at 55 kg` / `Stick to planned 65 kg` buttons are retired.
* Re-entry is automatic and shame-free—do not add a toggle or settings control for it. Dismissal (`Keep current weights`, or the confirmation after `Ease back in`/`Save weights`) persists for the current session key (`getReentrySessionKey(lastSession)`) under `tiny-lifts/reentry-dismissal/v1` and survives reload; banking a new session changes the key and lets the card return automatically after 14+ days. The optional `Gentle check-in` notification under gentle reminders in Root Settings is separate.

### C. Hyperfocus Cap
* On Full Battery days, the session stops at the planned lifts.
* The Governor / Safe Bonus card is deferred to v2 and does not render on Screen 5 on Full, Half, or Low Battery sessions in v1 (zero card/slot/wrapper/divider/gap). Legacy persisted `safeBonus` fields are ignored silently during hydration.

### D. Audio & Haptic Disruption
* Provide a direct global sound/cue toggle on Launch and active screens (Screen 5 has no active timer, so it omits the toggle). It cycles `Sound + haptics` → `Haptics only` → `Silent` → `Sound + haptics` and syncs both ways with the persisted Settings `Feedback` setting (`Sound & haptics | Tactile only`; `Tactile only` mutes audio while keeping haptics enabled). Theme and feedback persist locally on the device and apply immediately.
* Audio cues must not disrupt background music or headphone playback.

### E. Early Exit & Workout Rotation
* **0 Sets Logged:** Tapping `Bank today & head home` before completing any set returns quietly to Screen 1. Do not display Screen 5, do not record an empty session, do not increment the lifetime session count, and do not advance the workout rotation.
* **≥ 1 Set Logged (Warm-Up-Only or Partial Session):** Tapping `Bank today & head home` routes directly to Screen 5 (Session Complete & "Banked" Payoff):
  - Persist all logged sets to session history and the lifetime bank.
  - Advance the scheduled workout rotation (e.g., `Workout A` → `Workout B`).
  - Leave working weights unchanged for lifts whose work sets were not completed; do not count warm-ups or unattempted work sets toward the 3-session stall/deload counter.
   - Show the committed rotating affirmation (selected on commit, avoiding the previous banked session's quote, and persisted as `affirmationIndex`) in the Screen 5 affirmation banner unless a logged *work* set fell short; warm-up-only exits use the rotating pool.
  - Keep effort (`Easy | Solid | Grind`) unselected (`null`) by default.
* **Single Commit:** Persist the banked session and advance the workout rotation exactly once per completed session—opening Screen 5 commits and re-persists idempotently, and the `Done` CTA never double-advances or double-counts.
