# Tiny Lifts: Zero-Friction Strength Training App
## Product Requirements, Architecture, and Engineering Blueprint

> *"A zero-friction barbell training app designed to conquer workout overwhelm, math fatigue, and consistency hurdles—one tiny set at a time."*

**Repository:** `https://github.com/shaunnolan/TinyLifts`  
**Initial Programs:** StrongLifts 5x5 & Starting Strength  
**Target Platform:** React Native (Expo) — Android first, iOS ready

---

## 1. Problem Statement & Core Philosophy

### The Friction Points in Traditional Strength Apps
Most strength training apps assume reliable momentum and function like clean spreadsheets. For users who struggle with executive function, overwhelm, or consistency (especially those with ADHD), the real barrier isn't tracking reps—it's overcoming:

1. **Task Initiation Paralysis:** Opening an app to see 3 compound lifts, 15+ sets, and an estimated 60-minute duration immediately triggers dread and avoidance.
2. **Cognitive Setup & Math Tax:** Calculating barbell plate loads, warm-up increments, and equipment settings (rack pin heights, safeties, bench notches) drains finite executive function before rep 1.
3. **Time Blindness & Attention Drift:** 3–5 minute rest periods invite phone unlocking, doomscrolling, and mid-workout abandonment.
4. **All-or-Nothing Drop-Off:** Strict linear progression and brittle day-streaks treat a missed day or stalled rep like "breaking" the plan, turning a short break into permanent abandonment.

### Core Philosophy
* **Progressive Disclosure:** Default the active screen to a single card showing only the **very next tiny physical step**. Hide remaining sets, remaining exercises, and session duration by default.
* **The "Empty Bar" Contract:** Shrink the starting commitment to the lowest possible threshold—warm up and do just 1 set with explicit, guilt-free permission to bank the workout and leave.
* **Zero-Math Loading:** Offload all plate math. Tell the user the exact physical plate change per side based on their saved barbell sleeve inventory.
* **Elastic Consistency:** Replace rigid streaks with rolling momentum windows and shame-free re-entry after breaks.

---

## 2. Core Feature Mechanics

### A. Task Triage / Battery Level Selector (The Launch Fork)
Instead of a binary *full session vs. skip*, users select their energy level at launch:
* **Low Battery (1-Lift Maintenance • ~10–12 min):** Primary scheduled lift only (e.g., Squat). 2 warm-ups + 1 top work set. Treated as a 100% successful session.
* **Half Tank (Reduced Volume • ~25 min):** Cuts working volume from `5×5` to `3×5` (or `3×3` for Starting Strength) to reduce fatigue while keeping momentum alive.
* **Full Tank (Standard • ~50 min):** Standard StrongLifts 5x5 or Starting Strength session.

### B. The "Empty Bar" Contract
* Default launch card presents **Set 1: Empty Bar (20 kg × 5 reps)**.
* Reassurance copy: *"Warm up and do just this first set. If you choose to stop right after, you bank the workout. No guilt."*
* Natural exit checkpoints (`Bank today & head home`) appear calmly after Work Set 1 and between lifts.

### C. Zero-Math Delta Plate Loading (LIFO Stack)
* Users configure **Plate Profiles** (e.g., `Home Rack`, `Commercial Gym`) with bar weight, available plate **pairs** (e.g., `20, 15, 10, 5, 2.5, 1.25 kg`), and optional collar weight.
* Displays **one side of the barbell sleeve only**, labeled `Per side`, with proportional, color-coded plates.
* Shows **delta instructions** (what to remove/add from the *current* bar) rather than forcing the user to compare two static weight totals.
* **Loading Strategies (per Plate Profile):**
  * **Clean Work Set *(Default Hybrid)*:** Lazy add-only warm-ups to minimize swaps, followed by one intentional reset to big plates for the flat working sets (maximizing the "big plate" confidence cue).
  * **Fewest Swaps:** Strictly minimizes plate removals across all sets.
  * **Big Plates First:** Greedy largest-plate loading from warm-up through work sets.

### D. Safety-First Station Transfers & Equipment Notes
* Equipment reminders (J-cups, safety pin height, bench notch, grip width) appear prominently on Set 1 of a lift and collapse into a subtle info icon afterward.
* **Default Safe Transfer:** Instructs users to unload the bar before moving between stations (e.g., Bench → Floor), explicitly previewing which plates go straight back on so there is no confusion.
* **Optional Shortcut:** Secondary button (*"Bar is already at station / safe to carry loaded"*) bypasses unloading when appropriate.

### E. Pre-Work Breather & Haptic 3-2-1 Count-In
* **Pre-Work Breather:** Optional `0:45–1:00` countdown between the final warm-up and heavy Work Set 1 (with a one-tap `Skip to Set` option).
* **Ready Count-In:** At the end of a rest timer, the phone delivers **3 short pulses → 1 long vibration** (`3... 2... 1... Lift`) so the user can keep the phone on the rack or floor instead of watching the screen.
* **Background-Safe Timers:** Backed by saved `restEndsAt` timestamps and scheduled local notifications (including a T-minus 45s heads-up) so Android throttling doesn't break timers.

---

## 3. Additional ADHD Behavioral Patterns & Safeguards

1. **The "2-Minute Runway" (Transition Friction / Step Zero):**
   * Optional pre-workout micro-checklist to break down invisible prep fatigue: *Grab water → Shoes on → Belt/chalk/audio → Walk to rack*.
2. **Micro-Novelty & "Side Quests" (Combating 4–6 Week Novelty Decay):**
   * Low-stakes variety options that keep the core program intact (e.g., pause-squat warm-up variations).
   * Tangible milestone equivalencies (e.g., *"You just squatted the weight of a washing machine"* / session tonnage comparisons).
   * Unlockable visual themes and plate styles (vintage cast iron vs. competition bumpers).
3. **Object Permanence & Anchor Prompts ("Out of Sight, Out of Mind"):**
   * Minimalist Android home-screen widget showing only the next move (`Next: Squat — Empty Bar`) that launches directly into Set 1.
   * Reminders anchored to physical routines (*"Just got home?"*) and zero-pressure re-engagement nudges after 5+ days away.
4. **Low-Stakes "Rest Snacks" (Under-Stimulation During Rest):**
   * Optional 20-second tasks inside the rest timer (e.g., *"Load next plate"*, *"3 bodyweight hip hinges"*, *"Check eye gaze cue"*) paired with a visual shrinking progress bar to prevent doomscrolling.
5. **"The Governor" (Hyperfocus Crash Protection):**
   * Gently nudges users not to turn a high-energy day into an overtraining crash that derails the rest of the week.
   * Offers a capped **"Safe Bonus"** finisher (e.g., 1 quick accessory set or 1-minute dead hang).
6. **Rejection Sensitive Dysphoria (RSD) Reframing:**
   * Zero red `FAILED`, `MISSED`, or `OVERDUE` banners.
   * Objective, neutral copy: *"4 reps logged. Gravity won rep 5 today — rest well."*
   * Seamless deload framing: *"Building speed: backing down 10% today to move the bar faster."*
   * Opt-in lift-order swap (e.g., bench first if the squat rack is intimidating or busy).

---

## 4. Screen-by-Screen User Flow (4-State Core Loop)

| State | Primary Focus (Shown) | Intentionally Hidden |
| :--- | :--- | :--- |
| **1. Launch / Triage** | Energy selector (`Low Battery` / `Half Tank` / `Full Tank`), first move card (`Squat — Empty Bar`), `START EMPTY BAR` button | Full exercise list, total duration, weekly calendar, streaks |
| **2. Active Set** | Lift name, oversized target (`5 Reps × 70 kg`), single-side LIFO plate diagram, setup notes (Set 1 only), `DONE — 5 REPS` + `Hit fewer than 5 reps` | Remaining volume, PR charts, noisy dashboards |
| **3. Rest / Transition** | Shrinking visual bar timer, delta plate loading card, optional Rest Snack, T-minus 45s heads-up, 3-2-1 haptic count-in | Social feeds, complex menus |
| **4. Checkpoint / Close** | Calm confirmation of banked work, `Next Lift` button, low-pressure `Bank today & head home` exit, optional 2-tap `Future You` bookmark (`Easy / Solid / Grind` + short note) | Red failure warnings, incomplete-session guilt |

### Non-Happy Path Handling
* **Missed Reps:** Tapping `Hit fewer than 5 reps` opens a simple grid (`1`, `2`, `3`, `4`, `Failed on 1st`). Auto-repeats weight next session; suggests a gentle 10% deload after 3 consecutive session stalls.
* **Missing Plate Sizes (e.g., no `1.25 kg` pairs):** Snaps to the nearest buildable weight and displays a clear note (*"Target: 42.5 kg • Building 40 kg — try a 6th rep if it feels light"*).
* **Returning After a Break (12–30 days):** No overdue banners. Offers a gentle 15–20% "shake off the rust" tune-up or a Low Battery session.

---

## 5. Visual Design System

* **Palette (100% Dark Mode for Low Gym Glare):**
  * Background: Deep slate / charcoal blue (`#0F172A` / `#131B2E`)
  * Card surfaces & muted outlines: Dark indigo-slate (`#1E293B`)
  * Primary CTAs & delta highlights: High-visibility emerald/mint green (`#10B981` / `#22C55E`)
  * Baseline loaded plates: Soft muted blue; newly added plates highlighted in glowing emerald
* **Typography:** High-contrast sans-serif (Inter / Roboto) with oversized target weights and calm, minimal metadata.

---

## 6. Plate Solver Algorithm Specification (LIFO Stack)

Because a barbell sleeve is physically **Last-In, First-Out (LIFO)**, transitions must be scored from the **outer tip of the sleeve** (longest shared prefix from the inner collar outward), not as unordered sets.

### Key Architectural Rules
1. Keep the solver in **pure TypeScript** (`src/utils/plateSolver.ts`) with zero React/UI imports so it can be thoroughly unit-tested.
2. Anchor the final working-set stack first, then score warm-up transitions using configurable penalties for plate pops and swap events.
3. Gracefully handle unbuildable target weights when small plates (e.g., `1.25 kg`) are missing.

```typescript
export interface PlateInventory {
  barWeight: number;        // e.g., 20
  availablePairs: number[]; // e.g., [20, 15, 10, 5, 2.5, 1.25]
  collarWeight: number;     // e.g., 0 (default)
  strategy: 'clean-work-set' | 'fewest-swaps' | 'big-plates-first';
}

export interface SetTransition {
  previousStack: number[];  // ordered inner -> outer, e.g., [10, 5]
  targetWeight: number;     // total barbell weight, e.g., 70
  inventory: PlateInventory;
}

export interface DeltaResult {
  targetWeight: number;
  actualWeight: number;     // may differ if rounded to buildable weight
  targetStack: number[];    // ordered inner -> outer
  toRemove: number[];       // popped from outer tip of sleeve
  toAdd: number[];          // pushed onto outer tip of sleeve
  isUnchanged: boolean;
  note?: string;            // e.g., rounding explanation
}
```

---

## 7. Technical Stack & Proposed Project Structure

### Stack Selection (Local-First, Offline-Ready)
* **Framework:** React Native + **Expo** (Managed Workflow) — Android first, iOS path preserved
* **Language:** **TypeScript** (strict mode for easier auditing of generated code)
* **Local Storage:** `@react-native-async-storage/async-storage` for fast prototyping / `expo-sqlite` once querying rolling consistency history
* **State Management:** **Zustand** (lightweight, zero-boilerplate)
* **Navigation:** **Expo Router**
* **Plate Diagrams:** **`react-native-svg`** (proportional, color-coded single-side sleeve)
* **Haptics & Timers:** **`expo-haptics`** + **`expo-notifications`** (using saved `restEndsAt` timestamps)

### Project Layout
```text
TinyLifts/
├── app/                      # Expo Router screens
│   ├── (tabs)/
│   │   ├── index.tsx         # Launch / Energy Triage Home screen
│   │   ├── workout.tsx       # Active Set / Rest / Checkpoint loop
│   │   └── settings.tsx      # Plate profiles & equipment notes
│   ├── _layout.tsx           # Global layout & dark theme
│   └── summary.tsx           # Session Complete & "Future You" bookmark
├── src/
│   ├── components/
│   │   ├── BarbellDiagram.tsx  # SVG proportional single-side plate sleeve
│   │   ├── CountdownTimer.tsx  # Visual shrinking rest bar + Rest Snacks
│   │   └── EnergySelector.tsx  # Low Battery / Half Tank / Full Tank
│   ├── utils/
│   │   ├── plateSolver.ts    # Pure TS LIFO delta plate-loading solver
│   │   └── programEngine.ts  # Pure TS SL 5x5 & Starting Strength rules
│   └── store/
│       └── workoutStore.ts   # Zustand offline session state
└── docs/
    └── workout_app_plan.md
```

---

## 8. 4-Week MVP Roadmap

* **Week 1 — Core Engine & Data Models**
  * Initialize Expo + TypeScript repo and local storage.
  * Build and unit-test `plateSolver.ts` (LIFO transitions, hybrid strategy, missing-plate rounding).
  * Build and unit-test `programEngine.ts` (StrongLifts 5x5 & Starting Strength progression, stalls, deloads).
* **Week 2 — Launch & Active Set UI**
  * Dark-mode design system tokens.
  * Launch screen with Energy Triage (`Low Battery` / `Half Tank` / `Full Tank`) and Empty Bar Contract.
  * Single-set focus card with proportional `react-native-svg` delta plate diagram.
* **Week 3 — Session Loop, Timers & Edge Cases**
  * Background-safe rest timer with `restEndsAt` timestamp, local notifications, and 3-2-1 haptic count-in.
  * Pre-work breather, safety-first station transfers, missed-rep logging, and Rest Snacks.
  * Session Complete screen with `Future You` bookmark.
* **Week 4 — Onboarding & Android Device Testing**
  * Plate profile setup screen and per-lift equipment notes.
  * Android build & real gym-floor testing on primary Android device.