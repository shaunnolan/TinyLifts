# Tiny Lifts — Design System & Styleguide

> **Scope of this document:** This guide defines the **visual language, theme, typography, layout tokens, motion, and voice/tone** of Tiny Lifts. It intentionally does **not** dictate application features, screen flows, training program rules, solver algorithms, or timers. All functional behavior lives in the product plan (`workout_app_plan.md`).

---

## 1. Visual Principles

These principles govern *how* components look and feel regardless of which feature they serve:

1. **Calm & Low-Glare:** Favor muted surfaces, restrained contrast, and generous breathing room over visual noise or loud gamification.
2. **Clear Visual Hierarchy:** Reserve oversized typography and high-visibility accent colors for the primary focus or action on a screen; keep secondary information quiet.
3. **Accessible Legibility:** Never rely on color alone to communicate state. Always pair color indicators with clear labels, icons, shapes, or outlines.
4. **Consistent Casing:** Use **sentence case** across labels, headings, and buttons by default. Avoid letter-spaced all-caps, which adds visual noise.

---

## 2. Typography

### Primary Font Family: Figtree
Chosen for its warm, humanist-geometric curves and approachable posture.

* **Source:** Google Fonts (`Figtree`, variable weight `300–900`).
* **Numeric Alignment:** Apply `font-variant-numeric: tabular-nums` on all numeric values (weights, reps, timers, counts) to prevent layout jitter when values update.
* **Casing:** Strictly sentence case (brand wordmark exceptions may be handled as a logo asset).

| Token | Size | Weight | Line Height | Tracking | Typical Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `display-1` | 44px | 800 (ExtraBold) | 1.1 | -0.02em | Primary oversized numeric or target displays |
| `h1` | 28px | 800 (ExtraBold) | 1.2 | -0.01em | Screen titles, app wordmark |
| `h2` | 20px | 700 (Bold) | 1.3 | -0.01em | Section headers, primary card titles |
| `body-lg` | 16px | 600 (Semibold) | 1.4 | normal | Primary CTA labels, prominent card text |
| `body-md` | 14px | 400 (Regular) | 1.4 | normal | Standard copy, descriptions, secondary notes |
| `body-sm` | 12px | 500 (Medium) | 1.4 | +0.01em | Status pills, metadata, secondary labels |
| `caption` | 11px | 500 (Medium) | 1.3 | +0.02em | Micro labels, diagram annotations |

---

## 3. Color Palettes

### Light Theme (Chalk & Steel)
High-contrast daylight legibility for bright gyms or outdoor light.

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
* **SVG & Physical Object Outlines:** When rendering light or dark objects (such as white or black barbell plates) against matching card backgrounds, always apply a visible contrasting stroke (`1–1.5px`) and subtle bevel/shadow so shapes never disappear in either theme.
* **Redundant Indicators:** When an object's color could overlap with a semantic state (e.g., a green plate vs. an "add" highlight), distinguish the state using an explicit `+`/`-` badge, border glow, or motion cue rather than color alone.

---

## 4. Spacing, Radii & Layout Rules

* **Responsive Mobile-First Layout:** Design for comfortable fit on standard Android and iOS viewports (including narrower widths and user font-scaling settings). Compact, above-the-fold layouts are preferred where practical, but screens **must** allow safe vertical scrolling as a fallback so content is never clipped.
* **Outer Margins:** `16px`
* **Section Gap:** `12px`
* **Card Inner Padding:** `12px` to `14px`
* **Touch Targets:** Minimum `48px` height (`52px` standard for primary buttons)
* **Corner Radii:**
  * Primary cards: `12px`
  * Pills & buttons: `8px`
  * Bottom sheets / modals: `16px`

---

## 5. Component Visual Tokens

* **Cards:** Flat surface using `Card Background` with a `1px` `Border / Separator` stroke. Selected cards switch to `Selected Tint` with a `1.5px` `Selected Border`.
* **Primary Button:** Full-width `52px` height, `Primary Accent` fill, high-contrast ink, `8px` radius, `body-lg` label.
* **Secondary Button:** `52px` height, transparent or `Card Background` fill, `1px` `Border / Separator` stroke, `Primary Ink` text, `8px` radius.
* **Quiet / Ghost Action:** Text-only or low-contrast link for optional/non-primary actions, still maintaining a `48px` minimum tap area.
* **Status Pills:** `8px` radius, subtle tinted background, `body-sm` sentence-case text, optional leading dot or icon.
* **Barbell / Plate Visuals:** Use proportional relative dimensions so heavier plates appear visually larger than lighter plates. Always pair visual shapes with explicit weight labels (`caption` token) and contrasting outlines for light/dark theme safety.

---

## 6. Motion & Feedback Style

* **Purpose:** Motion exists strictly to clarify physical or state changes (e.g., sliding plates, progress shrinking, state transitions). Avoid decorative page-load animations or distracting confetti.
* **Easing & Timing (Standard Transitions):** `350ms`, `cubic-bezier(0.16, 1, 0.3, 1)` (`easeOutExpo`).
* **Secondary Snap / Micro-Confirm:** `100ms` crisp settle (e.g., collar lock or toggle confirmation).
* **Tactile & Audio Style:**
  * Keep feedback subtle and unmistakable—short light taps for routine steps or countdown beats, and a distinct sustained pulse for completion or start cues.
  * Audio cues, when enabled by product settings, should respect device silent mode and offer a non-disruptive tactile-only option.

---

## 7. UX Voice & Tone

* **Supportive & Neutral:** Calm, matter-of-fact, and zero-pressure. Speak plainly without hype or guilt.
* **Anti-Shame Terminology:** Never use punitive words like `Failed`, `Missed`, `Overdue`, or `Broken`. Frame setbacks neutrally as ordinary data.
* **Plain, Concrete Verbs:** Prefer short, clear action labels that describe what happens right now (e.g., `Start`, `Done`, `Wrap up`, `Save`).
* **Concise Microcopy:** Keep helper text to one short sentence wherever possible so the UI stays easy to scan when tired.