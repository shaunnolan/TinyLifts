# Tiny Lifts — Product Requirements & Functional Specification
## An ADHD-Friendly Strength Training App for Overcoming Executive Dysfunction

---

## 1. Problem Statement & Core Philosophy

### The ADHD Friction Points in Traditional Strength Apps
1. **Task Initiation Paralysis:** Opening an app to a daunting 60-minute list of heavy compound lifts triggers immediate executive dysfunction, dread, and avoidance.
2. **The "Prep Runway" Friction:** The unacknowledged mental overhead of getting ready—finding shoes, packing water, untangling headphones, adjusting rack pins—creates an executive bottleneck before the first rep is even reached.
3. **Cognitive Math & Setup Tax:** Calculating plate arithmetic, warm-up jumps, and equipment pin settings drains finite executive stamina before lifting begins.
4. **Attention Drift & Time Blindness:** 3-to-5 minute rest intervals invite phone doomscrolling, leading to complete session abandonment mid-workout.
5. **Novelty Decay (The 4-to-6 Week Drop-off):** As initial rapid linear progression slows and lifts feel heavy, repetitive, and grinding, dopamine levels crash, leading to abandonment.
6. **All-or-Nothing Perfectionism & RSD:** Rigid streaks, point systems, and aggressive "FAILED" or "OVERDUE" labels induce guilt and shame, turning a single missed day into permanent drop-off.

### The Four Pillars
1. **Progressive Disclosure:** Show only the very next physical action (one set, one loading step). Hide the horizon. Never display total workout duration, future exercises, or full upcoming set lists during active lifting.
2. **The "Empty Bar" Contract:** Reduce the initiation threshold to the lowest imaginable effort. Get the user under the bar for 1 set of 20 kg. Give explicit, guilt-free permission to stop and bank the session immediately after that first set.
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
  - **Half Battery (3×5 Reduced Volume • ~25 min):** Full warm-up ramp + 3 working sets across planned lifts (drops from 5×5 to 3×5) to lock in consistency with half the fatigue.
  - **Full Battery (Standard Volume • ~50 min):** Full warm-up ramp + the complete scheduled program (e.g., 5×5 across scheduled lifts).
* **Warm-Up Invariant (Constant Across Tiers):** Battery level scales **work-set volume** (and exercise count on Low Battery) only. It must **never** cut, truncate, or skip warm-up sets for any lift included in the session. Low, Half, and Full Battery all run the exact same warm-up ramp for a given lift and working weight.
* **Stopping Early vs. Switching Modes:** Users who run low on energy mid-session do not need to change battery mode—they use the existing Screen 2 escape hatch (`Bank today & head home`). If at least 1 set has been logged (including warm-up-only), route directly to Screen 5 to bank the session and advance the workout rotation. If 0 sets have been logged, return quietly to Screen 1 without opening Screen 5 or advancing the schedule.
* **Distinction from Effort Logging:** Subjective effort tagging (`Easy` | `Solid` | `Grind`) happens once at session completion (Screen 5), not per set.
* **Text Framing:** States are strictly described as `Low Battery`, `Half Battery`, and `Full Battery`. Visual rendering of the battery state indicator is governed entirely by the style guide.
* **Compact Detail Copy:** Keep the active detail strip copy compact and single-line for all three states so switching energy levels never wraps or shifts the launch layout.

### C. The Empty Bar Contract
* **Rule:** The default first move of every session is **Squat — Empty bar (5 reps × 20 kg)**.
* **Psychological Permission:** Prominent, reassuring messaging: *"Warm up and hit just this first set. If you choose to stop right after, you bank the workout. No guilt."*

### D. Zero-Math Delta Loading (LIFO Stack)
* **Inventory Registration:** User inputs available plate pairs (e.g., 20, 15, 10, 5, 2.5, 1.25 kg) and bar weight.
* **Delta Display:** Shows exact, differential physical actions:
  - `+ 5 kg per side (keep the 20 kg on the bar)`
  - `− 10 kg per side`
* **Barbell Sleeve Diagram:** Inner-to-outer open-ended plate graphic with distinct weight-color identity, clear outlines, prominent directional add/remove indicators, and physical labels (no collar rendered; visual tokens governed by the style guide).
* **Hybrid Solver Rules:**
  - *Warm-up Sets:* Default to four warm-up sets (empty bar plus three loaded sets) whenever enough distinct lighter loads exist, with a light plate-churn bias toward clean, even ramp steps. Prioritize add-only progression so the user rarely strips plates during warm-ups. Rounds automatically to available inventory.
  - *Work Sets:* Anchored clean loading (heaviest plates inside, orderly progression).
  - *Fallback:* If the exact target weight is mathematically impossible with inventory, recommend the nearest achievable barbell load (e.g., "Load 72.5 kg instead of 73 kg").

### E. Pre-Work Set Breather
* **Timing:** Runs once between the **final warm-up set** and **`Work set 1`** of each lift whenever the lift has at least 1 warm-up set (skip if working weight equals bar weight and no warm-up sets apply). Intermediate warm-up sets (`1` through `N − 1`) skip the rest screen entirely and advance straight to the next warm-up set on Screen 2.
* **Mechanism:** A short 60-second mental transition pause (45–60s range) before the first working set, styled in Screen 3's calm neutral card family (no amber/yellow theme) with a neutral top context pill, the sound/haptics mute toggle, a zero-padded `MM:SS` countdown in `Primary Ink`, and a quiet linear shrinking progress bar beneath the clock.
* **Copy:** Present-tense instruction: *"Load up now, then catch your breath."* Quiet target context line: `Work set 1 • {reps} reps × {workingWeight} kg` (e.g., `Work set 1 • 5 reps × 70 kg`). Omit the internal `Delta preview` label and `Next change:` prefix.
* **Live Delta Graphic:** Embed the shared §8 barbell sleeve SVG showing the transition from the final warm-up stack to `Work set 1`'s stack—slide-in animation (`320ms`, `cubic-bezier(0.16, 1, 0.3, 1)`, respecting reduced motion), prominent vector arrow (`←` or `→`), true Unicode minus (`−`), and ordered pills (removal before addition on swaps). Suppress the quiet helper line beneath the pills on the breather because the target context line and live delta already communicate it; Screen 2 retains the helper-line inclusion/exclusion rules. For a 70 kg Squat (final warm-up 60 kg `[20]` → Work set 1 70 kg `[20, 5]`), show the kept 20 kg plus sliding 5 kg, emerald `←`, and `+ 5 kg per side` pill, with no helper line.
* **Invariant:** Warm-up sets are always strictly lighter than working sets, so the transition from the final warm-up to `Work set 1` always involves a weight increase.
* **Cue & Completion:** Suppress the T-minus 30s ramp-up cue, rest snacks, `+30s`, and missed-rep banner on this short breather so it doesn't interrupt plate loading. At `0:00`, follow the silent rule—transition quietly to `Work set 1` on Screen 2 with no audio or haptics.
* **Control:** Move the action out of the timer card into the standard pinned bottom footer as the primary emerald forward-action button (`#10B981`, `52px` height, `8px` radius, `body-lg` semibold, sentence case): `Loaded — start Work set 1`. Do not render an in-card secondary `Skip to set` button; Screen 3's `Skip rest` remains the quiet neutral secondary control.
* **Work set 1 Handoff:** Leaving the breather—whether via the CTA or silent `00:00` expiry—commits the tracked bar stack to `Work set 1`'s target plates before rendering Screen 2. `Work set 1` therefore renders as an unchanged loaded bar matching Work set 2+ (settled 20 + 5 kg plates at full opacity, no directional arrow, no slide-in animation replay, no delta pill, and a single quiet helper line such as `Keep the 20 + 5 kg on the bar`). If a lift has 0 warm-up sets (working weight equals bar weight), skip the breather and leave `Work set 1` as an empty unchanged bar (`0 → 0`) with no subline.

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
  - Explicit global toggle for sound and haptics.
  - **Rest adjustment (`+30s`):** Adds 30 seconds to the active rest countdown, up to a soft ceiling of `7:00` *(adjust to `5:00` if you prefer tighter sessions)*. At the ceiling, `+30s` disables quietly with no warning, toast, or guilt copy. Do **not** include a `−30s` decrement button.
  - **Skip action (`Skip rest`):** Immediately ends the rest interval and transitions straight to Screen 2 (Active set).
  - **Single-cue edge cases:** Tapping `Skip rest` before `0:30` cancels and suppresses any pending T-minus 30s audio or haptic cue so nothing triggers while un-racking. If `+30s` is tapped after the `0:30` cue has already fired, the cue does **not** repeat for small bumps; it only re-arms if remaining time is pushed strictly past `1:00`.

### G. Station Shift & Transition Scenarios
* **Purpose:** Guide physical transition between exercises with zero guess-work or cognitive fatigue, specifically tailored to weight disparities and gym environments.
* **Environmental Toggle (sticky user preference):**
  - `[ Same rack / Home gym ]` vs `[ Separate station / Gym floor ]`
* **Scenario 1: Weight Drop / Strip Down (e.g., Squat → Bench or Overhead Press)**
  - Context: Target exercise starts much lighter or as an Empty bar.
  - Directive: "Drop weight down: Strip bar to empty" (or "Remove heavy plates: Take off the 20 kg pairs").
  - Action steps:
    1. Unload plates: "Remove all plates. Return heavy plates to tree."
    2. Adjust pins: "Lower J-cups to #9, safeties to #5."
    3. Setup (exercise-specific):
       - *If moving to Bench Press:* "Roll flat bench into rack" (Same rack) or "Move to bench station" (Separate station).
       - *If moving from Bench Press to another lift:* "Clear flat bench from rack" (Same rack only).
       - *If moving between Squat and Overhead Press:* "Clear standing space inside rack" (Same rack) or "Move to press station" (Separate station) — do not mention a bench.
    4. (Optional): skip any redundant final "Load" step when the bar stays empty, letting the "Next:" summary card own that confirmation.
* **Scenario 2: Moving to Floor / Platform (e.g., Bench/Squat → Deadlift or Barbell Row)**
  - Directive: "Transition to ground platform."
  - Action steps:
    1. "Unload rack bar completely (leave station tidy)."
    2. "Move to floor platform. Set up ground bar."
    3. Plate check: "Next target: Deadlift empty bar / 60 kg (20 kg big plates on ground bar)".
* **Scenario 3: Direct Transfer / Re-use (e.g., Warm-up weight or Bench → Row)**
  - Directive: "Keep plates loaded (weight matches next target)."
  - Action steps: "Keep current plates on. Adjust J-cups / setup for next lift."
* **Scenario 4: Moving from Bench to Overhead Press (Rack setup shift)**
  - Directive: "Raise J-cups to collarbone height (#11). Empty bar setup."

### H. Shame-Free Failure Handling & RSD Reframing
* **Rule:** Never use judgmental words like `FAILED`, `MISSED`, or `STALLED`.
* **Work Sets Only:** Missed-rep input and stall/deload logic apply strictly to *work* sets. Warm-up sets omit `Hit fewer than 5 reps` and never write to stall or `"Same weight next time"` state (stopping early uses `Bank today & head home`; mis-set weights are handled via weight adjustment).
* **Rep Input (Work Sets):** Primary `Done — 5 reps` + secondary `Hit fewer than 5 reps`, which reveals a neutral 4-button row `[ 1 ] [ 2 ] [ 3 ] [ 4 ]`.
* **Objective Language (Scoped by Screen):**
  - *Screen 3 (transient rest notice, more work sets remaining):* `"Gravity won that rep — set logged. Rest up for the next one."` / `"{logged} of 5 reps logged. Same weight next time."`
  - *Screen 5 (affirmation banner, no `"Rest up"`):* `"Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover."`
* **Automated 3-Stall 10% Deload:** If the same working weight falls short across 3 consecutive sessions, seamlessly reduce the target by 10%: *"Building speed: dropping weight 10% to move the bar fast today."*

### I. "The Governor" (Hyperfocus Safeguard)
* **Rule:** Block infinite extra exercises on high-energy days to prevent exhaustion crashes.
* **Mechanism:** Offer a single, strictly capped **"Safe Bonus"** toggle: A 3-minute single exercise (e.g., 1 set of bicep curls or 1-min hang) with gentle boundary messaging: *"You killed it today. Saving that extra 10% of energy is how you protect next session."*

### J. Object Permanence & Anchor Triggers
* **Android Widget:** Displays only the very next tiny action: `Next: Squat — empty bar (5 reps × 20 kg)` with a direct tap-to-start trigger.
* **Transition Anchors:** Prompt reminders tied to real-world routines (*"Heading home?"*, *"Sneakers on?"*) rather than rigid calendar alarms.
* **Zero-Guilt Notifications:** If untouched for days, avoid "You missed your workout." Instead: *"The bar is right where you left it. Just do 5 empty-bar reps today?"*

### K. Shame-Free Re-entry
* **Rule:** When returning after an extended absence (>14 days), welcome back warmly:
  - *"Good to see you back. No penalties, no catch-up needed."*
  - Suggest an automatic 15–20% weight tune-up: *"Let's ease back in at 55 kg today to keep things smooth."*

---

## 3. Screen-by-Screen User Flow

### Screen 1: Launch & Energy Triage
1. **Top Header:**
   - Program context: `StrongLifts 5x5 • Workout A`
   - App branding: `Tiny Lifts`
   - Subtitle: *"Welcome back. Zero pressure today."*
2. **The 2-Minute Runway (Optional Prep):**
   - Optional and collapsed by default beneath the header; never placed above the app title and never gates the first lift.
   - Expands on demand to four short toggles: `Water` | `Shoes` | `Audio` | `Rack` (showing completion progress from `0/4` to `4/4`).
   - Collapses again when toggled or automatically once all four items are checked.
   - Visual treatment and layout are governed by the style guide.
3. **Energy Triage (Launch Only):**
   - Three-option selector shown once at workout launch before lifting begins:
     - `Low Battery`: 1 Lift • ~10 min • 1 top set • Go home guilt-free
     - `Half Battery`: 3×5 Reduced • ~25 min • 3 sets • Half fatigue
     - `Full Battery`: 5×5 Standard • ~50 min • Full program
   - Active detail strip copy stays compact and single-line across all three states: `Low Battery: 1 top work set, guilt-free.` | `Half Battery: Reduced volume, half the fatigue.` | `Full Battery: Full program, standard volume.`
   - Sets the starting session scope; do not re-prompt during active sets, rest, or station shifts.
   - Visual rendering of the battery state indicator is governed by the style guide.
4. **The Empty Bar Contract:**
   - Title: `Squat — Empty bar`
   - Target: `5 reps × 20 kg` (Set 1)
   - Graphic: Empty Olympic barbell reference (no caption beneath the graphic; visual rendering governed by the style guide).
   - Reassurance: *"Warm up and hit just this first set. If you choose to stop right after, you bank the workout. No guilt."*
   - Equipment: `Rack: J-Cups #12 · safeties #7` | `Edit equipment`
5. **Actions:**
   - Primary: `Start empty bar`
   - Secondary: `View full overview`
   - Context footer: `Squat first • Bench next • Row last`

### Screen 2: Active Set (Work Set 1 Example)
1. **Top Header:**
   - `StrongLifts 5×5 • Workout A`
   - `Squat` | `Set 1 of 5 • Work set` (active indicator)
2. **Primary Target:**
   - Giant display: `5 reps × 70 kg`
   - Subtext: `Target: 5 clean reps` (omit `Warm-up •` / `Work set •` since the top context pill already identifies the set type; use `{reps}` dynamically on warm-up sets with fewer than 5 reps)
3. **Delta Loading Card:**
   - Header: `Barbell sleeve (per side): 25 kg`
   - Visual: Horizontal open-ended barbell sleeve showing the target stack. Added plates slide on from the right with a single prominent inward `←` arrow above the bare sleeve stub; swaps never draw ghost outgoing plates over incoming plates; pure removals shift outgoing plates right with a dashed red outline, legible labels, and one outward `→` arrow over the bare stub (no per-plate green/red borders, capsule badges, bottom underlines, or collar; exact dimensions in the style guide).
   - Explicit instruction: Use a true minus sign (`−`, U+2212) and show the red `− X kg per side` pill before the emerald `+ X kg per side` pill on swaps. Add a quiet plain-text line beneath the pills **only** when it adds new information: with one plate removed (swap or pure removal), omit `Slide off` and show only `Keep the {kept} kg on the bar` when kept plates remain, otherwise hide the line; with two or more plates removed, show the LIFO unload order such as `Slide off 2.5 kg, then 5 kg (outermost first)`, appended with ` · keep the ... on the bar` only when kept plates remain; pure additions show only `Keep the ... on the bar` when kept plates remain, otherwise hide—never repeat a pill string verbatim. Hide pills and subline entirely on empty unchanged bars (`0 → 0`). The Pre-Work Set Breather suppresses this helper line entirely (§2.E).
    - Breather handoff: After the final warm-up's Pre-work set breather (§2.E), `Work set 1` arrives with its target stack already committed—render it as a settled unchanged bar (no delta pill, directional arrow, or slide-in replay; single quiet helper line such as `Keep the 20 + 5 kg on the bar`), matching Work set 2+.
4. **Equipment Safety Note:**
   - `Rack setup: J-cups #12 · safeties #7`
5. **Actions (Pinned Stable Footer):**
   - *Warm-up sets (empty bar & ramp-up):*
     - Primary: `Done`
     - Escape hatch: `Bank today & head home` (direct exit permission; routes to Screen 5 if ≥ 1 set is logged, or quietly back to Screen 1 if 0 sets are logged—never leaves Screen 2 hanging on a missed-rep banner)
     - Omit `Hit fewer than 5 reps`. Warm-up sets never write to missed-rep, stall, or `"Same weight next time"` state.
     - *Warm-up subtext:* Use `Empty bar • Target: 5 clean reps` on empty-bar warm-ups (omitting any `(0 plates)` / bar-weight caption beneath the empty barbell SVG), and `Target: {reps} clean reps` on loaded warm-up sets (omit `Warm-up •` when already shown in the pill).
     - *Warm-up progression rule:* Tapping `Done` on warm-up sets `1` through `N − 1` advances directly to the next warm-up set on Screen 2 (no rest screen). Tapping `Done` on the **final** warm-up set (`N`) transitions to the Pre-work set breather (§2.E) before `Work set 1`.
   - *Work sets (including Low Battery's `Work set 1 of 1`):*
     - Primary: `Done — 5 reps` (one tap advances the set; fixed footer so it never shifts between sets or exercises)
     - Secondary: `Hit fewer than 5 reps` (reveals neutral rep picker grid: `[ 1 ] [ 2 ] [ 3 ] [ 4 ]`)
     - Escape hatch: `Bank today & head home` (direct exit permission)
     - If `< 5` reps is logged on the **final** work set of the session (no more work sets remain), advance cleanly to Screen 5 rather than remaining on Screen 2 with `"Rest up"` copy and active logging buttons.
   - Visual styling and 3-tier hierarchy are governed by the style guide.
6. **Incoming-Set Clean Slate & No Check-Ins:**
   - Never display a missed-rep banner on Screen 2; leaving rest (timer completion or `Skip rest`) clears any transient banner state.
   - Do not display energy-level selectors, mood checks, or RPE prompts on this screen.

### Screen 3: Multi-Sensory Rest Timer & Delta Preview
1. **Context:** Full rest interval between **work sets** (`Work set 1` through `M − 1`, default `03:00`). Intermediate warm-up sets bypass this screen; the final warm-up uses the shorter Pre-work set breather (§2.E) before `Work set 1`.
2. **Visual Timer:** Countdown timer ticking down (e.g., `03:00`).
3. **Delta Preview:**
   - `Keep current weight on bar for Set 2` or `Next change: + 2.5 kg per side`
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
3. **Environment Segment Selector:** `[ Same rack ]` | `[ Separate station ]`
4. **Contextual Action Plan (Following §2.G exercise-specific rules):**
   - *If drop-down (e.g., Squat 70 kg → Bench press Empty bar 20 kg):*
     - Unload directive: `"Strip Squat bar to empty bar"`
     - Plate guidance (LIFO outer-to-inner order): `"Remove heavy plates (slide off the 5 kg and 20 kg pairs) · return to tree."`
     - Physical adjustments:
       - `"Lower J-cups to #9 · safeties to #5"`
       - `"Roll flat bench into rack"` *(if Same rack)* or `"Move to flat bench station"` *(if Separate station)* — never mention a flat bench on transitions that do not involve Bench press.
     - Omit any redundant `Load` step when the bar stays empty; let the `Next:` summary card own that confirmation.
   - *If floor transition (e.g., Bench/Squat → Deadlift/Row):*
     - Clear unload: `"Unload rack bar completely · leave station tidy"`
     - Platform guidance: `"Move to deadlift platform on floor"`
     - Weight prep: `"Next target: Deadlift empty bar / 60 kg (20 kg big plates on ground bar)"`
5. **Next-Lift Summary Card:** e.g., `Next: Bench press — Empty bar (5 reps × 20 kg)` (plain gym-floor copy, no internal state jargon).
6. **Primary Action:** `Continue to Bench press`

### Screen 5: Session Complete & "Banked" Payoff
1. **Header & Affirmation:**
   - Session context pill: e.g., `Low Battery session • Workout A`.
   - Title: `Workout banked.` (`28px` extra-bold Figtree, primary ink `#12161A` / `#F8FAFC`). **No subtitle.**
   - Directly below the title: soft green affirmation banner with a checkmark prefix and one rotating anti-shame affirmation (visual treatment in the style guide). Display **one** message only—never stack a separate missed-rep banner.
     - **Default (all work sets hit 5 reps, or warm-up-only session):** Display one short rotating affirmation per session (e.g., *"Inertia: defeated. You got under the bar today. Future you says thanks."* or *"Even the smallest deposit earns interest. Banked. Go rest."*).
     - **Missed work set:** Derive from the session's recorded *work-set* outcomes (never warm-ups, and never leftover banner state from Screen 3). Replace the rotating affirmation with end-of-session copy omitting `"Rest up"` (e.g., `Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover.`, using the most recent missed work set if more than one fell short).
   - No speaker/mute toggle in this header (there is no active timer or cue on Screen 5); keep the top row to the status pill so header controls never overlap. There is currently no settings gear or other header control on this screen.
2. **Automatic Commit & Persistence:**
   - Opening Screen 5 commits and persists the finished session immediately (ledger, session history, workout rotation, and progression) so force-closing the app never loses it.
   - Opening Screen 5 is idempotent: re-opening/re-mounting re-persists without double-counting sessions or advancing the workout rotation twice.
   - Effort and quick note auto-save on selection/change and again before closing.
3. **Multi-Sensory Payoff Trigger:**
   - Haptic: Dual resonant "vault lock" tactile pattern (respecting the saved mute/haptics preference).
   - Audio: Warm, subtle mechanical thud/chime (respecting the saved mute preference; must not interrupt background audio).
   - Visual confirmation of the session being banked (commemorative top-lift medallion and card structure governed by the style guide; no confetti).
4. **Card 1 — "Today's workout" (Current Session Only):**
   - Separate card headed `Today's workout` (`14px` semibold sentence case), covering today's session only.
   - **Top-lift medallion & pill:** A responsive `76×76` (`72×72` at `≤360px` width) circular commemorative weight-plate medallion on an `80×80` viewBox showing only the dynamic token weight (auto-sized numeral horizontally centered and raised slightly above vertical center: `18px`/`y=44` for 1–2 digits, `15px`/`y=43` for 3 digits, `13px`/`y=42.5` for decimals or longer values, plus `7.5px` `KG` tucked 10.5 units beneath each numeral baseline at `y=54.5`/`53.5`/`53` respectively) with filled laurel wreaths and six paired leaf clusters per branch pushed out near the rim meeting at a bottom-center anchor dot, subtle notch ring, no inner green ring, larger collar, and light/dark token palettes. **No lift name inside the medallion.** Stack it above a horizontal pill (`6px` gap, `18px` height, `0 8px` padding, `10px` bold tracked text): `NEW PR` when 1+ work-set lifts are a PR, `TOP LIFT` when work sets exist but no PR, quiet `WARM-UP` for a warm-up-only exit.
   - **Token weight priority & PR logic:** If any completed work-set lifts are PRs, the coin shows the highest working weight among today's PR lifts (even when a non-PR lift is heavier, e.g. a `50 kg` Bench PR beats a `70 kg` non-PR Squat). Otherwise it shows the highest working weight among today's completed work sets; warm-up-only falls back to the highest logged warm-up load. A lift's first logged work set counts as a PR; each lift's top work weight is compared against its previous saved best (warm-ups never count).
   - **Stacked two-column lift rows with identification:** One row per lift in first-logged order beside the medallion; lift name left-aligned in sentence case inside a `flex items-center` identity group, compact work-set-only summary right-aligned (`tabular-nums`, single line, no wrap before `@`, no `•` bullets or mixed `·`/`•` separators—only `×`, `@`, `·`, `,`):
     - Uniform work reps & weight (1+ work sets): `{sets} × {reps} @ {weight} kg` (e.g., `3 × 5 @ 70 kg`, `1 × 5 @ 70 kg`).
     - Uneven work reps at one weight: `{reps joined with ", "} @ {weight} kg` (e.g., `5, 5, 4 @ 70 kg`). Never join per-set rep counts with `/` after `×` (e.g., avoid `2 × 1/2`).
     - Fallback when work sets differ in weight: `{sets} sets · {total_reps} reps @ top {max_weight} kg`.
     - 0 logged work sets (abandoned during warm-ups): `{n} warm-up set · {total_reps} reps` (singular) / `{n} warm-up sets · {total_reps} reps` (plural) (e.g., `2 warm-up sets · 10 reps`).
     - Warm-up sets never mix into work-set counts, reps, or displayed working weights.
     - **PR state (1+ PR lifts):** Render a compact flat inline `PR` pill directly after the lift name on EVERY PR row (multiple PRs supported): `15px` height, `0 4.5px` padding, `9999` radius, `9px` bold uppercase, `0.4px` tracking, line-height `1`, `5px` left margin, vertically centered. Light `#ECFDF5` fill / `1px #A7F3D0` border / `#047857` text; dark `#0D2820` fill / `1px #065F46` border / `#34D399` text. Keep set/weight strings in normal ink on PR rows.
     - **TOP LIFT state (work sets, no PRs):** No inline pills; tint ONLY the weight portion (e.g. `70 kg` in `1 × 5 @ 70 kg`) emerald (`#047857` light / `#34D399` dark, font-weight `600`) on rows matching the coin weight (tied rows all tint); leave non-matching rows and set/rep prefixes neutral.
     - **Warm-up-only state:** No PR pills or weight tinting; work-free warm-up summary and `WARM-UP` pill.
     - **Narrow viewport (`≤360px`):** Use the `72px` coin, `12px` gap before the lift list, `13px` row text, `flex items-center` on the lift-name + `PR` pill group, and no-wrap summary so lines like `Overhead press [PR]   5, 5, 4 @ 70 kg` stay on one clean line without overlap or awkward wraps.
   - **Centered session volume below divider (trimmed vertical padding):** `+{volumeToday.toLocaleString()} kg` (e.g., `+1,920 kg`) above one centered `13px` regular label: `Volume today · incl. warm-ups` when 1+ warm-up sets contributed, or `Volume today` when 0 warm-up sets were logged (keep the suffix inline, never stacked). Lift rows keep a comfortable `14–16px` gap from the token stack (`12px` at `≤360px`).
   - **Warm-Up-Inclusive Volume:** `Volume today` and `Lifetime` sum `weight × reps logged` across all logged sets (warm-ups + work sets) using each set's actual logged weight, so every rep moved counts—including warm-up-only early exits.
   - **Strict Additive Rule:** Never display streaks, overdue days, missed workouts, or calendar grids.
5. **Card 2 — "Lifetime vault" (Additive Cumulative Ledger):**
   - Separate card with breathing room below Today's workout, headed by a small hollow outline padlock icon + `Lifetime vault` (`13px` semibold sentence case).
   - **50/50 two-column stat split** separated by a vertical divider, with each column's value and label centered within its column—no prose sentences and no concatenated `Lifetime · N sessions` label: left `{lifetimeVolume.toLocaleString()} kg` above `Total volume`; right `{totalSessions.toLocaleString()}` above `Session` / `Sessions` (singular/pluralized).
6. **The Forward Momentum Bridge:**
   - Always advance the scheduled workout rotation once a session is banked (including warm-up-only and partial Low Battery sessions), e.g., `Workout A` → `Workout B` → `Workout A`.
   - Separate compact single-line card (small muted bookmark icon vertically centered with the first text line): `Next up: Workout B • Squat — Empty bar (5 × 20 kg)` with subtext `Your spot is saved.` Keep the compact `{reps} × {barWeight} kg` form on one line with no wrap or orphaned `20 kg)` at `360px`. Include the upcoming workout label alongside its first lift so repeating a shared lift (like Squat) clearly signals progression.
7. **Optional 2-Tap Logging (Reflection):**
   - Effort question: `How did it feel today?` with three options: `Easy` | `Solid` | `Grind` (unselected chips, no pre-selection).
   - **No Prior-Session Echo:** Do not display previous/carried-forward effort ratings anywhere on Screen 5 (including inside the Forward Momentum Bridge or beside the effort prompt).
   - **Default State:** Unselected (`null`) by default—closing without tapping leaves effort unrecorded.
   - Optional quick note text field (`Quick note (optional)...`).
   - **Auto-Save:** Effort and note selections persist on change and again before closing, with no duplicate session entries.
8. **Other Retained Elements:** Deload notices (e.g., `Next session` card with the `"Building speed: dropping weight 10% to move the bar fast today."` message and weight change) and the Full Battery-only `"The Governor"` Safe Bonus card (style guide §5.10) render as separate cards with unchanged behavior.
9. **Primary CTA:** `Done` (pinned bottom footer; the session is already committed and persisted when Screen 5 opens; saves any entered effort/note and closes cleanly to Launch).

---

## 4. Functional Plate Solver Rules

### Inventory Boundaries
* The user registers available inventory: bar weight (default 20 kg) and plate pairs (e.g., [20, 15, 10, 5, 2.5, 1.25]).
* **Interim default cap (until GymProfile inventory editing is wired up):** one pair each of `15`, `10`, `5`, `2.5`, and `1.25 kg`, with multiple `20 kg` pairs as needed.
* Solver calculates weights per single side: `(Target Weight - Bar Weight) / 2`.

### Loading Order (LIFO)
* Plates stack from heaviest inside to lightest outside.
* Delta calculation compares current physical stack to target physical stack.
* Shared prefix remains untouched: outer plates only slide off (`toRemove`) and new outer plates slide on (`toAdd`).

### Hybrid Rules
* **Warm-up Progression:** Default to 4 warm-up sets (empty bar as Set 1 plus 3 loaded sets) whenever enough distinct lighter loads exist between `barWeight` and `workingWeight`. Every warm-up must be strictly increasing and strictly lighter than the working weight; gracefully reduce to fewer sets only when the working weight is too close to the bar to fit 4 distinct steps, and generate 0 warm-ups when `workingWeight === barWeight`. Target the loaded steps at ~50%, 70%, and 85% of the working weight (clamped to an even near-bar floor when needed), then snap each to a plate-friendly achievable finite-inventory clean load strictly inside `(prevWeight, workingWeight)` within `± max(5, 0.10 × workingWeight)` kg. Keep a light plate-churn bias: prefer weights near the target that need fewer plates (avoiding tiny change-plate detours), then break close ties by fewest LIFO plate changes, fewest plates, closest weight, and heavier weight. Use realistic plate-friendly loads (e.g., 70 kg: `20 [] -> 40 [10] -> 50 [15] -> 60 [20] -> work 70 [20, 5]`). If an add-only step would exceed available pairs, fall back to a clean descending load with the real LIFO removal/swap delta. Never pass battery level into the warm-up generator and never filter/truncate warm-ups by battery. Ramp-up optimization will be revisited after real-world testing across varying working weights.
* **Work Set Progression:** Anchor to standard, clean plate setups.
* **Rounding Fallback:** If exact target cannot be met by available inventory, round to the closest achievable increment and notify: *"Loading 72.5 kg instead of 73 kg (nearest available)"*.

---

## 5. Behavioral Edge Cases & System Rules

### A. Missed Reps & Deloading
* Missing target *work-set* reps never triggers punitive failure banners or Screen 2 banners. Transient feedback appears only on Screen 3 when another work set remains, and end-of-session messaging replaces the rotating quote in the Screen 5 affirmation banner (per §2.H and Screens 3 & 5).
* Warm-up sets never trigger missed-rep feedback and never count toward the 3-session deload rule.
* If the same working weight falls short for 3 consecutive sessions, trigger deload: reduce working weight by 10% for the next session.
* Prompt: *"Building speed: dropping weight 10% to move the bar fast today."*

### B. Long Absences
* If return interval exceeds 14 days:
  - Offer a 15–20% weight reduction option: *"Ease back in at 55 kg today to keep things smooth."*
  - Suppress dates, gaps, or missed workout counts.

### C. Hyperfocus Cap
* On Full Battery days, the session stops at the planned lifts.
* "Safe Bonus" allows only 1 designated 3-minute assistance movement, preventing a 90-minute exhaustion crash.

### D. Audio & Haptic Disruption
* Provide a direct toggle for mute/sound/haptic preference (shown on Launch and active screens; Screen 5 has no active timer, so it omits the speaker/mute toggle).
* Audio cues must not disrupt background music or headphone playback.

### E. Early Exit & Workout Rotation
* **0 Sets Logged:** Tapping `Bank today & head home` before completing any set returns quietly to Screen 1. Do not display Screen 5, do not record an empty session, do not increment the lifetime session count, and do not advance the workout rotation.
* **≥ 1 Set Logged (Warm-Up-Only or Partial Session):** Tapping `Bank today & head home` routes directly to Screen 5 (Session Complete & "Banked" Payoff):
  - Persist all logged sets to session history and the lifetime bank.
  - Advance the scheduled workout rotation (e.g., `Workout A` → `Workout B`).
  - Leave working weights unchanged for lifts whose work sets were not completed; do not count warm-ups or unattempted work sets toward the 3-session stall/deload counter.
   - Show the normal rotating affirmation in the Screen 5 affirmation banner unless a logged *work* set fell short.
  - Keep effort (`Easy | Solid | Grind`) unselected (`null`) by default.
* **Single Commit:** Persist the banked session and advance the workout rotation exactly once per completed session—opening Screen 5 commits and re-persists idempotently, and the `Done` CTA never double-advances or double-counts.
