# Design System & Visual Language

Core tokens, typography, spacing, interaction conventions, and tone rules for Tiny Lifts. Source of truth: `src/theme/tokens.ts`. Component anatomy lives in `components.md`; barbell SVG specs live in `barbell-rendering.md`.

## Color palettes (`src/theme/tokens.ts`)

Both `selectedTint`/`selectedBorder` and `selectionFill`/`selectionBorder`/`selectionInk` are active semantic token pairs—do not conflate them, and do not introduce retired hexes (such as `#E2E8F0`).

| Token | Light | Dark | Role |
| :--- | :--- | :--- | :--- |
| `canvas` | `#EEF1F3` | `#0D1115` | App background |
| `card` | `#FFFFFF` | `#171D24` | Primary card / surface |
| `surfaceTint` | `#F8FAFC` | `#161C23` | Recessed/tinted sub-surface |
| `border` | `#DDE3E8` | `#26303B` | Outer card, button & input borders |
| `divider` | `#EEF2F5` | `#26303B` | Interior list/row hairlines |
| `inkPrimary` | `#12161A` | `#F8FAFC` | Primary headings & figures |
| `inkSecondary` | `#56606B` | `#94A3B8` | Supporting prose & secondary labels |
| `inkMuted` | `#7E8B98` | `#64748B` | Captions & quiet metadata |
| `accentPrimary` | `#10B981` | `#10B981` | Primary CTA & emerald accents |
| `inkOnAccent` | `#FFFFFF` | `#042F21` | Text/icon on `accentPrimary` |
| `selectedTint` | `#ECFDF5` | `#064E3B` | Selected card/surface tint |
| `selectedBorder` | `#059669` | `#34D399` | Selected card/surface border |
| `selectionFill` | `#ECFDF5` | `#0D2820` | Option A control fill |
| `selectionBorder` | `#10B981` | `#10B981` | Option A control border |
| `selectionInk` | `#047857` | `#34D399` | Option A control text/icon |
| `warning` | `#F59E0B` | `#F59E0B` | Amber warm-up / caution accent |
| `warningTint` | `#FFF8E1` | `#2A2113` | Warm-up / notice fill |
| `warningBorder` | `#F2C14E` | `#B7791F` | Warm-up / notice border |
| `warningInk` | `#8A5A00` | `#FDE68A` | Warm-up / notice text |
| `accentBlue` | `#2563EB` | `#3B82F6` | Informational / secondary highlight |
| `destructive` | `#EF4444` | `#EF4444` | Destructive actions / discard / reset |
| `switchTrackOn` | `#10B981` | `#10B981` | Active switch track |
| `switchTrackOff` | `#CBD5E1` | `#334155` | Inactive switch track |
| `switchThumb` | `#FFFFFF` | `#FFFFFF` | Switch thumb |

## Typography (`Figtree`)

All numerals in weights, reps, timers, volume totals, and rounded captions use **tabular numerals**. Font weights map to `Figtree_400Regular`, `Figtree_500Medium`, `Figtree_600SemiBold`, `Figtree_700Bold`, and `Figtree_800ExtraBold`.

| Variant | Size | Line height | Letter spacing | Family |
| :--- | :--- | :--- | :--- | :--- |
| `display-1` | `44` | `56` | `-0.88` (`-0.02×`) | `Figtree_800ExtraBold` |
| `display-timer` | `44` | `54` | `0` | `Figtree_700Bold` |
| `h1` | `28` | `34` | `-0.28` (`-0.01×`) | `Figtree_800ExtraBold` |
| `h2` | `20` | `26` | `-0.2` (`-0.01×`) | `Figtree_700Bold` |
| `body-lg` | `16` | `22` | `0` | `Figtree_600SemiBold` |
| `body-md` | `14` | `20` | `0` | `Figtree_400Regular` |
| `body-sm` | `12` | `17` | `0.12` (`+0.01×`) | `Figtree_500Medium` |
| `caption` | `11` | `14` | `0.22` (`+0.02×`) | `Figtree_500Medium` |

*Component override:* `warmup-set-cue` on Screen 2 uses `body-sm` overridden to `fontSize: 13`, `lineHeight: 18`.

## Spacing, radii & touch targets (`src/theme/tokens.ts`)

- **Spacing:** `outerMargin: 16`, `sectionGap: 12`, `cardPadding: 14`, `cardPaddingCompact: 12`.
- **Radii:** `card: 12`, `pill: 8`, `button: 8`, `sheet: 16`.
- **Touch targets:** `min: 48`, `primaryButton: 52`.

## Interaction patterns

- **Option A (single-select controls):** Communicate selection with `selectionFill` (`#ECFDF5` Light / `#0D2820` Dark), `1px` `selectionBorder` (`#10B981`), and bold `selectionInk` (`#047857` Light / `#34D399` Dark)—no checkmarks. Legacy `selectedTint` / `selectedBorder` apply only to accent surfaces such as the Screen 5 affirmation banner, never passive status pills. Passive status pills are borderless (`#F1F5F9`/`#475569` Light, `#1E2630`/`#CBD5E1` Dark; active work-set pill borderless soft mint `#ECFDF5`/`#047857` Light, `#0D2820`/`#34D399` Dark).
- **Switches (`ToggleSwitch.tsx`):** `48×28px` pill track with `24×24px` white `#FFFFFF` circular thumb inset `2px` (`20px` travel). Uses `switchTrackOn` (`#10B981`), `switchTrackOff` (`#CBD5E1` Light / `#334155` Dark), `switchThumb` (`#FFFFFF`), `divider` (`#EEF2F5` Light / `#26303B` Dark)—no checkmarks, mint fills, or emerald row borders. Slides via `Animated.timing` (`160ms`, ease-out, native driver; snaps when `useReducedMotion` is active). Minimum `44×44px` tap target (`52×44px` in reminders card), `2px` `selectionBorder` focus-visible outline, `role="switch"`, `aria-checked`, `aria-labelledby`/`aria-describedby`.
- **Sentence case:** Keep microcopy, headings, and settings descriptions in calm sentence case (except explicitly styled brand/CTA tokens defined in `src/copy/`).
- **Motion durations & physics:**
  - Plate delta slide: `320ms`, `cubic-bezier(0.16, 1, 0.3, 1)` (`easeOutExpo`), plus `80ms` spring settle (`Easing.out(Easing.back(1.8))`, `PLATE_SETTLE_OVERSHOOT = 2`, `ADD_PLATE_SLIDE_DISTANCE = 32`, `useNativeDriver: false`).
  - Toggle switch slide: `160ms`, ease-out, native driver (reduced motion snaps).
  - Runway 4/4 auto-collapse delay: `300ms`.
  - Screen 5 deposit settle: `~320ms`, `easeOutExpo`, no confetti or particle bursts.
  - Re-entry confirmation ack: `~2500ms` hold, then `240ms` height/opacity collapse (skipped when reduce motion active).
- **Sound & haptics (Settings-only `Feedback`: `Sound & haptics` | `Tactile only`; ADR 0004):**
  - `03:00` to `00:31`: silent.
  - `00:30` single-cue prompt: haptic double-vibration pulse (`70ms` on, `50ms` off, `70ms` on) + subtle dual-tone chime (`440Hz -> 554Hz`, `150ms`).
  - `00:00` silent rule: strictly silent (zero haptic, zero sound).
  - Screen 5 vault-lock payoff: dual resonant "vault lock" tactile haptic pattern + warm, subtle mechanical thud/chime that does not interrupt background audio. *(Exact ms/Hz constants for the vault-lock cue are not specified in the uploaded style guide.)*
- **Voice & tone examples:**
  - Calm, neutral, anti-shame — avoid `Failed`, `Missed`, `Overdue`, `Broken`, running stall counters (`1/3`, `2/3`, `Try 2 of 3`), and shortfall/weight-bump nudges.
  - Plain verbs: `Start`, `Done`, `Wrap up`, `Save`.
  - Confirmed microcopy: *"Welcome back. Zero pressure today."* · *"Hit just this first set. If you choose to stop right after, you bank the workout. No guilt."* · *"Gravity won that rep — set logged. Rest up for the next one."* · *"Gravity won a rep today — {logged} of 5 logged. Same weight next time; bank it and recover."* · *"Time to step up. Get positioned and lift whenever you're ready — don't wait on the timer."* · *"The bar is right where you left it. Just do 5 empty-bar reps today?"*