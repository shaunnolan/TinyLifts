# Barbell SVG Rendering & `PlateChangeStrip`

Isolated specification for `BarbellSleeve`, `EmptyBarSleeve`, and `PlateChangeStrip` so non-barbell tasks do not load SVG geometry details.

## Integration contract confirmed in `app/index.tsx`

- **Launch (`launch-first-set-card`):** Renders `BarbellSleeve` (`testID="launch-barbell-sleeve"`) when `firstSet.platesPerSide.length > 0`, otherwise `EmptyBarSleeve` with `weightKg={barWeightKg}`.
- **Active Set (`active-set-card`):** Renders `EmptyBarSleeve` when `(targetPlatesPerSideKg.length === 0 && activePlateChange.clearBar)` or `(loadedPlatesPerSideKg.length === 0 && targetPlatesPerSideKg.length === 0 && currentWeightKg <= barWeightKg)`; otherwise renders `BarbellSleeve` (`testID="active-barbell-sleeve"`, `unchangedCount={activePlateChange.unchangedCount}`, `showNote={false}`). Both receive `caption={activeSetRoundedNote}` (`caption`, `secondary`, `tabular`) and wrap `PlateChangeStrip` as children.

## SVG geometry, shading, plate identity colors & arrows

### 1. Canvas, bar & sleeve geometry (`RightSleeveBase` + `BarbellSleeve.tsx`)

- **Canvas & centerline:** `viewBox="0 0 320 120"`, horizontal centerline `cy = 60`.
- **Shaft:** `86 × 12`, fading `0% → 100%` over the left `35%`.
- **Flange:** `9 × 38`, corner radius `rx = 2`.
- **Open sleeve:** `18` tall, `OPEN_SLEEVE_PROTRUSION = 20` (bare protruding stub).
- **Steel outline & collar:** `0.75px` steel stroke; no collar rendered.
- **`BarbellSleeveProps`:** `plan`, `testID?`, `reduceMotion?`, `unchangedCount?`, `caption?`, `showNote?` (defaults to `true`; Screen 2 suppresses duplicate `sleeve-note` and passes the rounding caption via `caption`), and `children?`.
- **Accessibility:** Uses `formatBarbellSleeveAccessibilityLabel(plan.instruction, plan.achievedWeightKg)`.
<!-- VERIFY: src/components/RightSleeveBase.tsx was not attached — confirm exact SVG x/y path coordinates and steel gradient stop hexes/offsets. -->

### 2. Plate dimensions, shading & shadow (`BarbellSleeve.tsx`)

- **Dimensions & spacing:**
  - `BUMPER_PLATE_HEIGHT = 92` (`weightKg >= 10`) with `PLATE_CORNER_RADIUS = 3`.
  - `COMPACT_PLATE_HEIGHT = 56` (`weightKg < 10`) with `COMPACT_PLATE_CORNER_RADIUS = 2.5`.
  - Uniform plate width: `24`.
  - `PLATE_GAP = 1.5`.
  - `PLATE_OUTLINE_WIDTH = 1` (hue-matched per plate).
- **Shading & shadow:**
  - Vertical `plateSheen` linear gradient: `#FFFFFF 22% → 12% → transparent → #000000 9% → 22%`.
  - Inner bevel highlight: `0.75px` inner top/left `#FFFFFF` highlight at `0.2` opacity.
  - Drop shadow (`FeDropShadow`): `dx = 0`, `dy = 2`, `stdDeviation = 1.5`, `#0F172A` at `0.16` Light / `0.4` Dark.
- **Label typography:** `fontFamilies.bold` (`700`), tabular numerals (`'tnum' 1`), centered at `y = 60`.
<!-- VERIFY: Confirm exact SVG `offset` percentages for each stop inside the `plateSheen` linear gradient in `BarbellSleeve.tsx`. -->

### 3. Plate identity palette (`PLATE_IDENTITIES`)

| Plate | Tier | Base fill | Label ink | Light / Dark `1px` stroke | Label size |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `25 kg` | `bumper` | `#C53B3B` | `#FFFFFF` | `#7F1D1D` / `#E06C6C` | `13.5px` |
| `20 kg` | `bumper` | `#2563EB` | `#FFFFFF` | `#1E40AF` / `#93C5FD` | `13.5px` |
| `15 kg` | `bumper` | `#EAB308` | `#12161A` | `#A16207` / `#FDE047` | `13.5px` |
| `10 kg` | `bumper` | `#2E7D5A` | `#FFFFFF` | `#1B5139` / `#52A681` | `13.5px` |
| `5 kg` | `compact` | `#F4F6F8` | `#12161A` | `#94A3B8` / `#CBD5E1` | `13.5px` |
| `2.5 kg` | `compact` | `#334155` | `#F8FAFC` | `#1E293B` / `#94A3B8` | `10.5px` |
| `1.25 kg` | `compact` | `#CBD5E1` | `#12161A` | `#64748B` / `#94A3B8` | `9px` |
| `0.5 kg` | `compact` | `#0F766E` | `#FFFFFF` | `#115E59` / `#5EEAD4` | `9px` |

- **Fallback plate identity (unlisted weights):** `fill: '#64748B'`, `text: '#FFFFFF'`, `lightStroke: '#334155'`, `darkStroke: '#CBD5E1'`, `tier: 'compact'`, label `13.5px`.

### 4. Delta states, arrows & motion (`BarbellSleeve.tsx`)

- **Motion timing & easing (`useNativeDriver: false`):**
  - `PLATE_SLIDE_DURATION_MS = 320`, `PLATE_SLIDE_EASE_BEZIER = [0.16, 1, 0.3, 1]` (`easeOutExpo`).
  - `PLATE_SETTLE_DURATION_MS = 80`, `PLATE_SETTLE_EASING = Easing.out(Easing.back(1.8))`, `PLATE_SETTLE_OVERSHOOT = 2`.
  - `ADD_PLATE_OFFSET = 0`, `ADD_PLATE_SLIDE_DISTANCE = 32`.
  - Animation resets cleanly to `1` when `reduceMotion` is active or no plate changes exist.
- **Arrow & bracket specs:**
  - Arrow `<path>`: `14 × 11`, `DELTA_ARROW_STROKE_WIDTH = 2.8`, anchored at `DELTA_ARROW_Y = 40`.
  - `DELTA_ARROW_ADD_COLOR = '#10B981'` (inward `←` arrow).
  - `DELTA_ARROW_REMOVE_COLOR = '#EF4444'` (outward `→` arrow).
  - `delta-add-span`: `2px` rounded horizontal line (`#059669` Light / `#10B981` Dark) drawn beneath added plates only.
- **Per-state rendering rules:**
  - **Unchanged (kept) plates:** Stay seated on the sleeve at full opacity with no arrow or dashed outline.
  - **Swaps (`plan.toRemove.length > 0 && plan.toAdd.length > 0`):** Outgoing plates and dashed removal outlines are omitted so only `kept` + `add` render.
  - **Additions (`addedPlates.length > 0`):** `delta-add-cue` (faded in by `settle`) renders the inward `←` arrow alongside `delta-add-span` under the added plates.
  - **Pure removals:** Shift `REMOVE_PLATE_OFFSET = 8` units right at `REMOVE_PLATE_OPACITY = 0.55` with a `1.5px` dashed `#EF4444` outline (`DELTA_OUTLINE_PADDING = 3`, `strokeDasharray="4 3"`) and outward `→` arrow (`delta-remove-arrow`).

### 5. `PlateChangeStrip` layout, chips & color tokens (`PlateChangeStrip.tsx`)

- **Props:** `previousPlatesPerSide`, `nextPlatesPerSide`, `testID = 'plate-change-strip'`.
- **Rendering branches (driven by `getPlateChange`):**
  - `clearBar === true`: full-width borderless `Clear bar` row (`plate-change-clear-bar`) with **no** `Each side` above it; if `add.length > 0`, renders `Each side` + `+ Add` strip below (`marginTop: 6`). Heavy strip-downs to the empty bar omit `Each side`, `+ Add`, `− Remove`, and `No plate change` (while `BarbellSleeve` keeps a bare full-width empty sleeve).
  - `!hasRemove && !hasAdd`: quiet single line (`plate-change-none`, `PLATE_CHANGE_COPY.noChange`, `13px/18px`, `colors.inkSecondary`).
  - Standard delta: `Each side` (`marginBottom: 6`) above stacked borderless strips (`gap: 6`), Remove above Add.
- **Strip & chip geometry:**
  - Strip: `borderRadius: 10`, `borderWidth: 0`, `paddingHorizontal: 12`, `paddingVertical: 8`, `columnGap: 8`.
  - Label column: `width: 78`, `13px/18px` semibold.
  - Chips: `30 × 30`, `borderRadius: 9999`, `borderWidth: 1.5`, bold tabular (`12px/12px`, `letterSpacing: 0` for integers; `10.5px/10.5px`, `letterSpacing: -0.2` for decimals where `|roundPlateWeight(p) - Math.round(p)| > 1e-9`).
- **Color tokens (`PLATE_CHANGE_COLORS`):**

| Token | Light | Dark |
| :--- | :--- | :--- |
| `removeStrip` / `clearBarStrip` | `#FEF3C7` | `#2D2212` |
| `removeLabel` / `clearBarLabel` | `#92400E` | `#FCD34D` |
| `removeChipFill` / `removeChipBorder` / `removeChipText` | `#FFFFFF` / `#F59E0B` / `#92400E` | `#1C160C` / `#D97706` / `#FCD34D` |
| `addStrip` | `#ECFDF5` | `#0D2820` |
| `addLabel` | `#047857` | `#34D399` |
| `addChipFill` / `addChipBorder` / `addChipText` | `#FFFFFF` / `#10B981` / `#047857` | `#0B1F19` / `#10B981` / `#34D399` |

- **Accessibility, testIDs & copy rules:**
  - Sets both `accessibilityLabel` and `aria-label` from `formatPlateChangeAccessibilityLabel(change)`.
  - TestIDs: `plate-change-strip`, `plate-change-clear-bar`, `plate-change-each-side`, `plate-change-none`, `plate-change-{remove|add}`, `plate-change-{remove|add}-chips`, `plate-change-{remove|add}-token-{index}`.
  - Never render retired helper copy (`Keep the ... kg on the bar` or `Slide off ...`) beneath the strip; use true Unicode minus (`−`, U+2212).