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
| `h2` | 20px | 700 (Bold) | 1.3 | -0.01em | Section headers, primary card titles (`Squat — Empty bar`) |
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
* **Emerald (`#10B981`):** Reserved for forward actions, additions, and confirmations (primary CTAs, selected states, "+ Add" indicators).
* **Red/Amber (`#EF4444` / `#F59E0B`):** Reserved for physical removals and caution in active barbell diagrams (subtracting, unloading)—never associated with punitive or shaming vocabulary. Sequential checklist badges and step numbers (e.g., Station shift in §5.8) stay visually neutral with monochrome labels/symbols instead of splitting across amber and emerald.
* **Barbell Plate Fills:** On barbell sleeve diagrams (§8), plate fill colors encode **weight identity**; `#10B981` and `#EF4444`/`#F59E0B` apply strictly to delta outlines, arrows, and badges rather than replacing plate fills (§8.6).
* **Physical Object Outlines:** Always pair light or dark plates and steel hardware with contrasting strokes and subtle shading/shadow so shapes stay legible in both light and dark themes (exact values in §8.4–§8.5).
* **Redundant Indicators:** Never rely on color alone to communicate state. Always pair color shifts with explicit `+`/`-` badges, border icons, or visual symbols.
---

## 4. Spacing, Radii & Layout Rules

* **Responsive Mobile-First Layout:** Design for comfortable fit on standard iOS and Android viewports (e.g., `390×844px`). While above-the-fold compact layouts are preferred, screens **must** allow safe vertical scrolling as a fallback so user font-scaling or smaller devices never clip content.
* **Outer Margins:** `16px`
* **Section Gap:** `12px`
* **Card Inner Padding:** `12px` to `14px`
* **Touch Targets:** Minimum `48px` height (`52px` standard for primary buttons).
* **Corner Radii:**
  * Primary cards: `12px`
  * Pills, chips, and buttons: `8px`
  * Bottom sheets / modals: `16px`

---

## 5. UI Component Specifications

### 5.1. The "2-Minute Runway" Pill (Optional Prep)
* **Placement:** Positioned **below** the `Tiny Lifts` header and greeting, and **above** the Battery Level Selector. Never placed above the app title.
* **Default State (Collapsed Pill):** A quiet single-line row (~44px height) with soft tint background (`#F8FAFC` / `#161C23`), subtle `1px` border, and trailing chevron (`▾`).
  * Label (sentence case, no lightning icon): `Quick prep (optional) · 0/4`
  * Completed label: `✓ Prep complete · 4/4`
* **Expanded State (2×2 Chip Grid):** Tapping the pill expands a compact 2×2 grid of toggle chips (`44–48px` height, `8px` radius):
  * `Water` | `Shoes`
  * `Audio` | `Rack`
  * Unselected: subtle border, muted label. Selected: `Selected Tint` fill, `Selected Border`, and small checkmark.
  * Collapses quietly on tapping the header pill again or automatically once 4/4 are checked (with a gentle `300ms` delay).

### 5.2. Battery Level Selector (Task Triage)
* **Metaphor Enforcement:** Strictly governed by a proportional 4-segment battery cell icon metaphor across the three selector options (Low, Half, Full). No lightning bolts or mixed power icons.
  * **Low Battery:** Single active bar `[█░░░]` (1 of 4 cells filled)
  * **Half Battery:** Two active bars `[██░░]` (2 of 4 cells filled) / (half charge)
  * **Full Battery:** Four active bars `[████]` (4 of 4 cells filled) / (full charge)
* **Visual States:**
  * **Selected:** `Selected Tint` background, `Selected Border` (`1.5px`), bold primary text, and a small green check badge.
  * **Unselected:** Subtle border (`1px`), muted proportional battery icon, and `caption` metadata (`1 Lift • ~10m`, `3×5 • ~25m`, `5×5 • ~50m`).
* **Active Detail Strip:** A dedicated full-width helper banner immediately below the row explaining the selection. Keep all three detail strings compact and parallel so each stays on one line at the same strip height (no downward shift when switching options):
  * `✓ Low Battery: 1 top work set, guilt-free.`
  * `✓ Half Battery: Reduced volume, half the fatigue.`
  * `✓ Full Battery: Full program, standard volume.`

### 5.3. The Empty Bar Contract Card
* **Layout:** Centered or prominent card in the primary viewport on launch.
* **Graphic:** Proportional vector illustration of the right half of an empty Olympic barbell—flat left shaft fading out, shoulder flange, and bare open loadable sleeve on the right, with no collar—using the shared geometry and steel shading defined in §8.1–§8.4. Omit any caption beneath the graphic (the card header and target already state `Empty bar` and the bar weight).
* **Reassurance Box:** Styled inside a warm container with soft border, using `body-md` italic/regular: *"Warm up and hit just this first set. If you choose to stop right after, you bank the workout. No guilt."*
* **Metadata Badge:** Small pinned icon line: `📍 Rack: J-Cups #12 · Safeties #7 | Home Rack`.

### 5.4. Zero-math delta loading & barbell sleeve diagram
* **LIFO Sleeve Component:**
  * Fixed inner shaft and shoulder flange on the left, extending horizontally to an open loadable sleeve on the right (no collar block).
  * Loaded plates sit inner-to-outer (heaviest inside) with numeric weight labels (`25`, `20`, `15`, `10`, `5`, `2.5`, `1.25 kg`).
  * **Addition State (`+`):** Explicit `+ {weight} kg per side` badge and inward directional arrow (`←`).
  * **Removal State (`−`):** Explicit `− {weight} kg per side` badge (e.g., `− 10 kg per side (take off outer 10 kg)`) and outward directional arrow (`→`).
* **Visual Specification:** All coordinate scaling, hardware dimensions, 2-tier plate sizing, shading, identity fill colors, hue-matched strokes, typography, and delta state styling are governed strictly by **§8 (Barbell & weight-plate rendering spec)**.

### 5.5. Pre-Work Set Breather
* **Visual Styling:** Match Screen 3's calm neutral family—drop the yellow/amber theme. Card uses `Card Background` (`#FFFFFF` Light / `#171D24` Dark), `1px` `Border / Separator` (`#DDE3E8` / `#26303B`), and `12px` radius. Suppress the T-minus 30s alert and omit rest snacks, `+30s`, and missed-rep banners.
* **Top Row:** Neutral context pill (`Breather • Next: {liftName}`) on the left and the sound/haptics mute toggle on the right.
* **Countdown & Progress:** Zero-padded `MM:SS` display timer (60-second countdown, e.g., `01:00` → `00:59`) in `display-timer` (`44px` bold, `tabular-nums`) using `Primary Ink` (`#12161A` / `#F8FAFC`), with a quiet linear shrinking progress bar beneath the clock matching Screen 3 (`8px` track height, `4px` radius, `Border / Separator` track, `Primary Accent` fill).
* **Copy & Target Context:** Present-tense instruction *"Load up now, then catch your breath."* followed by a quiet target line `Work set 1 • {reps} reps × {workingWeight} kg` (e.g., `Work set 1 • 5 reps × 70 kg`). Omit the internal `Delta preview` label and `Next change:` prefix.
* **Live Barbell Delta:** Embed the shared §8 barbell sleeve SVG showing the transition from the final warm-up stack to `Work set 1`'s stack: slide-in animation (`320ms`, `cubic-bezier(0.16, 1, 0.3, 1)`, honoring reduced motion), prominent vector arrow (`←` or `→`), true Unicode minus (`−`), and ordered pills (removal before addition on swaps). Suppress the quiet helper line beneath the pills on the breather because the target context line and live delta already communicate it; Screen 2 retains the helper-line inclusion/exclusion rules in §8. Keep compact vertical spacing so the card and pinned footer fit comfortably at `390×844`, with scroll fallback on shorter viewports or enlarged fonts.
* **Primary CTA (Pinned Bottom Footer):** Place the action outside the timer card in the standard pinned bottom footer (matching Screen 2's footer geometry), styled as the primary emerald forward-action button (`#10B981`, `52px` height, `8px` radius, `body-lg` semibold, sentence case): `Loaded — start Work set 1`. Do not render an in-card secondary `Skip to set` button. Leave Screen 3's `Skip rest` control unchanged as the quiet neutral secondary button.
* **Timer Completion & Handoff:** At `00:00`, transition silently to `Work set 1` on Screen 2 (no audio or haptics). Leaving via the CTA or silent expiry commits the tracked bar stack to `Work set 1`'s target plates before rendering Screen 2, so `Work set 1` opens as a settled unchanged loaded bar matching later work sets (e.g., `Keep the 20 + 5 kg on the bar`; no directional arrow, slide-in replay, or delta pill). When a lift has 0 warm-up sets (working weight equals bar weight), skip the breather and keep `Work set 1` an empty unchanged bar (`0 → 0`) with no subline.

### 5.6. Active set view & neutral rep grid
* **Focal Number:** `display-1` (`5 reps × 70 kg`), sitting directly above `Target: 5 clean reps` (omit redundant `Warm-up •` / `Work set •` prefixes when already shown in the top context pill).
* **Stable Action Footer:** Keep the action stack in a fixed footer outside the scrollable set content so it never moves between sets or exercises. One deliberate tap must always advance the set; the button must not require a second tap.
* **Warm-Up Sets (2-Action Stack):** Show only the primary CTA and quiet exit link—do **not** render `Hit fewer than 5 reps` or any missed-rep banner:
  * **Primary CTA:** Full-width `#10B981` emerald button (`52px` height, `8px` radius, `body-lg` semibold, sentence case): `Done`.
  * **Exit Link:** Centered borderless text link (`Secondary Ink`: `#56606B` / `#94A3B8`, `body-md`, no card, fill, or border), spaced `16px–20px` below the primary CTA with a `44px–48px` minimum tap target: `Bank today & head home`.
* **Work Sets (3-Tier Action Hierarchy):** Separate intent visually so the bottom stack never reads as three competing slabs:
  * **Tier 1 (Primary):** Full-width `#10B981` emerald button (`52px–56px` height, `8px` radius, `body-lg` semibold, sentence case): `Done — 5 reps`.
  * **Tier 2 (Quiet Secondary):** Full-width outline button (`48px` height, `8px` radius, `Card Background` `#FFFFFF` / `#171D24`, `1px` `Border / Separator` `#DDE3E8` / `#26303B`, `Secondary Ink` `#56606B` / `#94A3B8` text—not bold `Primary Ink`, `body-md`, sentence case): `Hit fewer than 5 reps`. When tapped, reveals a neutral 4-button row: `[ 1 ] [ 2 ] [ 3 ] [ 4 ]` without failure labels.
  * **Tier 3 (Exit Link):** Centered borderless text link (`Secondary Ink`, `body-md`, no card or border), spaced `16px–20px` below Tier 2 with a `44px–48px` minimum tap target: `Bank today & head home`.
* **Incoming-Set Visual Hygiene:** Never render a missed-rep or stall banner on Screen 2; each incoming set starts visually clean. (Transient missed-rep feedback belongs on Screen 3 in §5.7; end-of-session messaging replaces the rotating quote in Screen 5's affirmation banner in §5.9.)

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
* **Rest Controls (`+30s` and `Skip rest`):**
  * **Layout:** Compact single horizontal row positioned directly beneath the countdown timer (`12px` gap) with equal-width or balanced spacing (`+30s` on the left, `Skip rest` on the right). Do not render a `−30s` button.
  * **Visual Treatment:** Low-profile secondary controls using `Card Background` (`#FFFFFF` / `#171D24`), `1px` `Border / Separator` (`#DDE3E8` / `#26303B`), `Secondary Ink` (`#56606B` / `#94A3B8`) text, `8px` corner radius, and `48px` minimum touch height. Never style either button in bold emerald (`#10B981`), so they neither compete with the countdown nor nudge users to rush recovery.
  * **Typography & Casing:** Sentence case (`+30s`, `Skip rest`) using `body-md` with `font-variant-numeric: tabular-nums` on `+30s`.
  * **Disabled State (at ceiling):** When `+30s` reaches the soft ceiling (defined in `tiny_lifts_app_plan.md`), mute the label and border to `Muted Text / Hint` (`#7E8B98` / `#64748B`) with reduced opacity—no warning colors, lock icons, or helper banners.
* **Missed-Rep Feedback Notice (Transient):**
  * **Visibility:** Render only during rest following a missed *work* set when another work set remains. Never show after warm-up sets, and clear immediately when leaving rest.
  * **Visual Treatment:** Keep visually calm and subordinate to the countdown timer—use `Card Background` (`#FFFFFF` / `#171D24`) with a `1px` `Border / Separator` (`#DDE3E8` / `#26303B`) outline (`8px–12px` radius, `12px` padding). Avoid bright emerald borders or loud warning fills.
  * **Typography & Copy:** Sentence case. Primary line in `body-md` (`Primary Ink`): `Gravity won that rep — set logged. Rest up for the next one.` Supporting line in `body-sm` (`Secondary Ink`, `tabular-nums`): `{logged} of 5 reps logged. Same weight next time.`

### 5.8. Station shift & environmental selector
* **Visual hierarchy:** Reserve high-visibility emerald (`#10B981`) strictly for the primary bottom CTA and subtle confirmation state on the selected environment toggle. Keep top context pills, the transition plan banner, and all numbered step badges visually neutral so the screen reads as one calm sequence rather than mixed warnings and completions.
* **Header & context pill:** Sentence case (`Station shift • Squat → Overhead press`). Style the pill with neutral `Border / Separator` (`#DDE3E8` / `#26303B`) and `Secondary Ink` (`#56606B` / `#94A3B8`)—not emerald.
* **Environment toggle:** Segmented control (`48px` minimum touch height, `8px` radius): `[ Same rack ]` | `[ Separate station ]`.
  * **Selected:** `Selected Tint` fill (`#ECFDF5` / `#064E3B`), `Selected Border` (`#059669` / `#34D399`), primary ink text, and small checkmark.
  * **Unselected:** Card background, `1px` `Border / Separator`, `Secondary Ink` text.
* **Transition plan banner:** Quiet card surface with `1px` neutral border (`#DDE3E8` / `#26303B`)—no emerald fill or green outline—displaying the single headline directive (`body-lg` semibold).
* **Step-by-step cards:**
  * **Step number badges:** Uniform neutral circles (`28px–32px`) using Canvas Background (`#EEF1F3` / `#0D1115`) with a `1px` `Border / Separator` outline (`#DDE3E8` / `#26303B`) and `Primary Ink` (`#12161A` / `#F8FAFC`) tabular numerals (`tabular-nums`). Never split step numbers across amber and emerald, and avoid white text on `#F59E0B`.
  * **Step type micro-label:** Quiet `body-sm` label with optional monochrome directional symbol so meaning never relies on color alone (e.g., `− Unload`, `↕ Adjust`, `Setup`).
* **Next-lift summary card:** Quiet neutral card displaying the next target (e.g., `Next: Overhead press — Empty bar (5 reps × 20 kg)`) with plain gym-floor subtext only when helpful (no internal state jargon).
* **Primary CTA:** Full-width emerald button (`#10B981`, `52px` height), sentence case (e.g., `Continue to Overhead press`).

### 5.9. Screen 5: Session complete & "Banked" payoff
* **Layout & Scroll Safety:** Design so the header, affirmation banner, Today's workout card, Lifetime vault card, Forward Momentum Bridge, feedback chips, and primary CTA sit comfortably inside a standard `390×844px` viewport without crowding. Keep vertical scrolling enabled for smaller viewports or enlarged system fonts, and pin the primary CTA inside a safe-area bottom footer (`Canvas Background` surface with subtle top `Border / Separator`) so closing is always reachable. Opening Screen 5 commits and persists the finished session immediately (ledger, session history, rotation, and progression), so force-closing the app never loses a completed workout. Opening is idempotent: re-mounting re-persists without double-counting sessions or advancing the rotation twice.
* **Visual Hierarchy:** Keep outer card borders neutral (`Border / Separator`: `#DDE3E8` / `#26303B`) to avoid competing green outlines. Reserve `#10B981` fill strictly for the pinned bottom CTA (pressed `#059669` light / `#047857` dark), and limit soft green tint/border treatments (`Selected Tint` `#ECFDF5` / `#064E3B`, `Selected Border` `#059669` / `#34D399`) to the affirmation banner, the selected effort chip, and the emerald accents inside the commemorative medallion and `NEW PR` pill.
* **Header & Affirmation (Compact):**
  * Quiet neutral status pill (`Border / Separator` outline, `Secondary Ink` text): e.g., `Low Battery session • Workout A`
  * No speaker/mute toggle in the Screen 5 header (there is no active timer or pending cue on this screen); keep the top row to the status pill alone so header controls never overlap. There is currently no settings gear or other header control on this screen.
  * Title (`h1`, `28px` Figtree ExtraBold, sentence case, single line, `Primary Ink` `#12161A` / `#F8FAFC`): `Workout banked.` **No subtitle.**
  * Directly below the title: soft green affirmation banner (`Selected Tint` fill `#ECFDF5` light / dark theme variant, `1px` `#A7F3D0` border, `8px` radius, `10px 14px` padding), dark emerald `#065F46` text (`~13px`) with a checkmark prefix, showing one rotating anti-shame affirmation. Never stack a separate missed-rep banner.
    * **Default (all work sets hit 5, or warm-up-only session):** Single rotating affirmation quote.
    * **Missed *work* set in session:** Replace the rotating quote inside this banner with calm end-of-session copy omitting `"Rest up"` (e.g., `Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover.`).
* **Card 1 — "Today's workout" (Current Session Only):** Separate `Card Background` card (`#FFFFFF` / `#171D24`, `12px` radius, `1px` neutral border, `14px` padding, compact `8px` vertical gap). Header `Today's workout` (`14px` semibold, sentence case, `Primary Ink`).
  * **Upper two-column section (14–16px gap from token stack; `12px` at `≤360px`):**
    * **Left — top-lift medallion stack:** Combine the medallion and its pill into one vertically centered stack: a `76×76` circular commemorative weight-plate medallion (`72×72` at viewports `≤360px`) rebuilt on an `80×80` viewBox (bronze/ochre milled rim `#B58D3D` light / `#C9A24E` dark, subtle emerald notched rim ring, no inner green ring, filled symmetric laurel wreaths with six paired leaf clusters per branch pushed out near the rim meeting at a small bottom-center anchor dot, larger inner collar, auto-sized weight numeral horizontally centered and raised slightly above vertical center: `18px`/`y=44` for 1–2 digits, `15px`/`y=43` for 3 digits, `13px`/`y=42.5` for decimals or longer values, plus `7.5px` `KG` tucked 10.5 units beneath each numeral baseline at `y=54.5`/`53.5`/`53` respectively). **No lift name or short lift label inside the medallion.** Dark-theme token surfaces use `#0D2820` background, `#171D24` collar, `#34D399` ink, `#10B981` accent, and `#C9A24E` rim. Keep a `6px` gap before the pill. Pill text: `NEW PR` (`#059669` light / `#047857` dark fill, white `10px` bold tracked text, `18px` height, `0 8px` padding, `9999` radius) when 1+ completed work-set lifts are a PR; `TOP LIFT` when work sets exist but no PR; quiet `WARM-UP` for a warm-up-only exit. **Token weight priority:** if any PR lifts exist, the coin shows the highest working weight among today's PR lifts (even if a non-PR lift is heavier; e.g. a `50 kg` Bench PR beats a `70 kg` non-PR Squat); otherwise the highest working weight among today's work sets; warm-up-only falls back to the highest logged warm-up load. A lift's first logged work set counts as a PR; compare each lift's top work weight against its previous saved best (warm-ups never count).
    * **Right — lift summary rows with identification (work sets only unless warm-up-only):** One row per lift in first-logged order. Lift name is left-aligned sentence case (`body-md` semibold, `Primary Ink`) inside a `flex items-center` identity group; the compact summary is right-aligned (`body-md` semibold, `Primary Ink`, `tabular-nums`, single line via `numberOfLines={1}`, no wrap) with a comfortable gap. Use only `×`, `@`, `·`, and `,` within a row summary—no `•` bullets or mixed `·`/`•` separators. Warm-up sets never contribute to work-set counts, reps, or displayed working weights; use each work set's actual logged weight:
      * **PR state (1+ PR lifts):** Render a compact flat inline `PR` pill directly after the lift name on EVERY row whose lift hit a PR (supports multiple PRs): `height 15px`, `padding 0 4.5px`, `9999` radius, `9px` bold uppercase, letter-spacing `0.4px`, line-height `1`, `5px` left margin, vertically centered. Light: `#ECFDF5` fill, `1px #A7F3D0` border, `#047857` text. Dark: `#0D2820` fill, `1px #065F46` border, `#34D399` text. Keep set/weight strings in normal ink on PR rows (no weight tint).
      * **TOP LIFT state (work sets, no PRs):** Render no inline pills; instead tint ONLY the weight portion (e.g. `70 kg` inside `1 × 5 @ 70 kg`) in emerald ink—`#047857` light / `#34D399` dark, font-weight `600`—on rows whose working weight matches the coin weight (tied matching rows all tint). Leave non-matching rows and the set/rep prefix in neutral ink.
      * **Warm-up-only state:** No inline PR pills or weight tinting; show the work-free warm-up summary and the `WARM-UP` pill.
      * **Narrow viewport (`≤360px`) guard:** Use the `72px` coin, a `12px` horizontal gap before the lift list, and `13px` row text; keep `flex items-center` on the lift-name + `PR` pill group and `whitespace-nowrap` on the summary so lines like `Overhead press [PR]   5, 5, 4 @ 70 kg` stay on one clean line without overlap or awkward wraps.
      * **Uniform work reps & weight (1+ work sets):** `{sets} × {reps} @ {weight} kg` (e.g., `3 × 5 @ 70 kg`, `1 × 5 @ 70 kg`).
      * **Uneven work reps at one weight:** `{reps joined with ", "} @ {weight} kg` (e.g., `5, 5, 4 @ 70 kg`). Never join per-set rep counts with `/` after `×`.
      * **Work sets at differing weights (fallback):** `{sets} sets · {total_reps} reps @ top {max_weight} kg`.
      * **0 logged work sets (warm-up-only early exit):** `{n} warm-up set · {total_reps} reps` (singular) or `{n} warm-up sets · {total_reps} reps` (plural) (e.g., `2 warm-up sets · 10 reps`).
  * **Divider:** `1px` horizontal divider (`#E2E8F0` / `#26303B`).
  * **Centered session volume (below divider, trimmed vertical padding):** `+{volumeToday.toLocaleString()} kg` (`h1`, `28px` ExtraBold, `Primary Ink`, `tabular-nums`, no space after `+`, thousands separators—e.g., `+1,920 kg`) above one centered `13px` regular label (`Secondary Ink` `#56606B` / `#94A3B8`): `Volume today · incl. warm-ups` when 1+ warm-up sets contributed, or `Volume today` when 0 warm-up sets were logged. Keep the warm-up suffix inline on that single line—never a second stacked caption.
  * **Warm-Up-Inclusive Volume:** `Volume today` and `Lifetime` sum `weight × reps logged` across all logged sets (warm-ups + work sets) using each set's actual logged weight, so every rep moved counts—including warm-up-only early exits.
* **Card 2 — "Lifetime vault" (Additive Cumulative Ledger):** Separate `Card Background` card with breathing room below Today's workout (`#FFFFFF` / `#171D24`, `12px` radius, `1px` neutral border, `14px` padding). Header: small hollow outline padlock icon (`#56606B`) + `Lifetime vault` (`13px` semibold, sentence case, `Primary Ink`).
  * **Two-column split:** Two equal-width `50/50` columns separated by a subtle `1px` vertical divider (`#E2E8F0` / `#26303B`), each centering its value and label within the column, no prose sentences, and no concatenated `Lifetime · N sessions` label:
    * **Left column:** `{lifetimeVolume.toLocaleString()} kg` (`24px` Bold, `Primary Ink`, `tabular-nums`) above `Total volume` (`13px`, `Secondary Ink`).
    * **Right column:** `{totalSessions.toLocaleString()}` (`24px` Bold, `Primary Ink`, `tabular-nums`) above `Session` / `Sessions` (`13px`, `Secondary Ink`, singular/pluralized).
  * **Strict Additive Rule:** Never render streaks, overdue days, missed workouts, or calendar grids.
* **Subtle Payoff Motion:** Gentle card settle/slide-in (`~320ms`, `easeOutExpo`) echoing a deposit slotting into place; no confetti or particle bursts.
* **Forward Momentum Bridge (Compact Single-Line):** Separate compact quiet neutral card (`#F8FAFC` light / `#1B232C` dark fill, `1px` `#DDE3E8` / `#26303B` border, `8px` radius, `10px 12px` padding) with a small muted bookmark icon on the left, vertically centered to Line 1—no nested sub-cards or carried-forward effort boxes:
  * Line 1 (`13px` semibold, `Primary Ink`, single line, no wrap or orphaned `20 kg)` at `360px`; shrink-to-fit allowed): `Next up: Workout B • Squat — Empty bar (5 × 20 kg)` (compact `{reps} × {barWeight} kg` form).
  * Line 2 (`11px`, `#56606B` / `Secondary Ink`): `Your spot is saved.`
* **Reflection Section (Optional 2-Tap Logging):**
  * Label (`body-md` semibold, `Primary Ink`, sentence case): `How did it feel today?` *(no "Last time" or prior-session effort reference on this screen)*.
  * Three equal-width chips (`48px` minimum height, `8px` radius, `14px` regular): `[ Easy ]` | `[ Solid ]` | `[ Grind ]`. **None pre-selected by default.**
    * **Unselected:** `Card Background` (`#FFFFFF` / `#171D24`), `1px` `Border / Separator` (`#DDE3E8` / `#26303B`), `Secondary Ink`.
    * **Selected:** Soft green `#ECFDF5` fill with `#065F46` text (dark theme variant per palette), `1px` `#059669` border, `14px` regular label; selection is conveyed by color and accessibility state (no checkmark).
  * Quick note input (`44px` height, `8px` radius, `1px` `Border / Separator`, `12px` padding): `Quick note (optional)...`
  * **Auto-Save:** Effort and note selections persist automatically on change and again before closing; closing never duplicates the session.
* **Primary CTA (Pinned Bottom):** Full-width solid emerald `#10B981` button (pressed `#059669` light / `#047857` dark, `52px` height, `8px` radius, white ExtraBold `16px` label, sentence case): `Done` (the session is already committed and persisted when Screen 5 opens; tapping saves any effort/note and closes cleanly). Keep the scroll fallback for short viewports or enlarged fonts.
* **Retained Side Cards:** Deload notices and the Full Battery-only "Governor" Safe Bonus card (§5.10) remain separate cards with unchanged behavior.

### 5.10. "The Governor" Safe Bonus Card
* **Visual Styling:** Soft boundary container with delicate padlock/shield icon.
* **Elements:** `1 safe bonus exercise (3 min max)`, toggle button `[ Add 1 set of curls / hang ]`.
* **Messaging:** *"You killed it today. Saving that extra 10% of energy is how you protect next session."*

### 5.11. Shame-Free Re-entry Card (>14 Days)
* **Visual Styling:** Warm greeting card with welcome icon (e.g. handshake/wave).
* **Copy:** *"Good to see you back. No penalties, no catch-up needed."*
* **Option Button:** `[ Ease in at 55 kg (-15%) ]` and secondary `[ Stick to planned 65 kg ]`.

### 5.12. Android Home Screen Widget (Object Permanence)
* **Visual Styling:** Compact 2x2 or 4x1 card matching system design.
* **Content:** App brand `TINY LIFTS`, immediate next physical action: `Next: Squat — Empty bar (5 reps x 20 kg)`, and a single large action button: `Start`.

---

## 6. Motion & Sound Guidelines

### Sound & Haptics Toggle
* A prominent icon toggle `[ 🔈 / 🔇 ]` accessible on all active screens (omitted on Screen 5, which has no active timer or rest cue).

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

---

## 8. Barbell & weight-plate rendering spec

Single visual specification shared by **Screen 1** (empty bar contract, §5.3) and **Screens 2–4** (loaded sleeve & delta states, §5.4).

### 8.1. Coordinate system & fixed scale
* **Canvas:** Proportional SVG `viewBox="0 0 320 120"`, vertical centerline `cy = 60`, `preserveAspectRatio="xMidYMid meet"`.
* **Rendered sizing:** `width: 100%`, max height `~112px–120px`. **Do not** shrink the `viewBox` width for lighter loads (otherwise 1–2 plates scale up oversized). Center the drawn bar assembly horizontally inside the `320`-unit canvas.
* **Capacity check:** Shaft (`86`) + flange (`9`) + inner gap (`1`) + 4 bumpers (`4 × 24`) + 3 change plates (`3 × 24`) + 6 gaps (`6 × 1.5`) + open sleeve stub (`20`) = `293` units, fitting all 7 standard plate sizes without clipping on `360px–390px` viewports.

### 8.2. Bar hardware geometry (no collar)
* **Left shaft:** Height `12` (`y = 54`), length `86`, sharp corners (`rx = 0`), no left end stroke. Apply a horizontal fade-out mask from `0%` opacity at the far left to `100%` opacity by `35%` along the shaft so it blends into any card background (`Light`, `Dark`, or tinted).
* **Shoulder flange (fixed inner stop):** Width `9`, height `38` (`y = 41`), corner radius `rx = 2`. Taller than the sleeve (`18`) and shorter than compact change plates (`56`).
* **Open right sleeve:** Height `18` (`y = 51`), corner radius `rx = 1.5`. Runs behind loaded plates and protrudes exactly **`20` units** bare past the outermost plate's right edge.
* **Collar:** Omitted entirely (safety checks live in rest-snack copy, not in sleeve hardware).
* **Render order (bottom to top):** Shaft + sleeve → shoulder flange → plates (shadow group) → plate numeric labels.

### 8.3. 2-tier plate geometry & spacing
* **Full-height bumpers (`25`, `20`, `15`, `10 kg`):** `24 × 92` (`y = 14`), `rx = 3`.
* **Compact change plates (`5`, `2.5`, `1.25 kg`):** `24 × 56` (`y = 32`), `rx = 2.5`.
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

* **Plate labels:** `Figtree`, Bold (`700`), `font-variant-numeric: tabular-nums`, centered horizontally per plate and vertically at `y = 60`. Smaller font sizes keep `2.5` and `1.25` comfortably padded inside the `24`-unit plate width.

### 8.6. Delta loading states & directional arrow (decoupled from plate fills)
Never overwrite a plate's identity fill color, wrap plates in thick overlapping green boxes, or draw thick underlines beneath plates. Keep every plate's `1px` hue-matched stroke from §8.5.

* **Keep / unchanged:** `100%` opacity, seated flush on the sleeve, no arrow.
* **Addition (`+`):** Slide each added plate group (plate, sheen, border, and numeric label together) onto the sleeve from the right to seat flush against the flange or previous plate (§6 physics: `320ms` `easeOutExpo`, `80ms` spring settle). Pair with **one** prominent inward arrow (`←`) positioned above the open sleeve stub.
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
  * **Layer order & width:** Render in the top overlay layer alongside/after plates; adds `0` horizontal width to the `293`-unit capacity check (§8.1).
* **Delta label (no duplication):** Use a true minus sign (`−`, U+2212), never an ASCII hyphen, in all removal pills, badges, and text. Display **one** `− {weight} kg per side` pill for removals or one `+ {weight} kg per side` pill for additions beneath the bar; on a swap, show the red removal pill before the emerald addition pill in physical execution order. Only show a separate quiet text line beneath the pill when it adds new information: for one removed plate, omit `Slide off {w} kg` (the pill already states it) and show only `Keep the {kept} kg on the bar` when kept plates remain, otherwise hide the line; for two or more removed plates, show `Slide off {w1} kg, then {w2} kg (outermost first)` in LIFO outer-to-inner order, appending ` · keep the {kept} kg on the bar` only when kept plates remain; for pure additions, hide when no plates are kept, otherwise show `Keep the {kept} kg on the bar`—never repeat the pill string verbatim. On the Pre-Work Set Breather, suppress this quiet helper line entirely (§5.5).
* **Empty unchanged bar (`0 → 0` or launch):** Hide the arrow, pill, and subline entirely (§5.3).
