# Tiny Lifts — Design System & Styleguide
**The Visual Language & UI Component Specifications for Overcoming Executive Dysfunction**

---

## 1. Visual Principles

1. **Calm & Low-Glare:** Muted surfaces, restrained contrast, and generous breathing room. Avoid gamified, frantic, or high-stimulation UI patterns.
2. **Clear Visual Hierarchy:** Reserve oversized typography and emerald accent colors for the single primary action on screen; keep secondary data quiet.
3. **Accessible Legibility:** Never rely on color alone to communicate state. Always pair color with clear labels, icons, shapes, or outlines.
4. **Consistent Casing:** Use **sentence case** across labels, headings, and buttons by default. Avoid letter-spaced all-caps, which triggers visual anxiety.
5. **Progressive Disclosure:** Present only the single next step. Future lifts, full set lists, and cumulative time are hidden during active training.

---

## 2. Typography

### Primary Font Family: Figtree
Chosen for its warm, humanist-geometric curves and approachable posture.

* **Source:** Google Fonts (`Figtree`, variable weight `300–900`).
* **Numeric Alignment:** Apply `font-variant-numeric: tabular-nums` on all numeric values (weights, reps, timers, counts) to prevent layout jitter when values update.
* **Casing:** Strictly sentence case across labels, headings, and buttons.

| Token | Size | Weight | Line Height | Tracking | Typical Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `display-1` | 44px | 800 (ExtraBold) | 1.1 | -0.02em | Primary oversized numeric or target displays |
| `h1` | 28px | 800 (ExtraBold) | 1.2 | -0.01em | Screen titles, app wordmark (`TINY LIFTS`) |
| `h2` | 20px | 700 (Bold) | 1.3 | -0.01em | Section headers, primary card titles |
| `body-lg` | 16px | 600 (Semibold) | 1.4 | normal | Primary CTA labels, prominent card text |
| `body-md` | 14px | 400 (Regular) | 1.4 | normal | Standard copy, descriptions, secondary notes |
| `body-sm` | 12px | 500 (Medium) | 1.4 | +0.01em | Status pills, metadata, secondary labels |
| `caption` | 11px | 500 (Medium) | 1.3 | +0.02em | Micro labels, diagram annotations |

---

## 3. Color Palettes

### Light Theme (Chalk & Steel)
High-contrast daylight legibility for bright commercial gyms or outdoor sunlight.

* **Canvas Background:** `#EEF1F3` (Chalk Ground)
* **Card Background:** `#FFFFFF` (Pure White)
* **Border / Separator:** `#DDE3E8` (Steel Band)
* **Primary Ink:** `#12161A` (Deep Graphite)
* **Secondary Ink:** `#56606B` (Brushed Slate)
* **Muted Text / Hint:** `#7E8B98` (Muted Steel)
* **Primary Accent (Action):** `#10B981` (Emerald)
* **Selected Tint:** `#ECFDF5` (Light Emerald Tint)
* **Selected Border:** `#059669` (Active Emerald)
* **Warning / Caution:** `#F59E0B` (Amber)
* **Neutral Accent Blue:** `#2563EB` (Calibrated Blue)
* **Destructive / Remove Accent:** `#EF4444` (Red)

### Dark Theme (Iron & Graphite)
Low-glare, non-fatiguing palette for dim garages, early mornings, and low-stimulation environments.

* **Canvas Background:** `#0D1115` (Iron Black)
* **Card Background:** `#171D24` (Dark Graphite)
* **Border / Separator:** `#26303B` (Muted Steel Dark)
* **Primary Ink:** `#F8FAFC` (Chalk White)
* **Secondary Ink:** `#94A3B8` (Slate Blue Gray)
* **Muted Text / Hint:** `#64748B` (Muted Iron)
* **Primary Accent (Action):** `#10B981` (Active Emerald)
* **Selected Tint:** `#064E3B` (Dark Emerald Tint)
* **Selected Border:** `#34D399` (Bright Emerald)
* **Warning / Caution:** `#F59E0B` (Amber)
* **Neutral Accent Blue:** `#3B82F6` (Calibrated Blue Dark)
* **Destructive / Remove Accent:** `#EF4444` (Red)

### Semantic Color & Contrast Rules
* **Reserve Emerald for forward action & additions** (primary CTAs, selected states, "add" cues).
* **Reserve Red/Amber for removals & caution** (subtracting, unloading, warnings)—never for shaming language.
* **SVG & Physical Object Outlines:** Apply a visible contrasting stroke (`1–1.5px`) on all plate outlines so dark plates never blend into dark card backgrounds, and light plates never wash out on light cards.
* **Redundant Indicators:** Never rely on color alone to communicate state. Always pair color with explicit `+`/`-` badges, border icons, or visual symbols.

---

## 4. Spacing, Radii & Layout Rules

* **Responsive Mobile-First Layout:** Compact, above-the-fold defaults preferred, but layouts **must** support safe vertical scrolling without clipping content for accessibility, user font scaling, and smaller devices.
* **Outer Margins:** `16px`
* **Section Gap:** `12px`
* **Card Inner Padding:** `12px` to `14px`
* **Touch Targets:** Minimum `48px` height (`52px` standard for primary buttons).
* **Corner Radii:**
  * Primary cards: `12px`
  * Pills & buttons: `8px`
  * Bottom sheets / modals: `16px`

---

## 5. UI Component Specifications

### 5.1. The "2-Minute Runway" Card (Launch Step Zero)
* **Visual Styling:** Compact top-pinned micro-checklist card with light background tint (`#F8FAFC` / `#161C23`).
* **Interactive Elements:** Checkboxes with subtle stroke transitions, `caption` metadata text, and a quiet right-aligned button `All ready`.
* **State Transition:** Collapses smoothly upon completion to an unobtrusive pill: `✓ Prep complete • Water, shoes, audio, rack ready`.

### 5.2. Battery Level Selector (Task Triage)
* **Consistent Battery Metaphor:** Governed strictly by proportional 3-segment battery cell iconography. All lightning bolts (`⚡`) are excluded to avoid mixed power/electricity metaphors.
  * **Low Battery:** Single active bar indicator `[█░░]` (1 of 3 cells filled, depleted outline) / `🪫`
  * **Half Battery:** Two active bars indicator `[██░]` (2 of 3 cells filled) / `🔋` (half charge)
  * **Full Battery:** Three active bars indicator `[███]` (3 of 3 cells filled, full solid battery) / `🔋` (full charge)
* **Visual States:**
  * **Selected:** `Selected Tint` background, `Selected Border` (`1.5px`), bold primary text, and a green check badge.
  * **Unselected:** Subtle border (`1px`), muted proportional battery icon, and `caption` metadata (`1 Lift • ~10m`, `3×5 • ~25m`, `5×5 • ~50m`).
* **Active Detail Strip:** A dedicated full-width helper banner immediately below the row explaining the selection: `✓ Low Battery: 1 top work set. Go home guilt-free.`

### 5.3. The Empty Bar Contract Card
* **Layout:** Centered or prominent card in the primary viewport.
* **Graphic:** Proportional vector illustration of a single empty barbell sleeve labeled `Empty Bar (0 plates) • 20 kg`.
* **Reassurance Box:** Styled inside a warm container with soft border, using `body-md` italic/regular: *"Warm up and hit just this first set. If you choose to stop right after, you bank the workout. No guilt."*
* **Metadata Badge:** Small pinned icon line: `📍 Rack: J-Cups #12 · Safeties #7 | Home Rack` with an inline `edit` button.

### 5.4. Zero-Math Delta Loading & Barbell Sleeve Diagram
* **Proportional Plate Sizing:** Heavier plates are visually wider/thicker than lighter plates.
* **LIFO Sleeve Component:**
  * Fixed barbell base on the inner side (left), extending horizontally to the sleeve collar (right).
  * Existing plates in muted slate/blue with contrasting `1px` borders and internal weight labels (`20`, `15`, `10`, `5`, `2.5`, `1.25`).
  * **Addition State (+):** Bright Emerald highlighted plate sliding inward, accompanied by an explicit `+ 5 kg per side` badge and directional arrow.
  * **Removal State (-):** Amber/Red highlighted plate with outward directional arrow: `- 10 kg per side (take off outer 10 kg)`.
  * **Collar Lock:** Distinct end-clamp visual marking the end of the stack.

### 5.5. Pre-Work Set Breather
* **Visual Styling:** Soft amber/gold micro-card with subtle pulse animation.
* **Elements:** Countdown timer `0:45` in tabular numbers, supportive text: *"Weights are loaded. Catch your breath before Set 1."*, and a secondary button: `Skip to Set`.

### 5.6. Active Set View & Neutral Rep Grid
* **Focal Number:** `display-1` (`5 Reps × 70 kg`), sitting directly above `Work Set • Target: 5 clean reps`.
* **The Touch Grid:**
  * Primary full-width button `DONE — 5 REPS` (Emerald, `52px` height).
  * Secondary button `Hit fewer than 5 reps` (Secondary stroke, neutral tint).
  * When tapped, reveals a neutral 4-button row: `[ 1 ] [ 2 ] [ 3 ] [ 4 ]` without failure labels.
* **Reframing Outcome Card:** When < 5 reps are selected, display: *"Gravity won that rep today — set logged. Rest up, we'll hit it again next time."*

### 5.7. Rest Timer, Rest Snacks & The Single-Cue Alert
* **Timer Display:** Oversized `display-timer` numbers (`02:14`) with a quiet circular or linear shrinking progress bar.
* **Rest Snack:** Centered, 1-line card using `body-sm`: `💡 Mobility snack: 3 deep bodyweight hip hinges`.
* **The Single-Cue Alert (at T-minus 30s):**
  * Full-width alert banner expanding with subtle emerald/amber accent.
  * Headline: `Time to step up`.
  * Body: `Get positioned and lift whenever you're ready — don't wait on the timer.`
  * Subtext: `Put down phone, set grip, find footing, and lift when braced.`
* **The Silent State (at 0:00):**
  * Completely silent and still. No buzzers or flashing overlays. The screen transitions quietly to the Active Set layout.

### 5.8. Station Shift & Environmental Selector
* **Layout:** Multi-step transition card when switching exercises.
* **Environment Toggle:** Segmented toggle at top: `[ Same Rack ]` | `[ Separate Station ]`.
* **Step-by-Step Cards:**
  * Clear numbered visual items: `1. Remove 20 kg plates`, `2. Lower J-cups to #9, Safeties to #5`, `3. Roll bench into rack`.
  * Status: `Next: Bench Press — Empty Bar (20 kg × 5)`.

### 5.9. "The Governor" Safe Bonus Card
* **Visual Styling:** Soft boundary container with delicate padlock/shield icon.
* **Elements:** `1 Safe Bonus Exercise (3 min max)`, toggle button `[ Add 1 set of curls / hang ]`.
* **Messaging:** *"You killed it today. Saving that extra 10% of energy is how you protect next session."*

### 5.10. Shame-Free Re-entry Card (>14 Days)
* **Visual Styling:** Warm greeting card with welcome icon (e.g. handshake/wave).
* **Copy:** *"Good to see you back. No penalties, no catch-up needed."*
* **Option Button:** `[ Ease in at 55 kg (-15%) ]` and secondary `[ Stick to planned 65 kg ]`.

### 5.11. Android Home Screen Widget (Object Permanence)
* **Visual Styling:** Compact 2x2 or 4x1 card matching system design.
* **Content:** App brand `TINY LIFTS`, immediate next physical action: `Next: Squat — Empty Bar (20 kg × 5 reps)`, and a single large action button: `Start`.

---

## 6. Motion & Sound Guidelines

### Sound & Haptics Toggle
* A prominent icon toggle `[ 🔈 / 🔇 ]` accessible on all active screens.

### Rest Timer Audio-Haptic Sequence
* **03:00 to 00:31:** Silent.
* **00:30 (Single-Cue Prompt):**
  * Haptic: Double-vibration pulse (`70ms` on, `50ms` off, `70ms` on).
  * Audio: Subtle dual-tone chime (`440Hz -> 554Hz`, `150ms`).
* **00:00 (Silent Rule):**
  * **Strictly silent.** Zero haptic, zero sound. Screen transitions seamlessly to the Active Set view.

### Plate Delta Slide Physics
* Duration: `320ms`.
* Easing: `cubic-bezier(0.16, 1, 0.3, 1)` (`easeOutExpo`).
* Interaction: Plate slides onto bar, followed by a slight `80ms` spring-settle as the collar snaps into place.

---

## 7. UX Voice & Tone

* **Supportive & Neutral:** Calm, matter-of-fact, and zero-pressure. Speak plainly without hype or guilt.
* **Anti-Shame Terminology:** Never use punitive words like `Failed`, `Missed`, `Overdue`, or `Broken`. Frame setbacks neutrally as ordinary data.
* **Plain, Concrete Verbs:** Prefer short, clear action labels that describe what happens right now (e.g., `Start`, `Done`, `Wrap up`, `Save`).
* **Concise Microcopy:** Keep helper text to one short sentence wherever possible so the UI stays easy to scan when tired.
