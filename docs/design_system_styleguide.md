# Tiny Lifts — Design System & Styleguide
**The Visual Language, Theme Tokens, & UI Component Specifications for Overcoming Executive Dysfunction**

> **Scope of this document:** This guide defines the **visual language, theme tokens, layout tokens, motion, component UI specifications, and voice/tone** of Tiny Lifts. All functional logic, screen-flow routing, and workout program rules reside in the product specification (`tiny_lifts_app_plan.md`).

---

## 1. Visual Principles

1. **Calm & Low-Glare:** Favor muted surfaces, restrained contrast, and generous breathing room over visual noise or loud gamification.
2. **Clear Visual Hierarchy:** Reserve oversized typography and high-visibility emerald accents strictly for the primary focal element or action on screen; keep secondary and metadata text quiet.
3. **Accessible Legibility:** Never rely on color alone to communicate state. Always pair color indicators with clear labels, icons, shapes, or outlines.
4. **Consistent Casing:** Use **sentence case** across all labels, headings, buttons, and badges by default. Avoid letter-spaced uppercase (all-caps), which adds visual noise and triggers executive anxiety.
5. **Progressive Disclosure:** Present only the single next physical step. Future exercises, upcoming sets, and total session duration are hidden during active training.

---

## 2. Typography

### Primary Font Family: Figtree
Chosen for its warm, humanist-geometric curves, approachable posture, and high readability at all sizes.

* **Source:** Google Fonts (`Figtree`, variable weight `300–900`).
* **Numeric Alignment:** Apply `font-variant-numeric: tabular-nums` on all numeric values (weights, reps, timers, counts, statistics) to prevent layout jitter when values update.
* **Casing:** Strictly sentence case across labels, headings, buttons, and micro-copy.

| Token | Size | Weight | Line Height | Tracking | Typical Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `display-1` | 44px | 800 (ExtraBold) | 1.1 | -0.02em | Primary oversized numeric or target displays (`5 reps × 70 kg`) |
| `display-timer` | 44px | 700 (Bold) | 1.1 | 0.00em | Rest timer countdown display (`02:14`) |
| `h1` | 28px | 800 (ExtraBold) | 1.2 | -0.01em | Screen titles, app wordmark (`TINY LIFTS`) |
| `h2` | 20px | 700 (Bold) | 1.3 | -0.01em | Section headers, primary card titles (`Squat — First warm-up`) |
| `body-lg` | 16px | 600 (Semibold) | 1.4 | normal | Primary CTA labels, prominent card text |
| `body-md` | 14px | 400 (Regular) | 1.4 | normal | Standard copy, descriptions, secondary notes |
| `body-sm` | 12px | 500 (Medium) | 1.4 | +0.01em | Status pills, metadata, secondary labels |
| `caption` | 11px | 500 (Medium) | 1.3 | +0.02em | Micro labels, diagram annotations, plate weights |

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
* **Selected Tint:** `#ECFDF5` (Light Emerald Tint; legacy accent surfaces)
* **Selected Border:** `#059669` (Active Emerald; legacy accent surfaces)
* **Selection Fill (`selectionFill`):** `#ECFDF5` (Mint Selection Fill)
* **Selection Border (`selectionBorder`):** `#10B981` (Emerald Selection Border)
* **Selection Ink (`selectionInk`):** `#047857` (Dark Emerald Selection Ink)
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
* **Selected Tint:** `#064E3B` (Dark Emerald Tint; legacy accent surfaces)
* **Selected Border:** `#34D399` (Bright Emerald; legacy accent surfaces)
* **Selection Fill (`selectionFill`):** `#0D2820` (Deep Green Selection Fill)
* **Selection Border (`selectionBorder`):** `#10B981` (Emerald Selection Border)
* **Selection Ink (`selectionInk`):** `#34D399` (Bright Emerald Selection Ink)
* **Warning / Caution:** `#F59E0B` (Amber)
* **Neutral Accent Blue:** `#3B82F6` (Calibrated Blue Dark)
* **Destructive / Remove Accent:** `#EF4444` (Red)

### Semantic Color & Contrast Rules
* **Emerald (`#10B981`):** Reserved for forward actions, additions, and confirmations (primary CTAs, Option A selection borders/fills, "+ Add" indicators).
* **Red/Amber (`#EF4444` / `#F59E0B`):** Reserved for physical removals and caution in active barbell diagrams (subtracting, unloading)—never associated with punitive or shaming vocabulary. Sequential checklist badges and step numbers (e.g., Station shift in §5.8) stay visually neutral with monochrome labels/symbols instead of splitting across amber and emerald.
* **Barbell Plate Fills:** On barbell sleeve diagrams (§8), plate fill colors encode **weight identity**; `#10B981` and `#EF4444`/`#F59E0B` apply strictly to delta outlines, arrows, and badges rather than replacing plate fills (§8.6).
* **Physical Object Outlines:** Always pair light or dark plates and steel hardware with contrasting strokes and subtle shading/shadow so shapes stay legible in both light and dark themes (exact values in §8.4–§8.5).
* **Redundant Indicators:** Never rely on color alone to communicate state. Always pair color shifts with explicit `+`/`-` badges, border icons, or visual symbols.
* **Option A Selection Tokens (`selectionFill` / `selectionBorder` / `selectionInk`):** Govern all single-select controls (segmented rails, Battery selector, Station shift environment, Screen 5 effort chips), compact toggle-like buttons, and active mini plate tiles. Selected = mint fill, `1px` emerald border, bold dark-emerald text, and no checkmarks. Existing `selectedTint` / `selectedBorder` remain for legacy accent surfaces such as the Screen 5 affirmation banner and selected cards—never for passive status pills. See §5.15. Boolean Settings preferences use the pill toggle switch pattern instead (§5.16).
* **Passive Status & Readout Pills:** Passive info pills are **borderless**—never give them a mint selection fill plus `1px #10B981` (or `selectedBorder`) border, which is reserved strictly for active/selected interactive controls. Top context/status pills (program/workout, active set, rest, breather, station shift, session complete) are borderless: warm-up/neutral passive pills use `#F1F5F9` fill / `#475569` text (Light) and `#1E2630` fill / `#CBD5E1` text (Dark); the active work-set status pill uses borderless soft mint `#ECFDF5` fill / `#047857` text (Light) and `#0D2820` fill / `#34D399` text (Dark). The bottom plate-change readout is the borderless `PlateChangeStrip` (amber Remove strip above mint Add strip with individual mini-plate chips; see §8.6), while the green loading arrow inside the sleeve stays unchanged.
* **Non-Color Cues:** Single-select controls rely on fill, border, bold label weight, and accessibility selected state. Multi-select toggles keep a structural cue: solid active ring vs dashed inactive ring on mini plate tiles, and checkmarks only on the existing Runway checklist multi-select chips. Settings Boolean preferences use pill toggle switches whose ON/OFF track color and thumb position communicate state without checkmarks (§5.16). See §5.15.
---

## 4. Spacing, Radii & Layout Rules

* **Responsive Mobile-First Layout:** Design for comfortable fit on standard iOS and Android viewports (e.g., `390×844px`). While above-the-fold compact layouts are preferred, screens **must** allow safe vertical scrolling as a fallback so user font-scaling or smaller devices never clip content.
* **Outer Margins:** `16px`
* **Section Gap:** `12px`
* **Card Inner Padding:** `12px` to `14px`
* **Touch Targets:** Minimum `48px` height (`52px` standard for primary buttons).
* **Corner Radii:**
  * Primary cards: `12px`
  * Gentle reminders Settings card: `16px` (§5.16)
  * Pills, chips, and buttons: `8px` (passive status pills: `9999px`)
  * Bottom sheets / modals: `24px` rounded top corners for bottom sheets (legacy modal `16px`)

---

## 5. UI Component Specifications

### 5.1. The "2-Minute Runway" Pill (Optional Prep)
* **Placement:** Positioned directly **below** the `Tiny Lifts` header and greeting, and **above** the Battery Level Selector, using the standard `12px` section gap. Never placed above the app title.
* **No Homepage Carryover Card:** Screen 1 renders no `Last session banked` card, text line, banner, or reserved placeholder above Quick prep. The automatic Shame-Free Re-entry Card (§5.11) is the only conditional slot here: when active it sits directly below the greeting and directly above the `Quick prep (optional) · 0/4` row; when hidden it renders nothing and reserves zero gap, so the greeting flows directly into Quick prep. Persisted session history, last-session effort/note, and timestamps stay in storage for Screen 5 and re-entry tier evaluation.
* **Default State (Collapsed Pill):** A quiet single-line row (~44px height) with soft tint background (`#F8FAFC` / `#161C23`), subtle `1px` border, and trailing chevron (`▾`).
  * Label (sentence case, no lightning icon): `Quick prep (optional) · 0/4`
  * Completed label: `✓ Prep complete · 4/4`
* **Expanded State (2×2 Chip Grid):** Tapping the pill expands a compact 2×2 grid of toggle chips (`48px` minimum height, `8px` radius):
  * `Water` | `Shoes`
  * `Audio` | `Rack`
  * Unselected: `Card Background` fill, `1px` `Border / Separator`, muted label. Selected: `selectionFill` fill, `1px` `selectionBorder`, bold `selectionInk` label, and a small `selectionInk` checkmark (multi-select checklist; checkmarks stay).
  * Collapses quietly on tapping the header pill again or automatically once 4/4 are checked (with a gentle `300ms` delay).

### 5.2. Battery Level Selector (Task Triage)
* **Metaphor Enforcement:** Strictly governed by a proportional 4-segment battery cell icon metaphor across the three selector options (Low, Half, Full). No lightning bolts or mixed power icons.
  * **Low Battery:** Single active bar `[█░░░]` (1 of 4 cells filled)
  * **Half Battery:** Two active bars `[██░░]` (2 of 4 cells filled) / (half charge)
  * **Full Battery:** Four active bars `[████]` (4 of 4 cells filled) / (full charge)
* **Visual States (Option A, §5.15):**
  * **Selected:** `selectionFill` background, `1px` `selectionBorder`, bold `selectionInk` label, and a `selectionBorder`-colored battery icon. **No check badge.**
  * **Unselected:** `Card Background`, `1px` `Border / Separator`, muted proportional battery icon, and `caption` metadata (`1 lift • ~10m`, `3×5 • ~30m`, `5×5 • ~55m`).
* **Battery Helper Line (Borderless):** Render the active battery description as plain muted helper text directly on the app canvas immediately below the three tiles—no background fill, border, border-radius, or card padding, and no checkmark. Typography: `13px` / `18px` line height, medium weight (regular/medium allowed), left-aligned with the header/greeting, `Secondary Ink` (`#56606B` Light / `#94A3B8` Dark). Keep compact, balanced vertical spacing (`12px` below the tiles and `12px` above the following section/card; no fixed strip height), and leave no passive emerald-bordered boxes on Screen 1. The line switches dynamically with the selected battery option; keep all three strings compact and parallel so each stays on one line:
  * `Low Battery: 1 top work set, guilt-free.`
  * `Half Battery: Reduced volume, half the fatigue.`
  * `Full Battery: Full program, standard volume.`
* **Maintenance Cue (Half/Low Only):** When `Half Battery` or `Low Battery` is selected, render one calm maintenance line directly beneath the battery helper line inside the same quiet helper group (`4px` gap): `Maintenance today — weight holds, no stall penalty.` (`getMaintenanceCue` / `MAINTENANCE_CUE_COPY` in `src/copy/progressionCopy.ts`). Typography: `13px` / `18px`, regular weight, left-aligned, `Secondary Ink` (`#56606B` Light / `#94A3B8` Dark), plain text directly on the canvas with no background fill, border, border-radius, card padding, or emerald ink. Never render it on `Full Battery` (`getMaintenanceCue('full') === null`). Component: `src/components/MaintenanceCue.tsx` (`testID="maintenance-cue"` on Launch; `testID="battery-choice-maintenance-cue"` on the reduced-session choice). Must stay legible and unclipped at `360px` and `390px` in Light and Dark themes.

### 5.3. Homepage First-Set Card
* **Layout:** Centered or prominent card in the primary viewport on launch.
* **Shared First-Set Preview:** Populate from `getFirstSetPreview()` using the next exercise, its planned work weight/reps, the configured bar weight, and the active Plate Profile so the homepage card, Screen 5 bookmark, active Workout Set 1, and the widget's Launch/banked next-action preview can never drift out of sync. Run the scaled warm-up generator first: if warm-ups exist use `warmups[0]` (`weightKg`, `reps`), otherwise use the planned loadable work set. During an in-progress session, the widget instead follows the current planned next set (`widgetNextAction.ts`).
* **Header:** `{exerciseName} — {firstSetLabel}`, where `firstSetLabel` is `Empty bar` when the first set weight is at or below the bar, `First warm-up` when a warm-up set exists above the bar, or `First work set` when no warm-up exists. StrongLifts day-one defaults are bar-relative (`Squat`/`Bench Press`/`Overhead Press = bar`, `Barbell Row = bar + 10`, `Deadlift = bar + 20`), so on the default 20 kg bar Squat/Bench Press/Overhead Press show `Empty bar` (`5 reps × 20 kg`) until adjusted. Examples with explicit working-weight overrides: `Squat — First warm-up` (70 kg Squat / 7 kg bar), `Overhead press — Empty bar` (30 kg OHP / 20 kg bar), `Squat — Empty bar` (20 kg Squat / 20 kg bar), `Deadlift — First warm-up` (100 kg Deadlift / 20 kg bar), and `Squat — First work set` (22.5 kg work / 20 kg bar with no warm-up loadable below work weight).
* **Hero Metric:** `{reps} {reps === 1 ? 'rep' : 'reps'} × {fmtKg(weightKg)} kg` (e.g. `5 reps × 27 kg`); `fmtKg` strips trailing `.0`.
* **Graphic:** Reuse the shared active barbell sleeve renderer (§8) fed by `platesPerSide` from the same Plate Profile loader (preferring `>= 2.5 kg` plates when it is a warm-up set) so drawn plates match the displayed weight—e.g. `10 kg` per side for `27 kg` on a `7 kg` bar—and use a bare sleeve when the weight equals the bar. Keep existing IWF-standard plate colors and clean flat styling in both Light and Dark themes; no caption beneath the graphic.
* **Caption:** Styled inside a warm container with soft border, using `body-md` italic/regular: *"Hit just this first set. If you choose to stop right after, you bank the workout. No guilt."* Do **not** add an empty-bar primer note or footnote on the homepage; that cue lives strictly inside the active workout screen above Set 1.
* **Primary CTA:** `Start first set` across all states (warm-up, empty bar, or work set).
* **Equipment Metadata:** None. Rack-pin, hook, and catch-arm setup notes are intentionally omitted from the launch screen and the rest of the app; do not add them back. The card shows only the lift title, first-set metric, matching sleeve graphic, and reassurance copy.

### 5.4. Zero-math delta loading & barbell sleeve diagram
* **LIFO Sleeve Component:**
  * Fixed inner shaft and shoulder flange on the left, extending horizontally to an open loadable sleeve on the right (no collar block).
  * Loaded plates sit inner-to-outer (heaviest inside) with numeric weight labels (`25`, `20`, `15`, `10`, `5`, `2.5`, `1.25`, `0.5 kg`).
  * **Addition State (`+`):** Borderless `PlateChangeStrip` Add strip with individual circular plate chips and inward directional arrow (`←`); the sleeve draws an emerald span bracket under all newly added plates (§8.6).
  * **Removal State (`−`):** Borderless `PlateChangeStrip` Remove strip with individual circular plate chips and outward directional arrow (`→`); no per-plate red capsules, and readout styling is shared with additions per §8.6.
* **Active Equipment Profile:** Target stacks and deltas are solved from the active equipment profile (bar weight, ticked Commercial gym sizes with unlimited pairs, or Home rack pair limits). When the requested weight cannot be loaded exactly, show the nearest achievable stack and the quiet caption `Loading {achieved} kg instead of {requested} kg (nearest available)` beneath the sleeve.
* **Visual Specification:** All coordinate scaling, hardware dimensions, 2-tier plate sizing, shading, identity fill colors, hue-matched strokes, typography, and delta state styling are governed strictly by **§8 (Barbell & weight-plate rendering spec)**.

### 5.5. Pre-Work Set Breather & Exercise Transition Rest Card
* **Visual Styling:** Match Screen 3's calm neutral family—drop the yellow/amber theme. Card uses `Card Background` (`#FFFFFF` Light / `#171D24` Dark), `1px` `Border / Separator` (`#DDE3E8` / `#26303B`), and `12px` radius. Suppress the T-minus 30s alert and omit rest snacks, `+30s`, and missed-rep banners.
* **Top Row:** Borderless neutral context pill flush-left in a left-aligned flex row with no right-hand audio/mute toggle (audio preferences live solely in Settings, §6). Use `Breather • Next: {liftName}` for the intra-lift pre-work breather and `Rest • Next: {nextLiftName}` for the exercise-to-exercise transition rest card.
* **Countdown & Progress:** Zero-padded `MM:SS` display timer in `display-timer` (`44px` bold, `tabular-nums`) using `Primary Ink` (`#12161A` / `#F8FAFC`), with a quiet linear shrinking progress bar beneath the clock matching Screen 3 (`8px` track height, `4px` radius, `Border / Separator` track, `Primary Accent` fill). The intra-lift breather counts down 60 seconds (e.g., `01:00` → `00:59`); the exercise transition rest card uses the app's normal work-set rest duration (`03:00`).
* **Copy & Target Context:** Intra-lift breather: present-tense instruction *"Load up now, then catch your breath."* followed by a quiet target line `Work set 1 • {reps} reps × {workingWeight} kg` (e.g., `Work set 1 • 5 reps × 70 kg`). Exercise transition rest: *"Switch stations or reset the bar, then take a breather."* followed by the upcoming first set: `Warm-up 1 • {reps} reps × {weightKg} kg` when the next set is a warm-up, or `Work set 1 • {reps} reps × {weightKg} kg` when Lift N+1 generated 0 warm-up sets. Omit the internal `Delta preview` label and `Next change:` prefix.
* **Live Barbell Delta:** Embed the shared §8 barbell sleeve SVG solved against the active bar weight and plate inventory: for the intra-lift breather, the transition from the final warm-up stack to `Work set 1`'s stack; for the exercise transition rest, Lift N's last completed plate stack to Lift N+1's first set using the normal delta preview so no-change, removal, and empty-bar targets stay accurate. Include slide-in animation (`320ms`, `cubic-bezier(0.16, 1, 0.3, 1)`, honoring reduced motion), prominent vector arrow (`←` or `→`), true Unicode minus (`−`), emerald new-plate span bracket, and the borderless `PlateChangeStrip` rows (Remove strip above Add strip on swaps, `Clear bar` + Add for 4+ plate strip-downs, or quiet `No plate change`). When the target is the empty bar and `clearBar` applies, render a bare empty sleeve with only the quiet `Clear bar` strip and no arrow or span bracket. Do not render a helper line beneath the strips on the breather, transition rest, or Screen 2—the strips already show every plate individually; see §8.6. Keep compact vertical spacing so the card and pinned footer fit comfortably at `390×844`, with scroll fallback on shorter viewports or enlarged fonts.
* **Primary CTA (Pinned Bottom Footer):** Place the action outside the timer card in the standard pinned bottom footer (matching Screen 2's footer geometry), styled as the primary emerald forward-action button (`#10B981`, `52px` height, `8px` radius, `body-lg` semibold, sentence case): `Loaded — start Work set 1` for the intra-lift breather, or `Ready — start {nextLiftName}` for the exercise transition rest card. Do not render an in-card secondary `Skip to set` button. Leave Screen 3's `+30s` and `Skip rest` controls unchanged on RestTimerScreen.
* **Timer Completion & Handoff:** At `00:00` (or CTA), transition silently to Screen 2 (no audio or haptics). Leaving the intra-lift breather commits the tracked bar stack to `Work set 1`'s target plates, so `Work set 1` opens as a settled unchanged loaded bar matching later work sets (no directional arrow, slide-in replay, plate-change strips, or helper line). Leaving the exercise transition rest card does **not** pre-commit Lift N+1's target plates: Lift N's completed stack stays tracked so Lift N+1's first active set shows the same transition diff, and completing that first set commits its actual warm-up/work plates. When a lift has 0 warm-up sets, skip the intra-lift breather and keep `Work set 1` an empty unchanged bar (`0 → 0`) with no subline. The exercise transition rest card always appears after Station Shift regardless of the Pre-work Set Breather preference.

### 5.6. Active set view & neutral rep grid
* **Top Status Pill:** Borderless passive pill with no lift-name prefix (the exercise heading directly below carries the lift name), `9999px` radius, `body-sm` (`12px` medium), `tabular-nums`, compact `3px 10px` padding, no border: `Warm-up • Set {ordinal} of {N}` in neutral passive colors (`#F1F5F9` / `#475569` Light; `#1E2630` / `#CBD5E1` Dark) for warm-ups, or `Work set • Set {ordinal} of {N}` in borderless soft mint (`#ECFDF5` / `#047857` Light; `#0D2820` / `#34D399` Dark) for work sets. Warm-up counters are per lift: Lift 2 and Lift 3 reset to `Set 1 of N` for their own generated ramps and use the same warm-up card treatment as Lift 1. The top context row holds only the borderless status pill flush-left—no inline audio/mute toggle (audio preferences live solely in Settings, §6).
* **Work-Set Heading Row (`Squat` + `Adjust`):** On active **work-set** cards only, place the quiet borderless ghost button flush right on the same row as the bold `h2` exercise heading: small pencil icon (`react-native-svg`) + `Adjust` (`13px` medium, `Secondary Ink` `#56606B` Light / `#94A3B8` Dark, no fill, no border, no emerald tint, `>= 44px` tap target, `accessibilityRole="button"`, `accessibilityLabel="Adjust working weight"`). Tapping opens the single-lift `WeightAdjustSheet` (§5.18). Never render it on warm-up cards (including Lift 2/Lift 3), breathers, transition rest, rest timer, or station shift, and never reintroduce a `Keep the ... on the bar` helper line.
* **Focal Number:** `display-1` (`5 reps × 70 kg`). Do not echo `Target: {reps} clean reps` beneath it—the rep count is already in the hero metric. On warm-up sets show the quiet `Smooth, controlled reps` cue (`13px`, `Secondary Ink` `#56606B` / `#94A3B8`); on work sets omit the redundant rep-target line and preserve only genuinely informative cues (progression notes, missed-rep instructions, or rest guidance) if present.
* **Delta Readout:** Render the borderless `PlateChangeStrip` (`Each side` label plus Remove/Add strips, `Clear bar` + optional Add strip for 4+ plate strip-downs, or a quiet `No plate change` line) directly below the barbell sleeve; see §8.6. When `clearBar` is true and the target is the empty bar, render the bare empty sleeve with only the quiet `Clear bar` strip and no loading arrow or emerald span bracket. End the card after the strip (or after the single `No plate change` line) with no `Keep the ... kg on the bar` or `Slide off ...` helper line in any state; SurfaceCard padding stays balanced top/side/bottom.
* **Stable Action Footer:** Keep the action stack in a fixed footer outside the scrollable set content so it never moves between sets or exercises. One deliberate tap must always advance the set; the button must not require a second tap.
* **Warm-Up Sets (2-Action Stack):** Show only the primary CTA and quiet exit link—do **not** render `Hit fewer than 5 reps` or any missed-rep banner:
  * **Primary CTA:** Full-width `#10B981` emerald button (`52px` height, `8px` radius, `body-lg` semibold, sentence case): `Done`.
  * **Exit Link:** Centered borderless text link (`Secondary Ink`: `#56606B` / `#94A3B8`, `body-md`, no card, fill, or border), spaced `16px–20px` below the primary CTA with a `44px–48px` minimum tap target: `Bank today & head home`.
  * **Optional Empty-Bar Primer Cue (First Warm-Up Set of Every Qualifying Lift):** Quiet inline muted note directly above the first warm-up set card on Lift 1, Lift 2, or Lift 3 with calm spacing: `Optional: 5–10 reps with the empty bar ({fmtKg(barWeightKg)} kg).` Use `body-sm` (`12px`) in `Secondary Ink` (`#56606B` Light / `#94A3B8` Dark), sentence case. Show only when that lift generates at least 1 warm-up set, its first warm-up is at least `10 kg` above the configured bar, and the lift is not Deadlift (check id/slug or case-insensitive name). Strictly non-interactive and uncounted: no checkbox or completion state, hidden on 0 warm-up sets and on later warm-up sets, and never logged as a set or counted in work-set totals (warm-up reps still count in Screen 5's warm-up-inclusive volume).
  * **0–4 Warm-Up Sets Per Lift:** Render only the generated sets in order with accurate per-lift count/indexing (`Warm-up • Set {ordinal} of {N}` resets for each lift). On 0 warm-up sets for a lift, hide the warm-up block/cue/primer and proceed straight to `Work set 1` with no empty state or blank card. Every warm-up set on every lift shows the neutral pill and quiet `Smooth, controlled reps` cue instead of an echoed rep target, keeps the same warm-up card as Lift 1, and omits work-set-only controls such as `Adjust`; never assume Set 1 is the empty bar. Leave Screen 5 layout untouched: show `Volume today · incl. warm-ups` inline when 1+ warm-up sets contributed (logged with reps), omit the suffix otherwise, and sum actual logged warm-ups + work sets; work-set counts and top-lift metrics exclude warm-ups from all lifts.
* **Work Sets (3-Tier Action Hierarchy):** Separate intent visually so the bottom stack never reads as three competing slabs:
  * **Tier 1 (Primary):** Full-width `#10B981` emerald button (`52px–56px` height, `8px` radius, `body-lg` semibold, sentence case): `Done — 5 reps`.
  * **Tier 2 (Quiet Secondary):** Full-width outline button (`48px` height, `8px` radius, `Card Background` `#FFFFFF` / `#171D24`, `1px` `Border / Separator` `#DDE3E8` / `#26303B`, `Secondary Ink` `#56606B` / `#94A3B8` text—not bold `Primary Ink`, `body-md`, sentence case): `Hit fewer than 5 reps`. When tapped, reveals a neutral 4-button row: `[ 1 ] [ 2 ] [ 3 ] [ 4 ]` without failure labels.
  * **Tier 3 (Exit Link):** Centered borderless text link (`Secondary Ink`, `body-md`, no card or border), spaced `16px–20px` below Tier 2 with a `44px–48px` minimum tap target: `Bank today & head home`.
* **Incoming-Set Visual Hygiene:** Never render a missed-rep or stall banner on Screen 2; each incoming set starts visually clean. (Transient missed-rep feedback belongs on Screen 3 in §5.7; end-of-session messaging replaces the rotating quote in Screen 5's affirmation banner in §5.9.)

### 5.7. Rest Timer, Rest Snacks & The Single-Cue Alert
* **Top Row:** Borderless neutral status pill flush-left in a left-aligned flex row, with no inline audio/mute toggle (audio preferences live solely in Settings, §6).
* **Timer Display:** Oversized `display-timer` numbers (`02:14`) with a quiet circular or linear shrinking progress bar.
* **Rest Snack:** Centered, 1-line card using `body-sm`: `💡 Mobility snack: 3 deep bodyweight hip hinges`.
* **The Single-Cue Alert (at T-minus 30s):**
  * Full-width alert banner expanding with subtle emerald/amber accent.
  * Headline: `Time to step up`.
  * Body: `Get positioned and lift whenever you're ready — don't wait on the timer.`
  * Subtext: `Put down phone, set grip, find footing, and lift when braced.`
* **The Silent State (at 0:00):**
  * Completely silent and still. No buzzers or flashing overlays. The screen transitions quietly to the Active Set layout.
* **Rest Controls (`+30s` and `Skip rest`):**
  * **Layout:** Compact single horizontal row positioned directly beneath the countdown timer (`12px` gap) with equal-width or balanced spacing (`+30s` on the left, `Skip rest` on the right). Do not render a `−30s` button.
  * **Visual Treatment:** Low-profile secondary controls using `Card Background` (`#FFFFFF` / `#171D24`), `1px` `Border / Separator` (`#DDE3E8` / `#26303B`), `Secondary Ink` (`#56606B` / `#94A3B8`) text, `8px` corner radius, and `48px` minimum touch height. Never style either button in bold emerald (`#10B981`), so they neither compete with the countdown nor nudge users to rush recovery.
  * **Typography & Casing:** Sentence case (`+30s`, `Skip rest`) using `body-md` with `font-variant-numeric: tabular-nums` on `+30s`.
  * **Disabled State (at ceiling):** When `+30s` reaches the soft ceiling (defined in `tiny_lifts_app_plan.md`), mute the label and border to `Muted Text / Hint` (`#7E8B98` / `#64748B`) with reduced opacity—no warning colors, lock icons, or helper banners.
* **Delta Preview & Rounding Note:** The next-set delta preview is solved against the active bar weight and plate inventory. When the upcoming target needs rounding, show the quiet `caption` note `Loading {achieved} kg instead of {requested} kg (nearest available)` beneath the instruction (same copy as Screen 2's sleeve note).
* **Missed-Rep Feedback Notice (Transient):**
  * **Visibility:** Render only during rest following a missed *work* set when another work set remains. Never show after warm-up sets, and clear immediately when leaving rest.
  * **Visual Treatment:** Keep visually calm and subordinate to the countdown timer—use `Card Background` (`#FFFFFF` / `#171D24`) with a `1px` `Border / Separator` (`#DDE3E8` / `#26303B`) outline (`8px–12px` radius, `12px` padding). Avoid bright emerald borders or loud warning fills.
  * **Typography & Copy:** Sentence case. Primary line in `body-md` (`Primary Ink`): `Gravity won that rep — set logged. Rest up for the next one.` Supporting line in `body-sm` (`Secondary Ink`, `tabular-nums`): `{logged} of 5 reps logged. Same weight next time.`

### 5.8. Station shift & environmental selector
* **Visual hierarchy:** Reserve high-visibility emerald (`#10B981`) strictly for the primary bottom CTA and the Option A selected environment control. Keep top context pills, the transition plan banner, and all numbered step badges visually neutral so the screen reads as one calm sequence rather than mixed warnings and completions.
* **Header & context pill:** Sentence case (`Station shift • Squat → Overhead press`). Style the pill as a borderless passive pill (`#F1F5F9` / `#475569` Light; `#1E2630` / `#CBD5E1` Dark)—no stroke and never emerald. The top row holds only this pill flush-left—no inline audio/mute toggle.
* **Environment toggle:** Segmented control under a quiet `Environment` caption (`48px` minimum touch height, `8px` radius, `8px` gap): `[ Same rack ]` | `[ Separate station ]`.
  * **Selected (Option A, §5.15):** `selectionFill` fill (`#ECFDF5` / `#0D2820`), `1px` `selectionBorder` (`#10B981`), bold `selectionInk` text (`#047857` / `#34D399`). **No checkmark.**
  * **Unselected:** `Card Background`, `1px` `Border / Separator`, `Secondary Ink` text.
* **Transition plan banner:** Quiet card surface with `1px` neutral border (`#DDE3E8` / `#26303B`)—no emerald fill or green outline—displaying the single headline directive (`body-lg` semibold).
* **Step-by-step cards:**
  * **No rack-hardware steps:** Station shift plans never include rack-pin adjustment steps, pin-position numbers, or rack-hardware setup copy. Steps are limited to plate unload/load actions, neutral station/bench/platform setup, and a target check. Do not add rack-pin or hardware-position notes anywhere in the app.
  * **Step number badges:** Uniform neutral circles (`28px–32px`) using Canvas Background (`#EEF1F3` / `#0D1115`) with a `1px` `Border / Separator` outline (`#DDE3E8` / `#26303B`) and `Primary Ink` (`#12161A` / `#F8FAFC`) tabular numerals (`tabular-nums`). Never split step numbers across amber and emerald, and avoid white text on `#F59E0B`.
  * **Step type micro-label:** Quiet `body-sm` label with optional monochrome directional symbol so meaning never relies on color alone (e.g., `− Unload`, `↕ Adjust`, `Setup`).
* **Next-lift summary card:** Quiet neutral card displaying the next target solved from the active bar weight and inventory (e.g., `Next: Overhead press — Empty bar (5 reps × 20 kg)` with the default bar; `{fmtKg(barWeightKg)} kg` follows Settings) with plain gym-floor subtext only when helpful (no internal state jargon). For an empty-bar next target, the subtext reads `Bar is empty ({fmtKg(barWeightKg)} kg) and ready.`
* **Primary CTA:** Full-width emerald button (`#10B981`, `52px` height), sentence case (e.g., `Continue to Overhead press`).
* **Continue → Transition Rest:** The CTA clears the pending station shift and opens the normal-duration Exercise Transition Rest Card (§5.5) before Lift N+1's first active set; it does not pre-commit the next target plate stack, so the rest card and Lift N+1's first active card show the same clearBar-aware diff from Lift N's last completed plates.

### 5.9. Screen 5: Session complete & "Banked" payoff
* **Layout & Scroll Fallback:** Design so the header, affirmation banner, Today's workout card, Lifetime vault card, Forward Momentum Bridge, feedback chips, and primary CTA sit comfortably inside a standard `390×844px` viewport without crowding. Keep vertical scrolling enabled for smaller viewports or enlarged system fonts, and pin the primary CTA inside a safe-area bottom footer (`Canvas Background` surface with subtle top `Border / Separator`) so closing is always reachable. Opening Screen 5 commits and persists the finished session immediately (ledger, session history, rotation, and progression), so force-closing the app never loses a completed workout. Opening is idempotent: re-mounting re-persists without double-counting volume or sessions, or advancing the rotation twice.
* **Visual Hierarchy:** Keep outer card borders neutral (`Border / Separator`: `#DDE3E8` / `#26303B`) to avoid competing green outlines. Reserve `#10B981` fill strictly for the pinned bottom CTA (pressed `#059669` light / `#047857` dark), and limit soft green treatments to the affirmation banner (`selectedTint` fill `#ECFDF5` / `#064E3B`, `#A7F3D0` light / `selectedBorder` dark border), the Option A selected effort chip (`selectionFill` `#ECFDF5` / `#0D2820`, `1px` `selectionBorder` `#10B981`, bold `selectionInk` `#047857` / `#34D399`), and the emerald accents inside the commemorative medallion and `NEW PR` pill.
* **Header & Affirmation (Compact):**
  * Quiet borderless neutral status pill (`#F1F5F9` / `#475569` Light; `#1E2630` / `#CBD5E1` Dark, no stroke): e.g., `Low Battery session • Workout A`
  * No audio/mute toggle in the Screen 5 header (inline audio/mute toggles are removed app-wide and audio preferences live solely in Settings); keep the top row to the status pill alone so header controls never overlap. There is currently no settings gear or other header control on this screen.
  * Title (`h1`, `28px` Figtree ExtraBold, sentence case, single line, `Primary Ink` `#12161A` / `#F8FAFC`): `Workout banked.` **No subtitle.**
  * Directly below the title: soft green affirmation banner (`Selected Tint` fill `#ECFDF5` light / dark theme variant, `1px` `#A7F3D0` light border, `8px` radius, `10px 14px` padding), dark emerald `#065F46` text (`~13px`) with a checkmark prefix (celebratory, not a selection indicator), showing one rotating anti-shame affirmation. Never stack a separate missed-rep banner.
    * **Default (all work sets hit 5, or warm-up-only session):** Single rotating affirmation quote.
    * **Missed *work* set in session:** Replace the rotating quote inside this banner with calm end-of-session copy omitting `"Rest up"` (e.g., `Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover.`).
* **Card 1 — "Today's workout" (Current Session Only):** Separate `Card Background` card (`#FFFFFF` / `#171D24`, `12px` radius, `1px` neutral border, `14px` padding, compact `8px` vertical gap). Header `Today's workout` (`14px` semibold, sentence case, `Primary Ink`).
  * **Upper two-column section (14–16px gap from token stack; `12px` at `≤360px`):**
    * **Left — top-lift medallion stack:** Combine the medallion and its pill into one vertically centered stack: a `76×76` circular commemorative weight-plate medallion (`72×72` at viewports `≤360px`) rebuilt on an `80×80` viewBox (bronze/ochre milled rim `#B58D3D` light / `#C9A24E` dark, subtle emerald notched rim ring, no inner green ring, filled symmetric laurel wreaths with six paired leaf clusters per branch pushed out near the rim meeting at a small bottom-center anchor dot, larger inner collar, auto-sized weight numeral horizontally centered and raised slightly above vertical center: `18px`/`y=44` for 1–2 digits, `15px`/`y=43` for 3 digits, `13px`/`y=42.5` for decimals or longer values, plus `7.5px` `KG` tucked 10.5 units beneath each numeral baseline at `y=54.5`/`53.5`/`53` respectively). **No lift name or short lift label inside the medallion.** Dark-theme token surfaces use `#0D2820` background, `#171D24` collar, `#34D399` ink, `#10B981` accent, and `#C9A24E` rim. Keep a `6px` gap before the pill. Pill text: `NEW PR` (`#059669` light / `#047857` dark fill, white `10px` bold tracked text, `18px` height, `0 8px` padding, `9999` radius) when 1+ completed work-set lifts are a PR; `TOP LIFT` when work sets exist but no PR; quiet `WARM-UP` for a warm-up-only exit. **Token weight priority:** if any PR lifts exist, the coin shows the highest working weight among today's PR lifts (even if a non-PR lift is heavier; e.g. a `50 kg` Bench PR beats a `70 kg` non-PR Squat); otherwise the highest working weight among today's work sets; warm-up-only falls back to the highest logged warm-up load. A lift's first logged work set counts as a PR; compare each lift's top work weight against its previous saved best (warm-ups never count).
    * **Right — lift summary rows with identification (work sets only unless warm-up-only):** One row per lift in first-logged order. Lift name is left-aligned sentence case (`body-md` semibold, `Primary Ink`) inside a `flex items-center` identity group; the compact summary is right-aligned (`body-md` semibold, `Primary Ink`, `tabular-nums`, single line via `numberOfLines={1}`, no wrap) with a comfortable gap. Use only `×`, `@`, `·`, and `,` within a row summary—no `•` bullets or mixed `·`/`•` separators. Warm-up sets from every lift (Lift 1, Lift 2, Lift 3) never contribute to work-set counts, reps, PRs, top-lift metrics, or displayed working weights; use each work set's actual logged weight:
      * **PR state (1+ PR lifts):** Render a compact flat inline `PR` pill directly after the lift name on EVERY row whose lift hit a PR (supports multiple PRs): `height 15px`, `padding 0 4.5px`, `9999` radius, `9px` bold uppercase, letter-spacing `0.4px`, line-height `1`, `5px` left margin, vertically centered. Light: `#ECFDF5` fill, `1px #A7F3D0` border, `#047857` text. Dark: `#0D2820` fill, `1px #065F46` border, `#34D399` text. Keep set/weight strings in normal ink on PR rows (no weight tint).
      * **TOP LIFT state (work sets, no PRs):** Render no inline pills; instead tint ONLY the weight portion (e.g. `70 kg` inside `1 × 5 @ 70 kg`) in emerald ink—`#047857` light / `#34D399` dark, font-weight `600`—on rows whose working weight matches the coin weight (tied matching rows all tint). Leave non-matching rows and the set/rep prefix in neutral ink.
      * **Warm-up-only state:** No inline PR pills or weight tinting; show the work-free warm-up summary and the `WARM-UP` pill.
      * **Narrow viewport (`≤360px`) guard:** Use the `72px` coin, a `12px` horizontal gap before the lift list, and `13px` row text; keep `flex items-center` on the lift-name + `PR` pill group and `whitespace-nowrap` on the summary so lines like `Overhead press [PR]   5, 5, 4 @ 70 kg` stay on one clean line without overlap or awkward wraps.
      * **Uniform work reps & weight (1+ work sets):** `{sets} × {reps} @ {weight} kg` (e.g., `3 × 5 @ 70 kg`, `1 × 5 @ 70 kg`).
      * **Uneven work reps at one weight:** `{reps joined with ", "} @ {weight} kg` (e.g., `5, 5, 4 @ 70 kg`). Never join per-set rep counts with `/` after `×`.
      * **Work sets at differing weights (fallback):** `{sets} sets · {total_reps} reps @ top {max_weight} kg`.
      * **0 logged work sets (warm-up-only early exit):** `{n} warm-up set · {total_reps} reps` (singular) or `{n} warm-up sets · {total_reps} reps` (plural) (e.g., `2 warm-up sets · 10 reps`).
  * **Divider:** `1px` horizontal divider (`#E2E8F0` / `#26303B`).
  * **Centered session volume (below divider, trimmed vertical padding):** `formatVolumeDeltaKg(volumeToday)` renders `+{formatted} kg` (`h1`, `28px` ExtraBold, `Primary Ink`, `tabular-nums`, no space after `+`) above one centered `13px` regular label (`Secondary Ink` `#56606B` / `#94A3B8`): `Volume today · incl. warm-ups` when 1+ warm-up sets contributed, or `Volume today` when 0 warm-up sets were logged. The shared `src/copy/format.ts` formatter uses `en-US` thousands separators, `minimumFractionDigits: 0`, `maximumFractionDigits: 2` (trailing zeros stripped), and drift-safe 2-decimal rounding (`roundVolumeKg`), e.g. `+1,920 kg`, `+72.5 kg`, `+1,000.25 kg`, `+0 kg`. Keep the warm-up suffix inline on that single line—never a second stacked caption.
  * **Warm-Up-Inclusive Volume:** `Volume today` and `Lifetime` sum `repsLogged × (achievedWeightKg ?? targetWeightKg)` across all logged sets (warm-ups + work sets from every lift) using each set's actual logged weight, so every rep moved counts per set (including uneven work reps) and warm-up-only early exits—while the optional empty-bar primer cue is never logged and adds `0 kg`.
* **Card 2 — "Lifetime vault" (Additive Cumulative Ledger):** Separate `Card Background` card with breathing room below Today's workout (`#FFFFFF` / `#171D24`, `12px` radius, `1px` neutral border, `14px` padding). Header: small hollow outline padlock icon (`#56606B`) + `Lifetime vault` (`13px` semibold, sentence case, `Primary Ink`).
  * **Two-column split:** Two equal-width `50/50` columns separated by a subtle `1px` vertical divider (`#E2E8F0` / `#26303B`), each centering its value and label within the column, no prose sentences, and no concatenated `Lifetime · N sessions` label:
    * **Left column:** `formatWeightKgLabel(lifetimeVolume)` → `{formatted} kg` (`24px` Bold, `Primary Ink`, `tabular-nums`) using the same thousands-separated, up-to-2-decimal, trailing-zero-stripped formatter as `Volume today` (e.g. `1,920 kg`, `72.5 kg`, `1,000.25 kg`, `0 kg`) above `Total volume` (`13px`, `Secondary Ink`).
    * **Right column:** localized integer `formatLocalizedNumber(totalSessions)` (`24px` Bold, `Primary Ink`, `tabular-nums`; session count formatting unchanged) above `Session` / `Sessions` (`13px`, `Secondary Ink`, singular/pluralized).
  * **Strict Additive Rule:** Never render streaks, overdue days, missed workouts, or calendar grids.
* **Subtle Payoff Motion:** Gentle card settle/slide-in (`~320ms`, `easeOutExpo`) echoing a deposit slotting into place; no confetti or particle bursts.
* **Forward Momentum Bridge (Compact Single-Line):** Separate compact quiet neutral card (`#F8FAFC` light / `#1B232C` dark fill, `1px` `#DDE3E8` / `#26303B` border, `8px` radius, `10px 12px` padding) with a small muted bookmark icon on the left, vertically centered to Line 1—no nested sub-cards or carried-forward effort boxes:
  * Line 1 (`13px` semibold, `Primary Ink`, single line, no wrap or orphaned weight at `360px`; shrink-to-fit allowed): `Next up: Workout B • Squat — Empty bar (5 × 20 kg)` for the default bar-relative 20 kg bar setup (`Next up: Workout B • Squat — First warm-up (5 × 30 kg)` when a 70 kg Squat working weight is set). Build it with `getFirstSetPreview()` for the next scheduled workout's opening lift: `Next up: {nextWorkout} • {nextLift} — {bookmarkLabel} ({reps} × {fmtKg(weightKg)} kg)`, where `bookmarkLabel` is `Empty bar`, `First warm-up`, or `First work set` (a narrow-screen fallback may shorten `First warm-up` to `Warm-up`). Wrap the `({reps} × {fmtKg(weightKg)} kg)` segment in a non-wrapping nested text segment so `27 kg)` never splits or orphans at `360px`, and keep the card compact for long lift names such as `Overhead press` on `Workout B` at `360px` and `390px`.
  * Line 2 (`11px`, `#56606B` / `Secondary Ink`): `Your spot is saved.`
* **Reflection Section (Optional 2-Tap Logging):**
  * Label (`body-md` semibold, `Primary Ink`, sentence case): `How did it feel today?` *(no "Last time" or prior-session effort reference on this screen)*.
  * Three equal-width chips (`48px` minimum height, `8px` radius, `14px` regular): `[ Easy ]` | `[ Solid ]` | `[ Grind ]`. **None pre-selected by default.**
    * **Unselected:** `Card Background` (`#FFFFFF` / `#171D24`), `1px` `Border / Separator` (`#DDE3E8` / `#26303B`), `Secondary Ink`.
    * **Selected (Option A, §5.15):** `selectionFill` fill (`#ECFDF5` / `#0D2820`), `1px` `selectionBorder` (`#10B981`), bold `selectionInk` text (`#047857` / `#34D399`), `14px` label; **no checkmark**—selection is conveyed by fill, border, weight, and accessibility state.
  * Quick note input (`44px` height, `8px` radius, `1px` `Border / Separator`, `12px` padding): `Quick note (optional)...`
  * **Auto-Save:** Effort and note selections persist automatically on change and again before closing; closing never duplicates the session.
* **Primary CTA (Pinned Bottom):** Full-width solid emerald `#10B981` button (pressed `#059669` light / `#047857` dark, `52px` height, `8px` radius, white ExtraBold `16px` label, sentence case): `Done` (the session is already committed and persisted when Screen 5 opens; tapping saves any effort/note and closes cleanly). Keep the scroll fallback for short viewports or enlarged fonts.
* **Retained Side Cards:** Deload notices (only when a lift logged `outcome === 'deload_triggered'`; plain copy from `DELOAD_NOTICE_COPY` / `formatDeloadNotice` with "rounded down to the nearest loadable weight" and the new target load) and the Full Battery-only "Governor" Safe Bonus card (§5.10) remain separate cards.
  * **Deload Notice Card Spec:** Render one neutral `SurfaceCard` per pending deload (`testID="deload-message-{liftId}"`) styled with the standard `Card Background` / `1px Border / Separator` / `12px` radius tokens—no emerald border, warning tint, icon, checkmark, or celebratory/scolding language. Stack three quiet lines: a `caption` `Secondary Ink` context label (`DELOAD_NOTICE_COPY.caption`, `testID="deload-caption-{liftId}"`), a `body-md` `Primary Ink` explanation + new load from `formatDeloadNotice(deload.newWeightKg)` (`testID="deload-notice-{liftId}"`, e.g. "After 3 consecutive full shortfalls, the next target drops 10% — rounded down to the nearest loadable weight. New target: 62.5 kg."), and a `body-sm` `Secondary Ink` `tabular-nums` weight-change line from `formatDeloadWeightChange(liftName, previousWeightKg, newWeightKg)` (`testID="deload-weight-change-{liftId}"`, e.g. `Squat: 70 kg → 62.5 kg`). A floor deload (`20 kg → 20 kg` on a 20 kg bar) still renders the same plain card. Never render a deload card when no `deload_triggered`/pending deload exists, and never use the retired fixed `nearest 2.5 kg` wording.
  * **Hidden Stall Counter:** Screen 5 (and every other surface) never displays a running stall count (`1/3`, `2/3`, "Try 2 of 3") or shortfall/weight-bump nudges. Only the plain deload notice above appears after the third consecutive full shortfall.

### 5.10. "The Governor" Safe Bonus Card
* **Visual Styling:** Soft boundary container with delicate padlock/shield icon.
* **Elements:** `1 safe bonus exercise (3 min max)`, toggle button `[ Add 1 set of curls / hang ]`.
* **Toggle State (Option A, §5.15):** Unselected uses `Card Background`, `1px` `Border / Separator`, `Secondary Ink`. Enabled uses `selectionFill`, `1px` `selectionBorder`, and bold `selectionInk` label, with **no checkbox or checkmark**; `accessibilityRole="switch"` exposes the checked state. When enabled, the quiet active note `1 bonus active • 3 min cap` appears below.
* **Messaging:** *"You killed it today. Saving that extra 10% of energy is how you protect next session."*

### 5.11. Shame-Free Re-entry Card (14+ Days)
* **Automatic & Shame-Free:** Shown automatically on Screen 1 when `getReentryTier` returns a tier (last banked session `>= 14` days old, 0 banked sessions excluded, future/invalid timestamps excluded, a dismissal matching `getReentrySessionKey(lastSession)` excluded) and at least one lift in the active program's actual Workout A/B lift list resolves to a lower suggested weight. No toggle, no settings control, no streak or absence counts, and **never render an exact day count or `gapDays`**. The optional `Gentle check-in` notification under gentle reminders in Root Settings is separate.
* **Fixed Tier Ladder & Copy:** `14–27` days → headline `Been a couple of weeks`, pill `−10%`, CTA `Ease back in (−10%)`; `28–59` days → `Been a little while`, `−20%`, `Ease back in (−20%)`; `60+` days → `Welcome back — fresh start`, `−30%`, `Ease back in (−30%)`. Use the true Unicode minus (`−`), never an ASCII hyphen. Body copy (`13px`, `#56606B` Light / `#94A3B8` Dark): `"Easing down slightly helps your first session back feel smooth. Adjust all lifts, keep going as-is, or pick your own weights."` All tier/card/action strings, preview formatter, and policy constants live in `src/copy/reentryCopy.ts`.
* **Conditional Slot & Visibility:** Directly below the greeting `"Welcome back. Zero pressure today."` and directly above `Quick prep (optional) · 0/4`; when hidden render **nothing** (no wrapper or gap). Show only when a tier exists AND at least one unique lift across the active program's actual Workout A then B list has `suggestedWeightKg < currentWeightKg`, where `current = max(getWorkingWeightKg(liftId, liftWeights), barWeightKg)` and `suggested = getReentryWeightKg(current, barWeightKg, tier.dropPct, equipmentConfig)`. Hidden for 0 sessions, `< 14` days, matching dismissal, future timestamp, or all lifts at bar. Recompute live when bar weight, Plate Profile, or `liftWeights` change. Never hardcode mockup sample lift names.
* **Card Surface:** `Card Background` (`#FFFFFF` Light / `#171D24` Dark), `1px` `Border / Separator` (`#DDE3E8` Light / `#26303B` Dark), `16px` radius, balanced `16px` padding; never emerald-bordered. Do not reintroduce stale mockup artifacts (no bordered `Low Battery` helper box, no `Last session banked` card, no `Keep the ... on the bar` line, no homepage sleeve `←` loading arrow).
* **Header Row & Pill:** Bold headline left (`16px` bold `Primary Ink`, e.g. `Been a couple of weeks`) + borderless neutral pill right (`−10%` / `−20%` / `−30%`, `body-sm` medium `tabular-nums`, `9999px` radius, `padding: 4px 10px`, `border: none`; Light `#F1F5F9` fill / `#475569` text; Dark `#1E2630` fill / `#CBD5E1` text). Passive readout pill—never emerald.
* **Inline Preview Line:** `13px` medium `Primary Ink`, `tabular-nums`, for today's opening lift only using `fmtKg`: e.g. `Squat: 70 kg → 62.5 kg` (with `1.25 kg` plates stocked; `Squat: 70 kg → 60 kg` without); omit the line entirely when the opening lift is unchanged.
* **Actions (Stacked Full-Width, `8px` gap):**
  * **Primary (emerald):** Dynamic tier label `Ease back in (−10%)` / `Ease back in (−20%)` / `Ease back in (−30%)`, full-width `#10B981`, `52px` height, `8px` radius. Updates all unique lifts in the active program's actual Workout A and B lists to their suggestions, **sets** `dismissedReentryForSessionId = getReentrySessionKey(lastSession)` (never clears it; overwrites any stale key), persists progression/dismissal, refreshes the homepage first-set preview/sleeve live, and swaps to the eased confirmation below.
  * **Secondary (neutral outline, NOT emerald):** `Keep current weights`, full-width `52px` height, `8px` radius, `1px` border: Light `#FFFFFF` fill / `#CBD5E1` border; Dark `#171D24` fill / `#26303B` border; `Primary Ink` label. **Sets** `dismissedReentryForSessionId = getReentrySessionKey(lastSession)` (persisted under `tiny-lifts/reentry-dismissal/v1`) without changing weights and swaps to the keep confirmation with Undo; survives reload for the same session key.
  * **Quiet Text Link:** Centered `13px` medium `Secondary Ink` `Pick my own weight…`, `>= 44px` tap height, no underline, no fill/border/box; opens `WeightAdjustSheet` in multi-lift mode (§5.18). Cancel/backdrop/×/Escape leaves the card visible and weights unchanged.
* **In-Place Confirmation & Collapse:** All three actions (Ease back in, Keep current weights, multi-lift Save weights) hide the full action buttons immediately and render a compact single-row neutral confirmation card in the same slot: card surface `Card Background` (`#FFFFFF` Light / `#171D24` Dark), `1px` `Border / Separator`, `16px` radius, compact horizontal/vertical padding, `13px` medium text, **no checkmarks, no emerald border, no toast overlay**. Copy lives in `REENTRY_ACK_COPY` / `REENTRY_CARD_COPY` (`reentryCopy.ts`): Keep → `"Got it — keeping your current weights."` plus an inline borderless muted-emerald `Undo` link (`#059669` Light / `#34D399` Dark, compact row with an invisible `>= 44px` hit area that does not expand row height; Undo clears timers/animations, clears persisted dismissal, and restores the full card); Ease → `"All lifts eased back — ready when you are."`; Save → `"Weights saved — ready when you are."` (no Undo on Ease/Save). Dismissal/weight writes persist immediately on tap. After `~2500ms`, animate the confirmation height and opacity to `0` over `240ms` (skip animation when reduce motion is enabled), then unmount it so `Quick prep` sits beneath the greeting with no leftover gap; clean up timers on unmount. A new banked session produces a new session key so a previously dismissed tier can appear again automatically after 14+ days.

### 5.12. Android Home Screen Widget (Object Permanence)
* **Visual Styling:** Compact 2x2 or 4x1 card matching system design.
* **Content:** App brand `TINY LIFTS`, immediate next physical action, plus a single large action button: `Start`. On Launch/banked the action comes from the shared first-set preview for the next scheduled workout: `Next: Squat — Empty Bar (5 reps × {fmtKg(barWeightKg)} kg)` for the default bar-relative 20 kg bar setup, `Next: Squat — 30 kg (5 reps)` for a 70 kg Squat first warm-up override, or `Next: Squat — 70 kg (5 reps)` for a loaded next action. While a session is in progress (`active`/`breather`/`rest`/`stationShift`/`batteryChoice`), the widget shows the current planned next set from `liftWeights` (including Lift 2/3's first warm-up, an empty-bar work set, extended keep-going sets, or the upcoming set during a transition rest card).

### 5.13. Settings (Root, Screen A)
* **Entry & Navigation:** A `48×48` gear button (`⚙`, accessibility label `Open settings`) sits flush-right in the Launch header top row (no inline audio/mute toggle beside it; audio preferences live solely in Settings); it opens Settings. The Settings entry appears on Launch only, never on Active Set, Breather, Rest, or Station shift. The top bar has a flat left-facing back chevron button (`48×48`, accessibility label `Go back`) returning to Launch, with the `Settings` headline (`h1`) directly below it.
* **Layout & Cards:** Shared vertical scroll container (`16px` outer margins, `12px` section gap) with four stacked sections in fixed order: Appearance, Feedback, Equipment & plates, and Gentle reminders. The first three are cards using `Card Background` (`#FFFFFF` Light / `#171D24` Dark), `1px` `Border / Separator` (`#DDE3E8` / `#26303B`), `12px` radius, and `14px` padding. Card titles use `body-lg` bold sentence case. The Gentle reminders section (§5.16) sits after Equipment & plates and before the local-save caption.
* **Appearance Card:**
  * Title: `Appearance`.
  * Segmented control (`48px` minimum height, `8px` radius, `8px` gap): `Light` | `Dark` | `System`.
  * Selected state uses Option A (§5.15); no checkmarks. Default: `System`.
  * Selecting a theme applies it immediately across the app and persists locally. `System` follows the device color scheme (falling back to dark when no light scheme is reported).
* **Feedback Card:**
  * Title: `Feedback`.
  * Segmented control: `Sound & haptics` | `Tactile only`. Selected state uses Option A; no checkmarks. Default: `Sound & haptics`.
  * `Tactile only` mutes audio cues while keeping haptics enabled and persists immediately. Feedback is the sole audio/feedback control (no inline sound/mute toggles or cue cycle exist outside Settings; §6). The legacy `off` (silent) cue state remains supported internally for compatibility.
* **Equipment & Plates Nav Card:**
  * Single tappable row (`48px` minimum height, gap `12px`) with title `Equipment & plates` (`body-lg` bold), a live muted one-line summary (`body-sm`, `numberOfLines={1}`), and a right-facing muted chevron (`20px`). Tapping opens Equipment & plates (Screen B).
  * Summary formats (with `fmtKg` stripping trailing `.0`; e.g., `20`, `7`, `124.5`):
    * **Commercial gym with at least one active plate size:** `Commercial gym · {fmtKg(barWeightKg)} kg bar · down to {smallestActive} kg`. Default: `Commercial gym · 20 kg bar · down to 1.25 kg` (0.5 kg is off by default; enabling it updates the summary to `down to 0.5 kg`).
    * **Commercial gym with no active plate sizes:** `Commercial gym · {fmtKg(barWeightKg)} kg bar · bar only`.
    * **Home rack:** `Home rack · {fmtKg(barWeightKg)} kg bar · {fmtKg(maxLoadKg)} kg max`. Default: `Home rack · 20 kg bar · 97.5 kg max`.
  * The summary updates live as equipment settings change.
* **Gentle Reminders Section:**
  * Left-aligned section header above the card: heading `Gentle reminders` (`body-lg` bold `Primary Ink`; no `(optional)` suffix, no count) with subtitle `Tied to your routine. Zero pressure, no counts.` directly beneath (`13px`, `Secondary Ink`).
  * One non-collapsible card (`16px` radius, `Card Background`, `1px` `Border / Separator`, no card padding; no nested borders) containing three horizontal rows separated by `1px` hairline dividers (`#EEF2F5` Light / `#26303B` Dark). Rows use `14px` horizontal padding, `12px` vertical padding, and a `12px` gap; the text column flexes and wraps cleanly at `360px` without squeezing the switch.
  * Rows: `Heading home?` / `A quiet question on the way home.`; `Sneakers on?` / `A gentle nudge before the day starts.`; `Gentle check-in` / `A friendly hello after a few days off. No catch-up needed.`
  * Row titles are `body-lg` bold `Primary Ink` (`#12161A` Light / light ink Dark); descriptions are smaller `13px` `Secondary Ink` (`#56606B` Light / `#94A3B8` Dark).
  * Each row has a right-aligned, vertically centered pill toggle switch (§5.16). No checkmarks, mint row fills, emerald row borders, accordion chrome, chevrons, or nested outlined rows.
* **Local-Save Caption:** Quiet centered `caption` muted text at the bottom of the canvas: `Progress is saved on this device.`

### 5.14. Equipment & Plates (Screen B)
* **Header & Layout:** Flat left-facing back chevron (`Go back`, returning to Root Settings) with the `Equipment & plates` headline (`h1`) directly below it. Three stacked cards in fixed order matching Root Settings: Environment, Bar weight, and Available plates. Cards 1 and 2 keep identical vertical starting positions across `Commercial gym` and `Home rack` modes (no layout jump when switching environments). Shared vertical scroll fallback applies on shorter viewports.
* **Card 1 — Environment:**
  * Title: `Environment`.
  * Segmented control: `Commercial gym` | `Home rack`; Option A selected state, no checkmarks. Default: `Commercial gym`.
  * Commercial and Home rack inventories persist independently, so switching preserves the other mode's plate configuration.
* **Card 2 — Bar Weight:**
  * Title: `Bar weight`.
  * Segmented control: `20 kg` | `15 kg` | `10 kg` | `Custom`; Option A selected state, no checkmarks. Default: `20 kg`.
  * At viewports `≤360px`, labels compact to `13px` font / `18px` line height with `4px` horizontal padding and `6px` rail gap; above `360px`, labels use regular `14px` `body-md` sizing.
  * **Custom Expanded Row:** Selecting `Custom` expands one compact row directly below the rail (`44px` minimum height, `12px` gap): muted `Custom weight` label on the left and a right-aligned compact input wrapper (`40px` height, `8px` radius, `1px` `Border / Separator`, `Surface Tint` fill). The input uses decimal keyboard/input mode, right-aligned tabular numerals, accessibility label `Custom bar weight in kilograms`, and an inline muted `kg` suffix.
  * **Custom Validation:** Draft starts from the last valid custom bar weight (`customBarWeightKg`, default `20`). Valid entries are `> 0` and `≤ 50 kg`, rounded to two decimals; valid values apply live while typing. Invalid text never overwrites the last valid custom bar weight and the draft stays as typed (no snapping). On blur, an invalid draft shows the quiet right-aligned `caption` note beneath the row: `Enter 0.5–50 kg`. Valid input clears/hides the note. Leaving `Custom` and returning reseeds the draft from the last valid custom value and clears the note.
* **Card 3 — Available Plates:** Standard descending plate order: `[25, 20, 15, 10, 5, 2.5, 1.25, 0.5]` kg. Content swaps between environments while remaining the third card.
  * **Commercial Gym:**
    * Header: bold `Available plates` title with muted helper beneath: `Tap the sizes stocked here.`
    * **2×4 Mini Plate Tile Grid:** All eight sizes render as flat 2D circular mini plate tiles in a 4-column, 2-row grid (`22.5%` width, `aspectRatio: 1`, fully rounded, `rowGap: 12px`, space-between columns; ~`67.5px` diameter with `10px` gaps at `360px`). Each tile stacks a centered numeral over lowercase `kg` (`tabular-nums`; numeral `18px` bold/medium, or `15px` for four-character values such as `1.25`; `kg` `10px` medium).
    * **Active / Inactive Mini Plate Tile States (no checkmarks):**
      * **Active Light:** `selectionFill` `#ECFDF5` fill, `2.5px` solid `selectionBorder` `#10B981` outer rim, inner `1.5px` `#A7F3D0` ring inset `3px`, bold `selectionInk` `#047857` numeral and `kg`.
      * **Active Dark:** `selectionFill` `#0D2820` fill, `2.5px` solid `#10B981` outer rim, inner `1.5px` `#065F46` ring inset `3px`, bold `selectionInk` `#34D399` numeral and `kg`.
      * **Inactive Light:** `#F4F7F9` fill, `1.5px` dashed `#94A3B8` outer ring, no inner ring, `#64748B` medium numeral and `kg`.
      * **Inactive Dark:** `#11161C` fill, `1.5px` dashed `#475569` outer ring, no inner ring, `#64748B` medium numeral and `kg`.
    * **Behavior & Accessibility:** Tapping a tile toggles that size active/inactive; unchecking every size is allowed and yields bar-only lifting (summary reads `bar only`). Tiles are buttons with `aria-pressed` and `accessibilityState.selected`, label `{fmtKg(size)} kg plate`, and hint `Double tap to remove from available plates.` (active) or `Double tap to add to available plates.` (inactive). Active sizes are unlimited pairs in Commercial gym mode.
  * **Home Rack:**
    * Header row: bold `Available plates` on the left and muted `Pairs` on the right.
    * **8 Pair Rows:** Eight slim horizontal rows in standard plate order, minimum `44px` height with `6px` vertical padding, separated by `1px` hairlines (`#E2E8F0` Light / `#26303B` Dark), with a hairline below the final row above the summary strip. Left label: `{fmtKg(size)} kg` (`25 kg` … `0.5 kg`, `tabular-nums`). Right: compact flat stepper with `−`, bold tabular count, and `+`.
    * **Stepper Spec:** Count range `0–20` pairs; minus disables at `0` and plus disables at `20` (muted glyph and `35%` opacity). Stepper buttons are compact `32×32px` minimum tap targets (a deliberate settings exception to the global `48px` touch target), fully rounded, `Surface Tint` fill. Count has a `24px` minimum width, centered, bold, tabular. Accessibility labels: `Remove one {size} kg pair`, `Add one {size} kg pair`, and `{size} kg plates, {n} pair(s)`.
    * **Max Bar Load Strip:** At the bottom inside Card 3 beneath the final hairline, a summary strip with `selectionFill` fill (`#ECFDF5` Light / `#0D2820` Dark), `8px` radius, and `10px 8px` padding: left `Max bar load` (`body-sm`, `Secondary Ink`), right bold `{fmtKg(maxLoadKg)} kg` (`body-md` bold, `selectionInk` — `#047857` Light / `#34D399` Dark — `tabular-nums`). `maxLoadKg = barWeightKg + Σ(size × 2 × pairs[size])`; the default Home rack (20 kg bar) shows `97.5 kg`. Updates live with bar weight or pair count changes.

### 5.15. Selection Controls — Option A & Multi-Select Cues
* **Single-Select / Mutually Exclusive Controls (Option A):** Applies to all segmented rails (Theme, Feedback, Environment, Bar weight), the Battery selector, Station shift environment, Screen 5 `Easy` / `Solid` / `Grind` effort chips, and compact toggle-like buttons such as the Governor Safe Bonus toggle.
  * **Selected:** `selectionFill` fill (`#ECFDF5` Light / `#0D2820` Dark), `1px` `selectionBorder` (`#10B981`), bold `selectionInk` text (`#047857` Light / `#34D399` Dark).
  * **Unselected:** neutral `Card Background` or `Surface Tint` fill, `1px` `Border / Separator`, `Secondary Ink` (or muted) text.
  * **No checkmarks or ticks:** Do not render checkmarks/tick glyphs on single-select controls, battery helper lines, or toggle badges. Selection is communicated by the fill/border/bold treatment plus `accessibilityState` (`selected` / `checked`, with `aria-selected` or `aria-pressed` where applicable). Boolean Settings preferences use pill toggle switches instead of checkmarks (§5.16).
* **Multi-Select Toggles Keep a Non-Color Structural Cue:**
  * **Mini plate tiles (Commercial gym):** solid `2.5px` emerald outer rim plus inner ring when active vs `1.5px` dashed neutral ring with no inner ring when inactive; **no checkmarks**.
  * **Runway checklist chips** (existing multi-select checkboxes): checkmark stays; checked state uses `selectionFill`, `1px` `selectionBorder`, and bold `selectionInk` label/checkmark. Unchecked uses `Card Background`, `1px` `Border / Separator`, muted label.
  * **Settings Boolean preferences (Gentle reminders):** use pill toggle switches—emerald ON track, neutral cool-grey OFF track, white sliding thumb, `role="switch"` / `aria-checked`, and no checkmarks, mint fills, emerald row borders, or checkbox chips (§5.16).
* **Removed Stray Single-Select Ticks:** The Battery selector check badge and battery helper-line `✓` are removed (the helper line is plain muted text, not a bordered strip); the Station shift selected-state tick is removed; the Governor toggle checkbox/tick is removed; the former notification preferences accordion/checkbox chips and their `✓` glyphs are removed from Launch and replaced by Settings switches. The Screen 5 affirmation banner checkmark is a celebratory prefix, not a selection indicator, and stays.

### 5.16. Settings Pill Toggle Switch & Gentle Reminders Card
* **Usage:** Boolean Settings preferences use a standard pill toggle switch, never checkmarks, checkbox chips, or accordion rows. Currently used for the three Gentle reminders rows in Root Settings (§5.13); no new time pickers or scheduling fields.
* **Track & Thumb:** `48×28px` pill track with a `24×24px` white circular thumb (`#FFFFFF`) inset `2px`. ON: solid emerald `#10B981` track in both Light and Dark themes with the thumb translated right (`20px` travel). OFF: neutral cool-grey track `#CBD5E1` Light / `#334155` Dark with the thumb at the left. The thumb slides via `Animated.timing` (`160ms`, ease-out, native driver); when reduce motion is enabled (`useReducedMotion`), the thumb snaps to its state with no animation. Component: `src/components/settings/ToggleSwitch.tsx`; theme tokens: `switchTrackOn`, `switchTrackOff`, `switchThumb`, and `divider` in `src/theme/tokens.ts`.
* **Touch Target & Focus:** Minimum `44×44px` tap target around each switch (`52×44px` in the reminders card), aligned flush right and vertically centered in the row; rows themselves are not pressable. Keyboard focus shows a `2px` `selectionBorder` focus-visible outline around the switch target (transparent at rest).
* **Accessibility:** `accessibilityRole="switch"` (plus `role="switch"`), `aria-checked={enabled}` / `accessibilityState.checked`, formatter-derived `accessibilityLabel` (`formatGentleReminderToggleAccessibilityLabel`), and title/description association via `aria-labelledby` / `aria-describedby` pointing at the row title/description `nativeID`s.
* **Gentle Reminders Card:** Section header above a single non-collapsible card (`16px` radius, Light `#FFFFFF` / `1px #DDE3E8`, Dark card/hairline tokens, no nested borders); three rows separated by `1px` `#EEF2F5` Light / `#26303B` Dark hairlines; bold primary row titles and smaller muted secondary descriptions; no checkmarks, mint fills, emerald row borders, chevrons, or accordion chrome. Row copy is owned by `src/copy/notificationsCopy.ts` and `src/notifications/notificationCopy.ts`.

### 5.17. Active Work-Set Adjust Trigger
* **Placement:** Active work-set cards only, flush right on the same row as the bold `h2` exercise heading. Never on warm-up cards (Lift 1/2/3), breather, transition rest, rest timer, or station shift.
* **Styling:** Quiet borderless ghost button: small `14px` pencil icon (`react-native-svg`, stroke `inkSecondary`) + `Adjust` (`13px` medium, `#56606B` Light / `#94A3B8` Dark), transparent fill, `0` border, no emerald tint, `>= 44×44px` tap target, `accessibilityRole="button"`, `accessibilityLabel="Adjust working weight"`. No `Keep the ... on the bar` helper line returns to the card.
* **Behavior:** Opens `WeightAdjustSheet` single-lift mode (§5.18) initialized to the current work-set weight and stored/current work-set baseline. `Apply weight` recomputes the active card's target weight, sleeve, `platesPerSide`, and `PlateChangeStrip` diff against the actual previous completed set's stack (including emerald span bracket when adding and bare-sleeve/`Clear bar` rules when dropping to the empty bar) with no toast or confirmation modal. Completed sets keep their captured `targetWeightKg` and `achievedWeightKg`; the current and remaining uncompleted work sets follow the new `liftWeights` baseline; Screen 5 top-lift/volume stays derived from actual logged sets (`achievedWeightKg ?? targetWeightKg`).

### 5.18. WeightAdjustSheet (Multi-Lift & Single-Lift Bottom Sheet)
* **Shared Chrome:** Full-screen `Modal` overlay with a dimmed scrim (Light `rgba(15, 23, 42, 0.45)` / Dark `rgba(0, 0, 0, 0.6)`), sheet surface Light `#FFFFFF` / Dark elevated `#1B232C`, `24px` rounded top corners, centered drag handle bar (`40×4px`, Light `#CBD5E1` / Dark `#475569`), and a borderless `×` close icon (`>= 44×44px` target, `accessibilityLabel` from `WEIGHT_ADJUST_COPY`). Backdrop tap, `×`, `Cancel`, and Escape/hardware back (`Modal.onRequestClose` plus web `keydown` listener) dismiss without saving. On open, focus is placed on the close control; the sheet sets `accessibilityViewIsModal`, the title uses header role, all buttons use `accessibilityRole="button"` with labels/disabled state, and all numeric values use `tabular-nums`.
* **Stepper Controls:** Sorted unique loadable total weights from `getWeightAdjustStepsKg` for the active Plate Profile (stocked `1.25 kg`/`0.5 kg` micro-plates included when enabled; Home Rack capped at `maxLoadKg`; Commercial capped at `max(300, currentWeightKg + 40)`). Disable `−` at the bar/lowest step and `+` at the profile/cap max; disabled state uses `opacity: 0.35` and `accessibilityState.disabled`. Buttons are borderless rounded squares (`12px` corners in rows / `14px` in the single-lift hero) with soft fill: Light `#F1F5F9` fill / `#334155` glyph; Dark `#1E2630` fill / `#CBD5E1` glyph; `−` uses true Unicode minus (`−`) and `+` uses `+`. Row steppers are `44×44px`; single-lift hero steppers are `56×56px` in fixed `56px` side tracks. Stepping is keyboard-free. A code comment marks the seam where future per-lift custom progression increments (e.g., `+1`/`+2 kg`) or custom plans can supply alternate sorted steps.
* **Multi-Lift Mode (`Pick your weights`):** Header bold `Pick your weights` + `×`; subtitle `Steps match your available plates.` Scrollable list grouped under quiet muted `12px` `Workout A` / `Workout B` eyebrows derived from `PROGRAMS[programId]` actual lifts (shared lifts such as Squat appear once, under Workout A), with `1px` dividers (`#EEF2F5` Light / `#26303B` Dark) between rows in a group. Each row: bold sentence-case exercise name (`15px`) + small muted `Was {fmtKg(baseline)} kg` shown only while the draft differs from the stored baseline; right side `−` button, bold tabular `{fmtKg(weight)} kg`, `+` button. Rows prepopulate with the re-entry `getReentryWeightKg(...)` suggestion. Pinned footer: full-width solid emerald `Save weights` (`#10B981`, `52px`) + quiet centered `Cancel` link (`>= 44px`). Saving writes all program lifts' baseline weights, records dismissal for `getReentrySessionKey(lastSession)`, closes, and refreshes the homepage preview/sleeve; cancelling/closing leaves the re-entry card visible and weights unchanged.
* **Single-Lift Mode (`Adjust working weight`):** Header bold sentence-case `{exerciseName}` + `×`; quiet muted subtitle `Adjust working weight`. Fixed-geometry stepper so tapping never shifts the sheet: a full-width 3-column track layout (`56px` fixed minus track / `flex: 1`, `minWidth: 0` readout track / `56px` fixed plus track) with bold hero `{fmtKg(weight)} kg` (`32px` bold, single-line `tabular-nums`, centered, `width: 100%`) and matching `−`/`+` buttons; `−` and `+` stay horizontally fixed for `7 kg`, `76 kg`, and `102.5 kg`. Directly beneath the hero: a fixed `28px` `Was` row (no wrap) containing `Was {fmtKg(baselineKg)} kg`; while dirty (`weightKg !== baselineKg`), append `" · "` + subtle muted emerald `Reset` link (Light `#059669` / Dark `#34D399`, `minHeight: 0`, zero vertical/horizontal padding, inherited `18px` line-height, no underline/box) restoring the baseline; comfort touch is preserved via an invisible expanded `hitSlop` (`top/bottom 10px`, `left/right 8px`, clear of the stepper buttons), not layout height, and Reset is hidden when clean. Live compact sleeve preview below the stepper reuses the shared `BarbellSleeve` renderer with the target stack rendered settled as unchanged—**no** `←` loading arrow, **no** emerald span bracket, and no delta arrow—or `EmptyBarSleeve` when at bar weight; its container has a fixed height matching the tallest bumper plate (`BUMPER_PLATE_HEIGHT = 92px`), centered with `overflow: hidden`, so loaded and empty states share one vertical footprint. Caption directly beneath (`12.5px` medium `Secondary Ink`, `tabular-nums`): `Each side: {plates.map(fmtKg).join(' + ')} kg`, or `Empty bar` when zero plates; reserve a two-line footprint (`minHeight: 36px` = `18px × 2`, top-aligned wrapper with centered text, `width: 100%`) so long plate breakdowns never change sheet height. Quiet centered note (`12px` muted): `Updates this set and remaining sets today.` Pinned footer: full-width solid emerald `Apply weight` (`#10B981`, `52px`) + quiet centered `Cancel` link. Apply updates the exercise baseline and current + remaining uncompleted sets today (completed sets untouched), closes, and refreshes the active card immediately; Cancel/backdrop/×/Escape leave weights unchanged.
* **Option A & Emerald Rules:** The sheet, steppers, and rows are direct-action controls rather than single-select controls—no checkmarks/ticks, no Option A selected state is needed. Passive re-entry pill stays neutral borderless (never emerald); secondary `Keep current weights` / `Cancel` stay neutral outline/text (never emerald); emerald is reserved for the pinned confirm CTA (`Ease back in`, `Save weights`, `Apply weight`) and the subtle muted `Reset` text link as specified. Respect Light/Dark tokens on every surface, divider, stepper, icon, and text.

### 5.19. Reduced-Battery End Choice (batteryChoice)
* **Purpose & Tone:** When the final planned set of a `half` or `low` battery session completes, the session does not auto-bank. It opens a calm, neutral end-of-reduced-session choice (`src/components/BatteryChoiceScreen.tsx`, `testID="battery-choice-screen"`) that lets the lifter finish the reduced plan or keep going with the full scheduled workout. No celebratory confetti, checkmarks, warning chrome, scolding copy, or running stall counters.
* **Layout:** Shared `ScreenContainer` with a compact top row holding the borderless neutral program/workout `StatusPill` (`testID="battery-choice-context-pill"`, `formatProgramWorkoutPill`), followed by one neutral `SurfaceCard` (`testID="battery-choice-card"`, `Card Background`, `1px Border / Separator`, `12px` radius, `14px` padding, `10px` stack gap). The card stacks a bold `h2` title (`REDUCED_SESSION_CHOICE_COPY.title`, "Reduced session complete.", `testID="battery-choice-title"`), a `body-md` `Secondary Ink` body line from `formatReducedSessionChoiceBody(battery)` (`testID="battery-choice-body"`), and the quiet `MaintenanceCue` line (`testID="battery-choice-maintenance-cue"`) when the battery mode is half/low. No `CueModeToggle` appears on this screen.
* **Pinned Action Footer:** Two stacked full-width buttons (`8px` gap, `testID="battery-choice-actions"`), both meeting the `>= 44px` (`52px` primary-button height) touch target and exposing the accessibility labels from `getReducedSessionChoiceCopy`:
  * **Primary (emerald):** `Finish & bank` (`REDUCED_SESSION_CHOICE_COPY.finishCta`, `testID="battery-choice-finish-button"`, `accessibilityLabel` = `finishAccessibilityLabel`) — full-width solid `#10B981` primary button with `body-lg` `onAccent` label; calls `finishReducedSession()` to bank/advance the rotation once and open Screen 5.
  * **Secondary (neutral outline, never emerald):** `Keep going` (`REDUCED_SESSION_CHOICE_COPY.keepGoingCta`, `testID="battery-choice-keep-going-button"`, `accessibilityLabel` = `keepGoingAccessibilityLabel`) — full-width `Card Background` fill, `1px Border / Separator` border, `Primary Ink` label; calls `keepGoing()` to return to Screen 2 with the remaining full-workout sets while the chosen maintenance battery mode stays active for progression/logging.
* **Responsive & Theme:** Respect Light/Dark palette tokens (card, border, primary/secondary ink, emerald primary action) and fit cleanly at `360px` and `390px`; the shared scroll container keeps content reachable on shorter viewports or enlarged fonts.

---

## 6. Motion & Sound Guidelines

### Sound & Haptics (Settings-only)
* Audio/feedback preferences live solely in the Settings `Feedback` segmented control (`Sound & haptics` | `Tactile only`, default `Sound & haptics`). All inline audio/mute toggles are removed—Launch (beside the Settings gear), Active Set, Pre-work Set Breather / Exercise Transition Rest Card, Rest Timer, Station shift, and Screen 5 render no speaker/mute or cue-cycle control. Top rows containing a status pill keep it flush-left with no empty right-hand slot.
* **Settings Feedback:** Choosing `Tactile only` applies haptics-only cues and mutes audio while keeping haptics enabled; choosing `Sound & haptics` restores full sound. The setting persists immediately. Multi-sensory cues (rest single cue, vault-lock payoff) honor the active effective cue mode; the legacy `off` (silent) state remains handled internally for compatibility but has no inline UI toggle.

### Rest Timer Audio-Haptic Sequence
* **03:00 to 00:31:** Silent.
* **00:30 (Single-Cue Prompt):**
  * Haptic: Double-vibration pulse (`70ms` on, `50ms` off, `70ms` on).
  * Audio: Subtle dual-tone chime (`440Hz -> 554Hz`, `150ms`).
  *(Cancellation on Skip rest and re-arm rules after +30s are governed by tiny_lifts_app_plan.md.)*
* **00:00 (Silent Rule):**
  * **Strictly silent.** Zero haptic, zero sound. Screen transitions seamlessly to the Active Set view.

### Plate Delta Slide Physics
* Duration: `320ms`.
* Easing: `cubic-bezier(0.16, 1, 0.3, 1)` (`easeOutExpo`).
* Interaction: Plate slides onto the sleeve and performs a slight `80ms` spring-settle against the flange or adjacent plate (no collar).

---

## 7. UX Voice & Tone

* **Supportive & Neutral:** Calm, matter-of-fact, and zero-pressure. Speak plainly without hype or guilt.
* **Anti-Shame Terminology:** Never use punitive words like `Failed`, `Missed`, `Overdue`, or `Broken`. Frame setbacks neutrally as ordinary data.
* **Plain, Concrete Verbs:** Prefer short, clear action labels that describe what happens right now (e.g., `Start`, `Done`, `Wrap up`, `Save`).
* **Concise Microcopy:** Keep helper text to one short sentence wherever possible so the UI stays easy to scan when tired.
* **Hidden Stall Counter:** Never surface a running stall counter (`1/3`, `2/3`, "Try 2 of 3") or shortfall nudge ("consider lowering weight", "try bumping weight"). Full pushes and reduced maintenance days both stay quiet; the only progression callout is the plain deload notice after three consecutive full shortfalls.

---

## 8. Barbell & weight-plate rendering spec

Single visual specification shared by **Screen 1** (homepage first-set sleeve, §5.3) and **Screens 2–4** (loaded sleeve & delta states, §5.4).

### 8.1. Coordinate system & fixed scale
* **Canvas:** Proportional SVG `viewBox="0 0 320 120"`, vertical centerline `cy = 60`, `preserveAspectRatio="xMidYMid meet"`.
* **Rendered sizing:** `width: 100%`, max height `~112px–120px`. **Do not** shrink the `viewBox` width for lighter loads (otherwise 1–2 plates scale up oversized). Center the drawn bar assembly horizontally inside the `320`-unit canvas.
* **Capacity check:** Shaft (`86`) + flange (`9`) + inner gap (`1`) + 4 bumpers (`4 × 24`) + 4 change plates (`4 × 24`) + 7 gaps (`7 × 1.5`) + open sleeve stub (`20`) = `318.5` units, fitting all 8 standard plate sizes without clipping inside the `320`-unit viewBox (the legacy seven-plate stack spans `293` units; the 0.5 kg compact plate adds 24 + 1.5 = `25.5` units).

### 8.2. Bar hardware geometry (no collar)
* **Left shaft:** Height `12` (`y = 54`), length `86`, sharp corners (`rx = 0`), no left end stroke. Apply a horizontal fade-out mask from `0%` opacity at the far left to `100%` opacity by `35%` along the shaft so it blends into any card background (`Light`, `Dark`, or tinted).
* **Shoulder flange (fixed inner stop):** Width `9`, height `38` (`y = 41`), corner radius `rx = 2`. Taller than the sleeve (`18`) and shorter than compact change plates (`56`).
* **Open right sleeve:** Height `18` (`y = 51`), corner radius `rx = 1.5`. Runs behind loaded plates and protrudes exactly **`20` units** bare past the outermost plate's right edge.
* **Collar:** Omitted entirely (no collar block or clamp is rendered).
* **Render order (bottom to top):** Shaft + sleeve → shoulder flange → plates (shadow group) → plate numeric labels.

### 8.3. 2-tier plate geometry & spacing
* **Full-height bumpers (`25`, `20`, `15`, `10 kg`):** `24 × 92` (`y = 14`), `rx = 3`.
* **Compact change plates (`5`, `2.5`, `1.25`, `0.5 kg`):** `24 × 56` (`y = 32`), `rx = 2.5`.
* **Spacing:** First plate sits `1` unit right of the flange; adjacent plates sit with a `1.5`-unit gap.

### 8.4. Surface shading, strokes & depth
* **Cylindrical steel gradient (shaft, flange, sleeve — vertical `0% → 100%`):**
  * **Light theme:** `#64748B` (0%) → `#E2E8F0` (28%) → `#94A3B8` (55%) → `#475569` (100%).
  * **Dark theme:** `#475569` (0%) → `#CBD5E1` (28%) → `#64748B` (55%) → `#334155` (100%).
  * **Steel stroke:** `0.75px` (`#64748B` Light / `#475569` Dark); omit left-edge stroke on the shaft so the fade stays clean.
* **Plate sheen overlay (reusable across every plate):** Vertical gradient drawn over each plate's base fill: `#FFFFFF` `22%` (0%) → `#FFFFFF` `12%` (22%) → transparent (52%) → `#000000` `9%` (82%) → `#000000` `22%` (100%). Add a subtle `0.75px` inner top/left highlight (`#FFFFFF` at `20%`) to separate adjacent discs.
* **Plate group drop shadow:** Soft vertical offset (`dx = 0`, `dy = 2`, blur `1.5`, color `#0F172A`), opacity `16%` (Light) / `40%` (Dark).

### 8.5. Plate identity colors & typography
Plate fill colors encode **weight identity** across both themes. Strokes are consistent `1px` hue-matched outlines (no thick black outlines, no missing borders).

| Plate | Color | Base fill | Label ink | `1px` stroke (Light / Dark) | Label size |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `25 kg` | Red | `#C53B3B` | `#FFFFFF` | `#7F1D1D` / `#E06C6C` | `13.5px` |
| `20 kg` | Blue | `#2563EB` | `#FFFFFF` | `#1E40AF` / `#93C5FD` | `13.5px` |
| `15 kg` | Yellow | `#EAB308` | `#12161A` | `#A16207` / `#FDE047` | `13.5px` |
| `10 kg` | Green | `#2E7D5A` | `#FFFFFF` | `#1B5139` / `#52A681` | `13.5px` |
| `5 kg` | White | `#F4F6F8` | `#12161A` | `#94A3B8` / `#CBD5E1` | `13.5px` |
| `2.5 kg` | Charcoal | `#334155` | `#F8FAFC` | `#1E293B` / `#94A3B8` | `10.5px` |
| `1.25 kg` | Silver | `#CBD5E1` | `#12161A` | `#64748B` / `#94A3B8` | `9px` |
| `0.5 kg` | Teal | `#0F766E` | `#FFFFFF` | `#115E59` / `#5EEAD4` | `9px` |

* **Plate labels:** `Figtree`, Bold (`700`), `font-variant-numeric: tabular-nums`, centered horizontally per plate and vertically at `y = 60`. Smaller font sizes keep `2.5`, `1.25`, and `0.5` comfortably padded inside the `24`-unit plate width. The `0.5 kg` plate uses the compact tier (`24 × 56`, `rx = 2.5`) and renders as a teal plate.

### 8.6. Delta loading states & directional arrow (decoupled from plate fills)
Never overwrite a plate's identity fill color, wrap plates in thick overlapping green boxes, or draw thick underlines beneath plates. Keep every plate's `1px` hue-matched stroke from §8.5.

* **Keep / unchanged:** `100%` opacity, seated flush on the sleeve, no arrow.
* **Addition (`+`):** Slide each added plate group (plate, sheen, border, and numeric label together) onto the sleeve from the right to seat flush against the flange or previous plate (§6 physics: `320ms` `easeOutExpo`, `80ms` spring settle). Pair with **one** prominent inward arrow (`←`) positioned above the open sleeve stub and an emerald span bracket below all newly added plates.
* **New-plate span bracket:** When `add.length > 0` (plates at index `>= unchangedCount`), keep the green `←` loading arrow at the outer end of the sleeve and draw a subtle flat horizontal emerald span bar (`2px` stroke, rounded line caps, `#059669` Light / `#10B981` Dark) directly below the added plates from the left edge of plate `unchangedCount` to the right edge of the final plate. Leave unchanged plates (`index < unchangedCount`) unbracketed so the already-loaded stack separates visually from new plates. When `add.length === 0` (remove-only or no-change), hide both the `←` arrow and the emerald span bracket; the red `→` arrow remains for pure removals.
* **Removal (`−`):** Render kept plates flush at `100%` opacity, then shift only the outgoing plate group `6–8` units right at `~55%` opacity with a `1.5px` dashed `#EF4444` (or `#F59E0B`) outline and legible `opacity: 1` numeric labels inside each plate `<g>`. Never draw per-plate red capsule/underline badges. Extend the bare sleeve stub `20` units past the shifted outermost outgoing plate and pair with **one** prominent outward arrow (`→`) centered over that stub.
* **Swap (`−` then `+`):** Render **only** the target bar state (`kept` + `toAdd`) so outgoing and incoming plates never collide at the flange. Slide the added plate group in from the right with the emerald inward arrow (`←`) centered over the target state's `20`-unit bare sleeve stub.
* **Directional arrow spec (vector `<path>`, not a Unicode glyph):**
  * **Why vector:** Draw as a stroked SVG `<path>` (`fill="none"`, `strokeLinecap="round"`, `strokeLinejoin="round"`) rather than a text character so weight and alignment stay consistent across rendering engines.
  * **Size & weight:** `14` units wide × `11` units tall (chevron wings `5.5` units back from the tip), `strokeWidth="2.8"`.
  * **Color:** Emerald `#10B981` for inward additions (`←`); Red `#EF4444` (or Amber `#F59E0B`) for outward removals (`→`).
  * **Anchor position (above the `20`-unit bare sleeve stub):** Centered horizontally over the bare sleeve stub (`x_outer + 3` to `x_outer + 17`, leaving `1.6` units of visual padding on both sides after accounting for the round cap radius) and vertically centered at `y = 40` (visual bounds `y = 33.1–46.9`, clearing the top of the sleeve at `y = 51` by `4.1` units and staying below the compact change-plate top at `y = 32`). Use the same vertical anchor (`y = 40`) on full-height bumpers so the arrow stays anchored to the sleeve hardware.
  * **Exact relative coordinates** (where `x_outer` is the right edge of the outermost plate; for removals where a plate shifts right, anchor relative to the shifted outer edge if needed so it never collides):
    * Inward (`←`): shaft `M {x_outer + 17} 40 H {x_outer + 3}`, head `M {x_outer + 8.5} 34.5 L {x_outer + 3} 40 L {x_outer + 8.5} 45.5`.
    * Outward (`→`): shaft `M {x_outer + 3} 40 H {x_outer + 17}`, head `M {x_outer + 11.5} 34.5 L {x_outer + 17} 40 L {x_outer + 11.5} 45.5`.
  * **Layer order & width:** Render in the top overlay layer alongside/after plates; adds `0` horizontal width to the `318.5`-unit capacity check (§8.1).
* **PlateChangeStrip (borderless Option 5):** Replaces flat grey plate-change pills/badges on the breather card and active set card. The shared `getPlateChange(prevPlatesPerSide, nextPlatesPerSide)` helper compares inner-to-outer stacks with rounded equality, finds the longest common prefix (`unchangedCount`), returns `remove = prev.slice(unchangedCount).reverse()` (outermost first), `add = next.slice(unchangedCount)` (innermost first), and `clearBar = unchangedCount === 0 && prevPlatesPerSide.length >= 4` (always `false` when `prevPlatesPerSide` is empty, so the first set of the session never collapses). `remove` and `add` always retain the full LIFO diff for callers and accessibility. Render:
  * `Each side` label left-aligned below the barbell sleeve: sentence case, `12px` medium, `Secondary Ink` (`#56606B` Light / `#94A3B8` Dark), `6px` bottom margin. When `clearBar` is `true`, never place `Each side` above `Clear bar` (avoid implying "clear one side").
  * When `clearBar` is `false` and removes/adds exist: stacked full-width borderless strips (`6px` gap, `10px` radius, `8px 12px` padding, **no outer border/outline**, preserving the rule that tinted bordered containers are strictly interactive/selected). Remove strip is always on top; Add strip below.
    * Remove strip: Light `#FEF3C7` fill with `− Remove` label in `#92400E`; Dark `#2D2212` fill with `#FCD34D` label (`13px` semibold, true minus `−`).
    * Add strip: Light `#ECFDF5` fill with `+ Add` label in `#047857`; Dark `#0D2820` fill with `#34D399` label (`13px` semibold).
    * Two-column row: `78px` label column and a flexible `flex-wrap` chip column (`8px` column gap, `6px` chip gap). Render every plate individually—no `× 3` shorthand—as a `30×30` circular chip (`9999` radius, `1.5px` rim, bold `tabular-nums`; `12px` for integer plates, `10.5px` with `-0.2px` tracking for decimals so `1.25` fits cleanly).
    * Remove chip: Light `#FFFFFF` fill / `1.5px #F59E0B` rim / `#92400E` text; Dark `#1C160C` fill / `1.5px #D97706` rim / `#FCD34D` text. Add chip: Light `#FFFFFF` fill / `1.5px #10B981` rim / `#047857` text; Dark `#0B1F19` fill / `1.5px #10B981` rim / `#34D399` text.
* **Clear bar collapse (`clearBar === true`):** Applies to heavy full-bar strip-downs (4+ plates per side with no shared inner plate). Do **not** render individual circular `− Remove` chips or a Remove strip; render a single quiet, borderless warm amber `Clear bar` strip spanning the full available width (`width: 100%`, `10px` radius, `8px 12px` padding, no border, `13px` semibold, left-aligned): Light `#FEF3C7` fill / `#92400E` text; Dark `#2D2212` fill / `#FCD34D` text. Never center it as a fit-content pill.
    * If `add.length > 0`: directly below `Clear bar` (standard `6px` gap), render the `Each side` label followed by the existing borderless soft mint `+ Add` strip with individual circular mini-plate chips (same chip geometry/colors as above). Order is `Clear bar` → `Each side` → `+ Add`; never `Each side` above `Clear bar`. The emerald inward `←` loading arrow and new-plate span bracket remain on the barbell sleeve because `unchangedCount` is `0` and every loaded plate is new.
* If `add.length === 0` (heavy bar stripped down to the empty bar): render only the full-width `Clear bar` strip—no `Each side`, no `+ Add`, no `− Remove`, and no quiet `No plate change` line. Always render the bare metallic empty-bar/collar sleeve full-width at the same height and vertical rhythm as a loaded sleeve (no collapsed/hidden SVG and no extra vertical padding gap between the target line, sleeve, and strip); it shows no `←` loading arrow and no emerald span bracket on the empty target (a pure removal keeps only its red `→` arrow while the outgoing plates shift away); an unchanged empty bar (`0 → 0`) still hides the arrow, pill, and subline entirely.
  * When `clearBar` is `false` (partial overlap `unchangedCount > 0`, or stripping `1–3` plates per side), keep the existing individual LIFO mini-plate chip layout above unchanged.
  * When both arrays are empty: omit strips and the `Each side` label; render a single quiet `No plate change` line (`13px`, `#56606B` Light / `#94A3B8` Dark).
  * Accessibility: concise component `aria-label` / accessibility label summarizing the action. Default: `Each side: remove 2.5 kg. Add 5, 0.5, 0.5, 0.5 kg.` Clear bar with adds: `Clear all plates from both sides of the bar. Then each side: add 5 kg.` (join multiple added plates with `, `). Clear bar with an empty target: `Clear all plates from both sides of the bar.`
* **Helper line (retired):** Never render a `Keep the {kept} kg on the bar` or `Slide off ...` helper line beneath the `PlateChangeStrip` on Screen 2 or the breather in any state—the Remove/Add strips already show every plate individually, and `No plate change` stands alone as the single muted line. Use a true minus sign (`−`, U+2212), never an ASCII hyphen, in all removal text; only genuine rounding notes (`Loading {achieved} kg instead of {requested} kg (nearest available)`) remain as a quiet caption beneath the sleeve.
* **Empty unchanged bar (`0 → 0` or launch):** Hide the arrow, pill, and subline entirely (§5.3).
