import React from 'react';
import {
  AccessibilityInfo,
  Animated,
  processColor,
} from 'react-native';
import { cleanup, render, waitFor } from '@testing-library/react-native';
import {
  DELTA_SUBLINE_SEPARATOR,
  formatBarbellSleeveAccessibilityLabel,
  formatKeepOnBar,
  formatRoundedWeightNote,
  formatSlideOff,
} from '../copy/format';
import { formatWeightKg } from '../copy/weight';
import {
  ADD_PLATE_SLIDE_DISTANCE,
  BarbellSleeve,
  BUMPER_PLATE_HEIGHT,
  BUMPER_PLATE_WIDTH,
  COMPACT_PLATE_HEIGHT,
  COMPACT_PLATE_CORNER_RADIUS,
  COMPACT_PLATE_WIDTH,
  DELTA_ARROW_ADD_COLOR,
  DELTA_ARROW_REMOVE_COLOR,
  DELTA_ARROW_STROKE_WIDTH,
  DELTA_ARROW_Y,
  OPEN_SLEEVE_PROTRUSION,
  PLATE_CORNER_RADIUS,
  PLATE_GAP,
  PLATE_IDENTITIES,
  PLATE_OUTLINE_WIDTH,
  PLATE_SETTLE_DURATION_MS,
  PLATE_SETTLE_EASING,
  PLATE_SETTLE_OVERSHOOT,
  PLATE_SLIDE_DURATION_MS,
  PLATE_SLIDE_EASE_BEZIER,
  PLATE_SLIDE_EASING,
  REMOVE_PLATE_OFFSET,
  buildDeltaSubline,
  computePlateHeight,
  computePlateWidth,
  getPlateCornerRadius,
  getPlateIdentity,
  getPlateLabelFontSize,
} from '../components/BarbellSleeve';
import { solvePlateLoading } from '../solver/plateSolver';
import { ThemeProvider } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';

async function renderSleeve(
  plan: ReturnType<typeof solvePlateLoading>,
  theme: 'light' | 'dark' = 'light',
  props: { reduceMotion?: boolean; showSubline?: boolean } = {}
) {
  return render(
    <ThemeProvider initialPreference={theme}>
      <BarbellSleeve plan={plan} {...props} />
    </ThemeProvider>
  );
}

function resolvedColor(value: unknown): unknown {
  if (typeof value === 'object' && value !== null && 'payload' in value) {
    return (value as { payload: unknown }).payload;
  }
  return value;
}

function brushRef(value: unknown): unknown {
  if (
    typeof value === 'object' &&
    value !== null &&
    'brushRef' in value
  ) {
    return (value as { brushRef: unknown }).brushRef;
  }
  return value;
}

function firstNumber(value: unknown): number {
  if (Array.isArray(value)) {
    return Number(value[0]);
  }
  return Number(value);
}

function numericValue(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    '__getValue' in value &&
    typeof (value as { __getValue: unknown }).__getValue === 'function'
  ) {
    return (value as { __getValue: () => number }).__getValue();
  }
  return Number(value);
}

function textContent(node: { props?: Record<string, any> }): string {
  const children = node.props?.children;
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    return textContent(children as { props?: Record<string, any> });
  }
  return '';
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function groupTranslateX(node: { props?: Record<string, any> }): number {
  const matrix = node.props?.matrix;
  if (Array.isArray(matrix) && matrix.length >= 6) {
    return Number(matrix[4]);
  }
  return 0;
}

type TestIdGetter = (testID: string) => { props: Record<string, any> };

function collectText(node: any): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (!node || !Array.isArray(node.children)) {
    return '';
  }
  return node.children.map(collectText).join('');
}

function expectVectorArrow(
  node: { props?: Record<string, any> },
  color: string
) {
  // react-native-svg resolves "none" to null and round caps/joins to enum 1.
  expect([null, 'none']).toContain(node.props?.fill);
  expect(resolvedColor(node.props?.stroke)).toBe(processColor(color));
  expect(Number(node.props?.strokeWidth)).toBe(2.8);
  expect(Number(node.props?.strokeLinecap)).toBe(1);
  expect(Number(node.props?.strokeLinejoin)).toBe(1);
}

function expectAddArrowGeometry(
  getByTestId: TestIdGetter,
  outermostPlateTestID: string
) {
  const plate = getByTestId(outermostPlateTestID);
  const xOuter = Number(plate.props.x) + Number(plate.props.width);
  const shaft = getByTestId('delta-add-arrow-shaft');
  const head = getByTestId('delta-add-arrow-head');
  expect(shaft.props.d).toBe(`M ${xOuter + 17} 40 H ${xOuter + 3}`);
  expect(head.props.d).toBe(
    `M ${xOuter + 8.5} 34.5 L ${xOuter + 3} 40 L ${xOuter + 8.5} 45.5`
  );

  const sleeve = getByTestId('barbell-sleeve');
  const sleeveEnd = Number(sleeve.props.x) + Number(sleeve.props.width);
  expect(sleeveEnd - xOuter).toBeCloseTo(OPEN_SLEEVE_PROTRUSION, 3);
  // Stroke endpoints sit outside the plate edge, and the 1.4px round-cap
  // radius stays clear of the end of the 20-unit open sleeve stub.
  expect(xOuter + 3 - 1.4).toBeGreaterThan(xOuter);
  expect(xOuter + 17 + 1.4).toBeLessThan(sleeveEnd);
  return xOuter;
}

function expectRemoveArrowGeometry(
  getByTestId: TestIdGetter,
  outermostRemovedPlateTestID: string
) {
  const plate = getByTestId(outermostRemovedPlateTestID);
  const shiftedOuter =
    Number(plate.props.x) + Number(plate.props.width) + REMOVE_PLATE_OFFSET;
  const shaft = getByTestId('delta-remove-arrow-shaft');
  const head = getByTestId('delta-remove-arrow-head');
  expect(shaft.props.d).toBe(
    `M ${shiftedOuter + 3} 40 H ${shiftedOuter + 17}`
  );
  expect(head.props.d).toBe(
    `M ${shiftedOuter + 11.5} 34.5 L ${shiftedOuter + 17} 40 L ${
      shiftedOuter + 11.5
    } 45.5`
  );

  const sleeve = getByTestId('barbell-sleeve');
  const sleeveEnd = Number(sleeve.props.x) + Number(sleeve.props.width);
  expect(sleeveEnd - shiftedOuter).toBeCloseTo(OPEN_SLEEVE_PROTRUSION, 3);
  expect(shiftedOuter + 3 - 1.4).toBeGreaterThan(shiftedOuter);
  expect(shiftedOuter + 17 + 1.4).toBeLessThan(sleeveEnd);
  return shiftedOuter;
}

describe('BarbellSleeve', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('shows one subtle vector add arrow, an emerald new-plate span, and no duplicate instruction text', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });
    const { getByTestId, getAllByTestId, queryByTestId } =
      await renderSleeve(plan, 'light', {
        reduceMotion: true,
      });

    expect(getByTestId('sleeve-instruction')).toHaveTextContent(
      formatKeepOnBar([20])
    );
    expect(getAllByTestId('sleeve-instruction')).toHaveLength(1);
    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    const span = getByTestId('delta-add-span');
    const addedPlate = getByTestId('plate-rect-add-1');
    const keptPlate = getByTestId('plate-rect-keep-0');
    expect(resolvedColor(span.props.stroke)).toBe(processColor('#059669'));
    expect(Number(span.props.strokeWidth)).toBe(2);
    expect([1, 'round']).toContain(span.props.strokeLinecap);
    expect(Number(span.props.x1)).toBeCloseTo(Number(addedPlate.props.x), 3);
    expect(Number(span.props.x2)).toBeCloseTo(
      Number(addedPlate.props.x) + Number(addedPlate.props.width),
      3
    );
    expect(Number(span.props.x1)).not.toBeCloseTo(
      Number(keptPlate.props.x),
      3
    );
    expect(Number(span.props.y1)).toBe(Number(span.props.y2));
    expect(getByTestId('barbell-svg').props.accessibilityLabel).toBe(
      formatBarbellSleeveAccessibilityLabel(
        plan.instruction,
        plan.achievedWeightKg
      )
    );
    expect(queryByTestId('plate-badge-add-1')).toBeNull();
    expect(queryByTestId('plate-arrow-add-1')).toBeNull();
    expect(queryByTestId('plate-halo-add-1')).toBeNull();
    expect(queryByTestId('plate-outline-add-1')).toBeNull();

    const arrow = getByTestId('delta-add-arrow');
    expect(collectText(arrow)).toBe('');
    expect(
      arrow.children.map((child) =>
        typeof child === 'string' ? child : child.props.testID
      )
    ).toEqual(['delta-add-arrow-shaft', 'delta-add-arrow-head']);
    expectVectorArrow(arrow, '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-shaft'), '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-head'), '#10B981');
    expectAddArrowGeometry(getByTestId, 'plate-rect-add-1');
    expect(collectText(getByTestId('barbell-svg'))).not.toMatch(/[←→]/);
    expect(getAllByTestId('delta-add-arrow')).toHaveLength(1);
    expect(groupTranslateX(getByTestId('delta-add-cue'))).toBe(0);
    expect(numericValue(getByTestId('delta-add-cue').props.opacity)).toBe(1);
  });

  it('renders removal instruction with minus indicators', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20, 10],
    });
    const { getByTestId, queryByTestId, queryAllByTestId } =
      await renderSleeve(plan, 'light', {
        reduceMotion: true,
      });

    expect(getByTestId('sleeve-instruction')).toHaveTextContent(
      formatKeepOnBar([20])
    );
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(queryByTestId('delta-add-span')).toBeNull();
    expect(queryByTestId('plate-badge-remove-1')).toBeNull();
    expect(queryAllByTestId(/^plate-badge-(bg-)?remove-/)).toHaveLength(0);
    expect(queryByTestId('plate-arrow-remove-1')).toBeNull();
    expect(queryAllByTestId(/^plate-arrow-remove-/)).toHaveLength(0);
    expect(queryByTestId('delta-add-arrow')).toBeNull();
    const arrow = getByTestId('delta-remove-arrow');
    expect(collectText(arrow)).toBe('');
    expectVectorArrow(arrow, '#EF4444');
    expectVectorArrow(getByTestId('delta-remove-arrow-shaft'), '#EF4444');
    expectVectorArrow(getByTestId('delta-remove-arrow-head'), '#EF4444');
    expectRemoveArrowGeometry(getByTestId, 'plate-rect-remove-1');
    expect(collectText(getByTestId('barbell-svg'))).not.toMatch(/[←→]/);
    expect(queryByTestId('plate-halo-add-1')).toBeNull();
  });

  it('renders exact two-tier bumper and compact plate dimensions and spacing', async () => {
    const plan = solvePlateLoading({ targetWeightKg: 115 });
    const screen = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });
    const { getByTestId } = screen;

    // 47.5 kg per side solves to 20 + 20 + 5 + 2.5 kg.
    const bumper20A = getByTestId('plate-rect-add-0');
    const bumper20B = getByTestId('plate-rect-add-1');
    const compact5 = getByTestId('plate-rect-add-2');
    const compact2_5 = getByTestId('plate-rect-add-3');

    expect([25, 20, 15, 10].map(computePlateWidth)).toEqual(
      [25, 20, 15, 10].map(() => BUMPER_PLATE_WIDTH)
    );
    expect([5, 2.5, 1.25, 0.5].map(computePlateWidth)).toEqual(
      [5, 2.5, 1.25, 0.5].map(() => COMPACT_PLATE_WIDTH)
    );
    expect([25, 20, 15, 10].map(computePlateHeight)).toEqual(
      [25, 20, 15, 10].map(() => BUMPER_PLATE_HEIGHT)
    );
    expect([5, 2.5, 1.25, 0.5].map(computePlateHeight)).toEqual(
      [5, 2.5, 1.25, 0.5].map(() => COMPACT_PLATE_HEIGHT)
    );
    expect(BUMPER_PLATE_WIDTH).toBe(24);
    expect(BUMPER_PLATE_HEIGHT).toBe(92);
    expect(COMPACT_PLATE_WIDTH).toBe(24);
    expect(COMPACT_PLATE_HEIGHT).toBe(56);
    expect(PLATE_GAP).toBe(1.5);
    expect(OPEN_SLEEVE_PROTRUSION).toBe(20);

    expect(Number(bumper20A.props.width)).toBe(24);
    expect(Number(bumper20A.props.height)).toBe(92);
    expect(Number(bumper20A.props.y)).toBe(14);
    expect(Number(bumper20A.props.rx)).toBe(3);
    expect(Number(compact5.props.width)).toBe(24);
    expect(Number(compact5.props.height)).toBe(56);
    expect(Number(compact5.props.y)).toBe(32);
    expect(Number(compact5.props.rx)).toBe(2.5);
    expect(Number(getPlateCornerRadius(20))).toBe(PLATE_CORNER_RADIUS);
    expect(Number(getPlateCornerRadius(2.5))).toBe(
      COMPACT_PLATE_CORNER_RADIUS
    );

    // Consistent 1.5px gap between adjacent plates.
    expect(
      numericValue(bumper20B.props.x) -
        (numericValue(bumper20A.props.x) + Number(bumper20A.props.width))
    ).toBeCloseTo(1.5, 3);
    expect(
      numericValue(compact5.props.x) -
        (numericValue(bumper20B.props.x) + Number(bumper20B.props.width))
    ).toBeCloseTo(1.5, 3);
    expect(
      numericValue(compact2_5.props.x) -
        (numericValue(compact5.props.x) + Number(compact5.props.width))
    ).toBeCloseTo(1.5, 3);
  });

  it('renders Figtree bold tabular labels at 13.5 / 10.5 / 9px centered at y=60', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 62.5,
      currentPlatesPerSideKg: [],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    // 21.25 kg per side solves to 20 + 1.25 kg.
    const bumperLabel = getByTestId('plate-label-add-0');
    const compactLabel = getByTestId('plate-label-add-1');
    expect(textContent(bumperLabel)).toBe('20');
    expect(textContent(compactLabel)).toBe('1.25');

    for (const label of [bumperLabel, compactLabel]) {
      expect(label.props.font.fontFamily).toBe(fontFamilies.bold);
      expect(label.props.font.fontWeight).toBe('700');
      expect(label.props.font.textAnchor).toBe('middle');
      expect(label.props.alignmentBaseline).toBe('central');
      expect(firstNumber(label.props.y)).toBe(60);
      expect(label.props.font.fontFeatureSettings).toContain('tnum');
      expect(numericValue(label.props.opacity)).toBe(1);
    }
    expect(Number(bumperLabel.props.font.fontSize)).toBe(13.5);
    expect(Number(compactLabel.props.font.fontSize)).toBe(9);
    expect(getPlateLabelFontSize(25)).toBe(13.5);
    expect(getPlateLabelFontSize(5)).toBe(13.5);
    expect(getPlateLabelFontSize(2.5)).toBe(10.5);
    expect(getPlateLabelFontSize(1.25)).toBe(9);
    expect(getPlateLabelFontSize(0.5)).toBe(9);

    // Each plate's rect, sheen, highlights, and label live in one moving group,
    // with the numeric label painted after the rect and sheen overlay.
    for (const index of [0, 1]) {
      const group = getByTestId(`plate-group-add-${index}`);
      const label = getByTestId(`plate-label-add-${index}`);
      const rect = getByTestId(`plate-rect-add-${index}`);
      const sheen = getByTestId(`plate-sheen-add-${index}`);
      expect(label.parent).toBe(group);
      expect(rect.parent).toBe(group);
      expect(sheen.parent).toBe(group);
      const childIds = group.children.map((child) =>
        typeof child === 'string' ? child : child.props.testID
      );
      expect(childIds.indexOf(`plate-label-add-${index}`)).toBeGreaterThan(
        childIds.indexOf(`plate-rect-add-${index}`)
      );
      expect(childIds.indexOf(`plate-label-add-${index}`)).toBeGreaterThan(
        childIds.indexOf(`plate-sheen-add-${index}`)
      );
    }
  });

  it.each([
    ['light', '25', '#C53B3B', '#FFFFFF', '#7F1D1D'],
    ['light', '20', '#2563EB', '#FFFFFF', '#1E40AF'],
    ['light', '15', '#EAB308', '#12161A', '#A16207'],
    ['light', '10', '#2E7D5A', '#FFFFFF', '#1B5139'],
    ['light', '5', '#F4F6F8', '#12161A', '#94A3B8'],
    ['light', '2.5', '#334155', '#F8FAFC', '#1E293B'],
    ['light', '1.25', '#CBD5E1', '#12161A', '#64748B'],
    ['light', '0.5', '#0F766E', '#FFFFFF', '#115E59'],
    ['dark', '25', '#C53B3B', '#FFFFFF', '#E06C6C'],
    ['dark', '20', '#2563EB', '#FFFFFF', '#93C5FD'],
    ['dark', '15', '#EAB308', '#12161A', '#FDE047'],
    ['dark', '10', '#2E7D5A', '#FFFFFF', '#52A681'],
    ['dark', '5', '#F4F6F8', '#12161A', '#CBD5E1'],
    ['dark', '2.5', '#334155', '#F8FAFC', '#94A3B8'],
    ['dark', '1.25', '#CBD5E1', '#12161A', '#94A3B8'],
    ['dark', '0.5', '#0F766E', '#FFFFFF', '#5EEAD4'],
  ] as const)(
    'renders %s theme %s kg plate with fixed identity fill, ink, and 1px stroke',
    async (theme, weight, fill, text, stroke) => {
      const weightKg = Number(weight);
      const plan = solvePlateLoading({
        targetWeightKg: 20 + weightKg * 2,
        availablePlatesKg: [weightKg],
      });
      const screen = await renderSleeve(plan, theme, { reduceMotion: true });
      const plate = screen.getByTestId('plate-rect-add-0');
      const label = screen.getByTestId('plate-label-add-0');

      expect(resolvedColor(plate.props.fill)).toBe(processColor(fill));
      expect(resolvedColor(plate.props.stroke)).toBe(processColor(stroke));
      expect(Number(plate.props.strokeWidth)).toBe(1);
      expect(resolvedColor(label.props.fill)).toBe(processColor(text));
      expect(getPlateIdentity(weightKg)).toBe(PLATE_IDENTITIES[weight]);
      expect(PLATE_OUTLINE_WIDTH).toBe(1);
    }
  );

  it('renders the 0.5 kg plate as a compact teal plate with a 9px label', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 21,
      availablePlatesKg: [0.5],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    const rect = getByTestId('plate-rect-add-0');
    const label = getByTestId('plate-label-add-0');
    expect(textContent(label)).toBe(formatWeightKg(0.5));
    expect(Number(label.props.font.fontSize)).toBe(9);
    expect(Number(rect.props.width)).toBe(COMPACT_PLATE_WIDTH);
    expect(Number(rect.props.height)).toBe(COMPACT_PLATE_HEIGHT);
    expect(Number(rect.props.rx)).toBe(COMPACT_PLATE_CORNER_RADIUS);
    expect(PLATE_IDENTITIES['0.5'].tier).toBe('compact');
  });

  it('overlays cylindrical sheen and top/left highlights on every plate', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    for (const id of [
      'plate-sheen-keep-0',
      'plate-highlight-top-keep-0',
      'plate-highlight-left-keep-0',
      'plate-sheen-add-1',
      'plate-highlight-top-add-1',
      'plate-highlight-left-add-1',
    ]) {
      expect(getByTestId(id)).toBeTruthy();
    }
    expect(brushRef(getByTestId('plate-sheen-keep-0').props.fill)).toBe(
      'plateSheen'
    );
    expect(Number(getByTestId('plate-highlight-top-keep-0').props.strokeWidth)).toBe(
      0.75
    );
    expect(
      resolvedColor(getByTestId('plate-highlight-top-keep-0').props.stroke)
    ).toBe(processColor('#FFFFFF'));
    expect(
      Number(getByTestId('plate-highlight-top-keep-0').props.strokeOpacity)
    ).toBe(0.2);
    expect(getByTestId('plate-group').props.filter).toBe('plateShadow');
  });

  it('renders only the target stack on swaps with removal-before-add pills and an inward arrow', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });
    const {
      getByTestId,
      getAllByTestId,
      queryByTestId,
      queryAllByTestId,
    } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    // Target state only: kept 20 kg remains blue, added 5 + 2.5 kg remain
    // white/charcoal; outgoing 10 + 5 kg are not drawn as ghosts on a swap.
    expect(resolvedColor(getByTestId('plate-rect-keep-0').props.fill)).toBe(
      processColor('#2563EB')
    );
    expect(resolvedColor(getByTestId('plate-rect-add-1').props.fill)).toBe(
      processColor('#F4F6F8')
    );
    expect(resolvedColor(getByTestId('plate-rect-add-2').props.fill)).toBe(
      processColor('#334155')
    );
    expect(queryByTestId('plate-rect-remove-1')).toBeNull();
    expect(queryByTestId('plate-rect-remove-2')).toBeNull();
    expect(queryByTestId('plate-outline-remove-1')).toBeNull();
    expect(queryByTestId('plate-outline-remove-2')).toBeNull();
    expect(
      queryAllByTestId(/^plate-(rect|label|outline|badge|badge-bg)-remove-/)
    ).toHaveLength(0);

    // Kept and added plates are full opacity.
    expect(numericValue(getByTestId('plate-rect-keep-0').props.opacity)).toBe(
      1
    );
    expect(numericValue(getByTestId('plate-rect-add-1').props.opacity)).toBe(
      1
    );

    // Added plates keep their crisp 1px hue-matched identity stroke; no green
    // per-plate halo or per-plate badge/underline is drawn.
    for (const [index, stroke] of [
      [1, '#94A3B8'],
      [2, '#1E293B'],
    ] as const) {
      const plate = getByTestId(`plate-rect-add-${index}`);
      expect(Number(plate.props.strokeWidth)).toBe(1);
      expect(resolvedColor(plate.props.stroke)).toBe(processColor(stroke));
      expect(queryByTestId(`plate-halo-add-${index}`)).toBeNull();
      expect(queryByTestId(`plate-badge-add-${index}`)).toBeNull();
      expect(queryByTestId(`plate-badge-bg-add-${index}`)).toBeNull();
      expect(queryByTestId(`plate-arrow-add-${index}`)).toBeNull();
      expect(
        numericValue(getByTestId(`plate-label-add-${index}`).props.opacity)
      ).toBe(1);
    }
    expect(getAllByTestId('delta-add-span')).toHaveLength(1);
    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(queryByTestId('delta-badge-remove')).toBeNull();
    const swapSpan = getByTestId('delta-add-span');
    const firstAdded = getByTestId('plate-rect-add-1');
    const lastAdded = getByTestId('plate-rect-add-2');
    expect(Number(swapSpan.props.x1)).toBeCloseTo(
      Number(firstAdded.props.x),
      3
    );
    expect(Number(swapSpan.props.x2)).toBeCloseTo(
      Number(lastAdded.props.x) + Number(lastAdded.props.width),
      3
    );

    // Swaps show the emerald inward arrow over the target stub.
    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryAllByTestId(/^plate-arrow-remove-/)).toHaveLength(0);
    expect(getAllByTestId('delta-add-arrow')).toHaveLength(1);
    expectVectorArrow(getByTestId('delta-add-arrow'), '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-shaft'), '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-head'), '#10B981');
    expectAddArrowGeometry(getByTestId, 'plate-rect-add-2');
    expect(collectText(getByTestId('barbell-svg'))).not.toMatch(/[←→]/);

    expect(getByTestId('sleeve-instruction')).toHaveTextContent(
      `${formatSlideOff([5, 10])}${DELTA_SUBLINE_SEPARATOR}${lowerFirst(
        formatKeepOnBar([20])
      )}`
    );
  });

  it('seats added plates flush and shifts removed plates right of their seated positions', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    const kept = getByTestId('plate-rect-keep-0');
    const added = getByTestId('plate-rect-add-1');
    const keptEnd = Number(kept.props.x) + Number(kept.props.width);
    expect(numericValue(added.props.x)).toBeCloseTo(keptEnd + PLATE_GAP, 2);
    expect(groupTranslateX(getByTestId('plate-group-add-1'))).toBe(0);

    const removePlan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20, 10],
    });
    await cleanup();
    const removal = await renderSleeve(removePlan, 'light', {
      reduceMotion: true,
    });
    const kept20 = removal.getByTestId('plate-rect-keep-0');
    const removed10 = removal.getByTestId('plate-rect-remove-1');
    const seatedRemovedX =
      Number(kept20.props.x) + Number(kept20.props.width);
    expect(numericValue(removed10.props.x)).toBeCloseTo(
      seatedRemovedX + PLATE_GAP,
      2
    );
    expect(
      groupTranslateX(removal.getByTestId('plate-group-remove-1'))
    ).toBeCloseTo(REMOVE_PLATE_OFFSET, 3);
  });

  it('removes the collar and seats plates 1px from the flange with 1.5px gaps', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 90,
      currentPlatesPerSideKg: [20, 15],
    });
    const screen = await renderSleeve(plan, 'light', { reduceMotion: true });

    expect(screen.queryByTestId('barbell-collar')).toBeNull();
    const flange = screen.getByTestId('barbell-flange');
    const flangeRight = Number(flange.props.x) + Number(flange.props.width);
    const innerPlate = screen.getByTestId('plate-rect-keep-0');
    const outerPlate = screen.getByTestId('plate-rect-keep-1');

    expect(Number(innerPlate.props.x)).toBeCloseTo(flangeRight + 1, 3);
    expect(
      Number(outerPlate.props.x) -
        (Number(innerPlate.props.x) + Number(innerPlate.props.width))
    ).toBeCloseTo(1.5, 3);
  });

  it('leaves exactly 20px of open sleeve past the outermost plate with a fixed 320x120 viewBox', async () => {
    const fourPlatePlan = solvePlateLoading({
      targetWeightKg: 160,
      currentPlatesPerSideKg: [25, 20, 15, 10],
      availablePlatesKg: [25, 20, 15, 10],
      mode: 'warmup',
    });
    const four = await renderSleeve(fourPlatePlan, 'light', {
      reduceMotion: true,
    });
    const sleeve = four.getByTestId('barbell-sleeve');
    const sleeveEnd = Number(sleeve.props.x) + Number(sleeve.props.width);
    const outermost = four.getByTestId('plate-rect-keep-3');
    const outermostEnd =
      numericValue(outermost.props.x) + Number(outermost.props.width);
    expect(sleeveEnd - outermostEnd).toBeCloseTo(20, 3);
    expect(four.getByTestId('barbell-svg').props.vbWidth).toBe(320);
    expect(four.getByTestId('barbell-svg').props.vbHeight).toBe(120);

    await cleanup();

    const fivePlatePlan = solvePlateLoading({
      targetWeightKg: 170,
      currentPlatesPerSideKg: [25, 20, 15, 10, 5],
      availablePlatesKg: [25, 20, 15, 10, 5],
      mode: 'warmup',
    });
    const five = await renderSleeve(fivePlatePlan, 'light', {
      reduceMotion: true,
    });
    const wideSleeve = five.getByTestId('barbell-sleeve');
    const wideSleeveEnd =
      Number(wideSleeve.props.x) + Number(wideSleeve.props.width);
    const wideOutermost = five.getByTestId('plate-rect-keep-4');
    const wideOutermostEnd =
      numericValue(wideOutermost.props.x) +
      Number(wideOutermost.props.width);
    // Sleeve grows with the stack, but the viewBox scale stays fixed at 320x120.
    expect(Number(wideSleeve.props.width)).toBeGreaterThan(
      Number(sleeve.props.width)
    );
    expect(wideSleeveEnd - wideOutermostEnd).toBeCloseTo(20, 3);
    expect(five.getByTestId('barbell-svg').props.vbWidth).toBe(320);
    expect(five.getByTestId('barbell-svg').props.vbHeight).toBe(120);
    expect(Number(five.getByTestId('plate-rect-keep-0').props.width)).toBe(24);
    expect(Number(five.getByTestId('plate-rect-keep-4').props.width)).toBe(24);
  });

  it('does not shrink or scale up the viewBox for lighter loads', async () => {
    const lightPlan = solvePlateLoading({ targetWeightKg: 70 });
    const light = await renderSleeve(lightPlan, 'dark', {
      reduceMotion: true,
    });
    expect(light.getByTestId('barbell-svg').props.vbWidth).toBe(320);
    expect(light.getByTestId('barbell-svg').props.vbHeight).toBe(120);
    expect(
      Number(light.getByTestId('plate-rect-add-0').props.width)
    ).toBe(24);
  });

  it('fits all seven plates in a 293-unit assembly with larger compact labels', async () => {
    const allSeven = [25, 20, 15, 10, 5, 2.5, 1.25];
    const plan = solvePlateLoading({
      targetWeightKg: 20 + 78.75 * 2,
      currentPlatesPerSideKg: allSeven,
      availablePlatesKg: allSeven,
      mode: 'warmup',
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    const shaft = getByTestId('barbell-shaft');
    const sleeve = getByTestId('barbell-sleeve');
    const assemblyWidth =
      Number(sleeve.props.x) +
      Number(sleeve.props.width) -
      Number(shaft.props.x);
    expect(assemblyWidth).toBeCloseTo(293, 3);

    const lastPlate = getByTestId('plate-rect-keep-6');
    expect(Number(lastPlate.props.width)).toBe(24);
    expect(Number(lastPlate.props.height)).toBe(56);
    expect(Number(lastPlate.props.y)).toBe(32);
    const sleeveEnd =
      Number(sleeve.props.x) + Number(sleeve.props.width);
    expect(
      sleeveEnd -
        (Number(lastPlate.props.x) + Number(lastPlate.props.width))
    ).toBeCloseTo(20, 3);

    expect(
      Number(getByTestId('plate-label-keep-5').props.font.fontSize)
    ).toBe(10.5);
    expect(textContent(getByTestId('plate-label-keep-5'))).toBe('2.5');
    expect(
      Number(getByTestId('plate-label-keep-6').props.font.fontSize)
    ).toBe(9);
    expect(textContent(getByTestId('plate-label-keep-6'))).toBe('1.25');
  });

  it('renders the nearest-achievable rounding note', async () => {
    const plan = solvePlateLoading({ targetWeightKg: 73 });
    const { getByTestId } = await renderSleeve(plan, 'dark', {
      reduceMotion: true,
    });

    expect(getByTestId('sleeve-note')).toHaveTextContent(
      formatRoundedWeightNote(72.5, 73)
    );
  });

  it('highlights all added warm-up plates with one emerald span bracket', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 35,
      currentPlatesPerSideKg: [],
      mode: 'warmup',
    });
    const { getByTestId, queryByTestId, queryAllByTestId } =
      await renderSleeve(plan, 'light', { reduceMotion: true });

    expect(queryByTestId('delta-badge-add')).toBeNull();
    expect(queryAllByTestId('delta-add-span')).toHaveLength(1);
    const span = getByTestId('delta-add-span');
    const firstAdded = getByTestId('plate-rect-add-0');
    const lastAdded = getByTestId('plate-rect-add-1');
    expect(Number(span.props.x1)).toBeCloseTo(
      Number(firstAdded.props.x),
      3
    );
    expect(Number(span.props.x2)).toBeCloseTo(
      Number(lastAdded.props.x) + Number(lastAdded.props.width),
      3
    );
    expect(queryByTestId('sleeve-instruction')).toBeNull();
    expect(queryAllByTestId(/^plate-badge-add-/)).toHaveLength(0);
    expect(queryAllByTestId(/^plate-halo-add-/)).toHaveLength(0);

    const label5 = getByTestId('plate-label-add-0');
    const label2_5 = getByTestId('plate-label-add-1');
    expect(textContent(label5)).toBe('5');
    expect(textContent(label2_5)).toBe('2.5');
    expect(numericValue(label5.props.opacity)).toBe(1);
    expect(numericValue(label2_5.props.opacity)).toBe(1);
  });

  it('draws one inward vector add arrow for warm-up Set 2 adding 5 + 2.5 kg', async () => {
    expect(DELTA_ARROW_STROKE_WIDTH).toBe(2.8);
    expect(DELTA_ARROW_Y).toBe(40);
    expect(DELTA_ARROW_ADD_COLOR).toBe('#10B981');
    expect(DELTA_ARROW_REMOVE_COLOR).toBe('#EF4444');

    const plan = solvePlateLoading({
      targetWeightKg: 35,
      currentPlatesPerSideKg: [],
      mode: 'warmup',
    });
    const { getByTestId, getAllByTestId, queryByTestId, queryAllByTestId } =
      await renderSleeve(plan, 'light', { reduceMotion: true });

    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(queryAllByTestId(/^delta-remove-arrow/)).toHaveLength(0);
    expect(getAllByTestId('delta-add-arrow')).toHaveLength(1);
    expect(getAllByTestId('delta-add-arrow-shaft')).toHaveLength(1);
    expect(getAllByTestId('delta-add-arrow-head')).toHaveLength(1);
    expect(queryAllByTestId(/^plate-arrow-/)).toHaveLength(0);

    const cue = getByTestId('delta-add-cue');
    expect(numericValue(cue.props.opacity)).toBe(1);
    expect(groupTranslateX(cue)).toBe(0);
    const arrow = getByTestId('delta-add-arrow');
    expect(collectText(arrow)).toBe('');
    expect(
      arrow.children.map((child) =>
        typeof child === 'string' ? child : child.props.testID
      )
    ).toEqual(['delta-add-arrow-shaft', 'delta-add-arrow-head']);
    expectVectorArrow(arrow, '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-shaft'), '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-head'), '#10B981');

    // Outer edge is the rendered outermost added plate (2.5 kg at add-1);
    // the arrow y=40 path and rounded bounds stay within the 20-unit stub.
    expectAddArrowGeometry(getByTestId, 'plate-rect-add-1');
    expect(collectText(getByTestId('barbell-svg'))).not.toMatch(/[←→]/);

    const label5 = getByTestId('plate-label-add-0');
    const label2_5 = getByTestId('plate-label-add-1');
    expect(textContent(label5)).toBe('5');
    expect(textContent(label2_5)).toBe('2.5');
    expect(numericValue(label5.props.opacity)).toBe(1);
    expect(numericValue(label2_5.props.opacity)).toBe(1);
  });

  it('anchors the add arrow at y=40 beside a full-height bumper plate', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [],
    });
    const { getByTestId, getAllByTestId, queryByTestId } =
      await renderSleeve(plan, 'light', { reduceMotion: true });

    // 60 kg = 20 kg bumper per side.
    const bumper = getByTestId('plate-rect-add-0');
    expect(Number(bumper.props.width)).toBe(BUMPER_PLATE_WIDTH);
    expect(Number(bumper.props.height)).toBe(BUMPER_PLATE_HEIGHT);
    expect(Number(bumper.props.y)).toBe(14);
    expect(textContent(getByTestId('plate-label-add-0'))).toBe('20');

    expect(queryByTestId('delta-remove-arrow')).toBeNull();
    expect(getAllByTestId('delta-add-arrow')).toHaveLength(1);
    expectVectorArrow(getByTestId('delta-add-arrow'), '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-shaft'), '#10B981');
    expectVectorArrow(getByTestId('delta-add-arrow-head'), '#10B981');
    expectAddArrowGeometry(getByTestId, 'plate-rect-add-0');

    const xOuter =
      Number(bumper.props.x) + Number(bumper.props.width);
    const shaft = getByTestId('delta-add-arrow-shaft');
    const head = getByTestId('delta-add-arrow-head');
    expect(shaft.props.d).toBe(`M ${xOuter + 17} 40 H ${xOuter + 3}`);
    expect(head.props.d).toBe(
      `M ${xOuter + 8.5} 34.5 L ${xOuter + 3} 40 L ${xOuter + 8.5} 45.5`
    );
  });

  it('draws one outward vector removal arrow with the dashed outline', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20, 10],
    });
    const { getByTestId, getAllByTestId, queryByTestId, queryAllByTestId } =
      await renderSleeve(plan, 'light', { reduceMotion: true });

    expect(queryByTestId('delta-add-arrow')).toBeNull();
    expect(queryByTestId('delta-add-cue')).toBeNull();
    expect(getAllByTestId('delta-remove-arrow')).toHaveLength(1);
    expect(getAllByTestId('delta-remove-arrow-shaft')).toHaveLength(1);
    expect(getAllByTestId('delta-remove-arrow-head')).toHaveLength(1);
    expect(queryAllByTestId(/^plate-arrow-remove-/)).toHaveLength(0);

    const arrow = getByTestId('delta-remove-arrow');
    expect(collectText(arrow)).toBe('');
    expect(
      arrow.children.map((child) =>
        typeof child === 'string' ? child : child.props.testID
      )
    ).toEqual(['delta-remove-arrow-shaft', 'delta-remove-arrow-head']);
    expectVectorArrow(arrow, '#EF4444');
    expectVectorArrow(getByTestId('delta-remove-arrow-shaft'), '#EF4444');
    expectVectorArrow(getByTestId('delta-remove-arrow-head'), '#EF4444');

    const removedPlate = getByTestId('plate-rect-remove-1');
    const shiftedOuter =
      Number(removedPlate.props.x) +
      Number(removedPlate.props.width) +
      REMOVE_PLATE_OFFSET;
    expect(groupTranslateX(getByTestId('plate-group-remove-1'))).toBeCloseTo(
      REMOVE_PLATE_OFFSET,
      3
    );
    expect(getByTestId('delta-remove-arrow-shaft').props.d).toBe(
      `M ${shiftedOuter + 3} 40 H ${shiftedOuter + 17}`
    );
    expect(getByTestId('delta-remove-arrow-head').props.d).toBe(
      `M ${shiftedOuter + 11.5} 34.5 L ${shiftedOuter + 17} 40 L ${
        shiftedOuter + 11.5
      } 45.5`
    );
    expectRemoveArrowGeometry(getByTestId, 'plate-rect-remove-1');
    expect(collectText(getByTestId('barbell-svg'))).not.toMatch(/[←→]/);

    const dashed = getByTestId('plate-outline-remove-1');
    expect([null, 'none']).toContain(dashed.props.fill);
    expect(resolvedColor(dashed.props.stroke)).toBe(processColor('#EF4444'));
    expect(Number(dashed.props.strokeWidth)).toBe(1.5);
    expect(dashed.props.strokeDasharray).toBeTruthy();
    expect(queryByTestId('plate-badge-remove-1')).toBeNull();
    expect(queryAllByTestId(/^plate-badge-(bg-)?remove-/)).toHaveLength(0);

    const removedRect = getByTestId('plate-rect-remove-1');
    expect(numericValue(removedRect.props.opacity)).toBeCloseTo(0.55, 2);
    const removedLabel = getByTestId('plate-label-remove-1');
    expect(textContent(removedLabel)).toBe(formatWeightKg(10));
    expect(numericValue(removedLabel.props.opacity)).toBe(1);
    const sleeve = getByTestId('barbell-sleeve');
    const sleeveEnd = Number(sleeve.props.x) + Number(sleeve.props.width);
    expect(sleeveEnd - shiftedOuter).toBeCloseTo(
      OPEN_SLEEVE_PROTRUSION,
      3
    );
  });

  it.each([
    ['70 kg to 60 kg', 60, [20, 5]],
    ['70 kg to 20 kg empty bar', 20, [20, 5]],
  ] as const)(
    'renders pure removal %s with shifted dashed plates, legible labels, and a centered outward arrow',
    async (_label, targetWeightKg, currentPlatesPerSideKg) => {
      const plan = solvePlateLoading({
        targetWeightKg,
        currentPlatesPerSideKg: [...currentPlatesPerSideKg],
      });
      const {
        getByTestId,
        queryByTestId,
        queryAllByTestId,
      } = await renderSleeve(plan, 'light', { reduceMotion: true });

      expect(queryByTestId('delta-add-arrow')).toBeNull();
      expect(getByTestId('delta-remove-arrow')).toBeTruthy();
      expect(queryByTestId('delta-add-cue')).toBeNull();
      expect(queryAllByTestId(/^plate-badge-(bg-)?remove-/)).toHaveLength(0);
      expect(queryAllByTestId(/^plate-arrow-remove-/)).toHaveLength(0);

      const sharedCount = plan.sharedPrefix.length;
      for (let index = 0; index < sharedCount; index += 1) {
        const rect = getByTestId(`plate-rect-keep-${index}`);
        expect(numericValue(rect.props.opacity)).toBe(1);
        expect(
          textContent(getByTestId(`plate-label-keep-${index}`))
        ).toBe(formatWeightKg(plan.currentPlatesPerSideKg[index]));
      }

      for (
        let index = sharedCount;
        index < plan.currentPlatesPerSideKg.length;
        index += 1
      ) {
        const rect = getByTestId(`plate-rect-remove-${index}`);
        expect(numericValue(rect.props.opacity)).toBeCloseTo(0.55, 2);
        expect(
          groupTranslateX(getByTestId(`plate-group-remove-${index}`))
        ).toBeCloseTo(REMOVE_PLATE_OFFSET, 3);
        const label = getByTestId(`plate-label-remove-${index}`);
        expect(textContent(label)).toBe(
          formatWeightKg(plan.currentPlatesPerSideKg[index])
        );
        expect(numericValue(label.props.opacity)).toBe(1);
        const outline = getByTestId(`plate-outline-remove-${index}`);
        expect(Number(outline.props.strokeWidth)).toBe(1.5);
        expect(resolvedColor(outline.props.stroke)).toBe(
          processColor('#EF4444')
        );
      }
      expect(
        queryAllByTestId(/^plate-rect-remove-/)
      ).toHaveLength(
        plan.currentPlatesPerSideKg.length - sharedCount
      );

      const outermostRemovedIndex =
        plan.currentPlatesPerSideKg.length - 1;
      const outermostRemoved = getByTestId(
        `plate-rect-remove-${outermostRemovedIndex}`
      );
      const shiftedOuter =
        Number(outermostRemoved.props.x) +
        Number(outermostRemoved.props.width) +
        REMOVE_PLATE_OFFSET;
      const sleeve = getByTestId('barbell-sleeve');
      const sleeveEnd =
        Number(sleeve.props.x) + Number(sleeve.props.width);
      expect(sleeveEnd - shiftedOuter).toBeCloseTo(20, 3);
      expect(getByTestId('delta-remove-arrow-shaft').props.d).toBe(
        `M ${shiftedOuter + 3} 40 H ${shiftedOuter + 17}`
      );
      expect(getByTestId('delta-remove-arrow-head').props.d).toBe(
        `M ${shiftedOuter + 11.5} 34.5 L ${shiftedOuter + 17} 40 L ${
          shiftedOuter + 11.5
        } 45.5`
      );

      expect(queryByTestId('delta-badge-remove')).toBeNull();
      expect(queryByTestId('delta-badge-add')).toBeNull();
      expect(queryByTestId('delta-add-span')).toBeNull();
      expect(getByTestId('sleeve-instruction').props.children).toBe(
        buildDeltaSubline(plan)
      );
    }
  );

  it('omits both delta arrows for unchanged loaded and empty bars', async () => {
    const loadedPlan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20, 5],
      mode: 'workset',
    });
    const loaded = await renderSleeve(loadedPlan, 'light', {
      reduceMotion: true,
    });
    expect(loaded.queryByTestId('delta-add-cue')).toBeNull();
    expect(loaded.queryByTestId('delta-add-arrow')).toBeNull();
    expect(loaded.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(
      loaded.queryAllByTestId(/^delta-(add|remove)-arrow/)
    ).toHaveLength(0);
    expect(loaded.queryByTestId('delta-badge-add')).toBeNull();
    expect(loaded.queryByTestId('delta-badge-remove')).toBeNull();
    expect(loaded.queryByTestId('delta-add-span')).toBeNull();
    await cleanup();

    const emptyPlan = solvePlateLoading({
      targetWeightKg: 20,
      currentPlatesPerSideKg: [],
    });
    const empty = await renderSleeve(emptyPlan, 'light', {
      reduceMotion: true,
    });
    expect(empty.queryByTestId('delta-add-cue')).toBeNull();
    expect(empty.queryByTestId('delta-add-arrow')).toBeNull();
    expect(empty.queryByTestId('delta-remove-arrow')).toBeNull();
    expect(empty.queryByTestId('delta-add-span')).toBeNull();
    expect(
      empty.queryAllByTestId(/^delta-(add|remove)-arrow/)
    ).toHaveLength(0);
  });

  it.each(['light', 'dark'] as const)(
    'renders theme-independent add and remove arrow colors in %s theme',
    async (theme) => {
      const addPlan = solvePlateLoading({
        targetWeightKg: 35,
        currentPlatesPerSideKg: [],
        mode: 'warmup',
      });
      const add = await renderSleeve(addPlan, theme, { reduceMotion: true });
      expectVectorArrow(add.getByTestId('delta-add-arrow'), '#10B981');
      expectVectorArrow(add.getByTestId('delta-add-arrow-shaft'), '#10B981');
      expectVectorArrow(add.getByTestId('delta-add-arrow-head'), '#10B981');
      await cleanup();

      const removePlan = solvePlateLoading({
        targetWeightKg: 60,
        currentPlatesPerSideKg: [20, 10],
      });
      const remove = await renderSleeve(removePlan, theme, {
        reduceMotion: true,
      });
      expectVectorArrow(remove.getByTestId('delta-remove-arrow'), '#EF4444');
      expectVectorArrow(
        remove.getByTestId('delta-remove-arrow-shaft'),
        '#EF4444'
      );
      expectVectorArrow(
        remove.getByTestId('delta-remove-arrow-head'),
        '#EF4444'
      );
    }
  );

  it('shows a quiet secondary line only when it adds new information', async () => {
    const partialAdd = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });
    expect(buildDeltaSubline(partialAdd)).toBe(formatKeepOnBar([20]));

    const swap = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });
    expect(buildDeltaSubline(swap)).toBe(
      `${formatSlideOff([5, 10])}${DELTA_SUBLINE_SEPARATOR}${lowerFirst(
        formatKeepOnBar([20])
      )}`
    );

    const swapWithoutKept = solvePlateLoading({
      targetWeightKg: 50,
      currentPlatesPerSideKg: [5, 2.5],
      mode: 'warmup',
    });
    expect(buildDeltaSubline(swapWithoutKept)).toBe(
      formatSlideOff([2.5, 5])
    );

    const pureRemovalWithKept = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20, 5],
    });
    expect(buildDeltaSubline(pureRemovalWithKept)).toBe(formatKeepOnBar([20]));

    const singleRemovalToEmpty = solvePlateLoading({
      targetWeightKg: 20,
      currentPlatesPerSideKg: [20],
    });
    expect(buildDeltaSubline(singleRemovalToEmpty)).toBeNull();

    const singleRemovalSwapWithKept = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20, 10],
    });
    expect(buildDeltaSubline(singleRemovalSwapWithKept)).toBe(
      formatKeepOnBar([20])
    );

    const singleRemovalSwapWithoutKept = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [15],
    });
    expect(buildDeltaSubline(singleRemovalSwapWithoutKept)).toBeNull();

    const pureRemovalToEmpty = solvePlateLoading({
      targetWeightKg: 20,
      currentPlatesPerSideKg: [20, 5],
    });
    expect(buildDeltaSubline(pureRemovalToEmpty)).toBe(
      formatSlideOff([5, 20])
    );

    const emptyUnchanged = solvePlateLoading({
      targetWeightKg: 20,
      currentPlatesPerSideKg: [],
    });
    expect(buildDeltaSubline(emptyUnchanged)).toBeNull();
    const screen = await renderSleeve(emptyUnchanged, 'light', {
      reduceMotion: true,
    });
    expect(screen.queryByTestId('delta-badge-add')).toBeNull();
    expect(screen.queryByTestId('delta-badge-remove')).toBeNull();
    expect(screen.queryByTestId('delta-add-span')).toBeNull();
    expect(screen.queryByTestId('sleeve-instruction')).toBeNull();
  });

  it('can suppress the helper line while keeping the new-plate span and arrow', async () => {
    const partialAdd = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });
    const screen = await renderSleeve(partialAdd, 'light', {
      reduceMotion: true,
      showSubline: false,
    });
    expect(screen.getByTestId('delta-add-span')).toBeTruthy();
    expect(screen.queryByTestId('delta-badge-add')).toBeNull();
    expect(screen.getByTestId('delta-add-arrow')).toBeTruthy();
    expect(screen.queryByTestId('sleeve-instruction')).toBeNull();
  });

  it('animates plate slides for 320ms easeOutExpo then an 80ms spring settle', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });
    const timingSpy = jest
      .spyOn(Animated, 'timing')
      .mockImplementation((value, config) => {
        return {
          start: (callback?: (result: { finished: boolean }) => void) => {
            (value as Animated.Value).setValue(Number(config.toValue));
            callback?.({ finished: true });
          },
          stop: jest.fn(),
          reset: jest.fn(),
        } as unknown as Animated.CompositeAnimation;
      });

    const screen = await renderSleeve(plan, 'light', { reduceMotion: false });

    expect(PLATE_SLIDE_DURATION_MS).toBe(320);
    expect(PLATE_SETTLE_DURATION_MS).toBe(80);
    expect(PLATE_SLIDE_EASE_BEZIER).toEqual([0.16, 1, 0.3, 1]);
    expect(screen.queryByTestId('barbell-collar')).toBeNull();

    expect(timingSpy).toHaveBeenCalledTimes(2);
    const [slideConfig, settleConfig] = timingSpy.mock.calls.map(
      ([, config]) => config
    );
    expect(slideConfig).toMatchObject({
      duration: 320,
      easing: PLATE_SLIDE_EASING,
      useNativeDriver: false,
    });
    expect(settleConfig).toMatchObject({
      duration: 80,
      easing: PLATE_SETTLE_EASING,
      useNativeDriver: false,
    });
  });

  it('slides added plate groups together from the right while labels stay visible', async () => {
    jest.spyOn(Animated, 'timing').mockImplementation(() => {
      return {
        start: () => {},
        stop: jest.fn(),
        reset: jest.fn(),
      } as unknown as Animated.CompositeAnimation;
    });
    const plan = solvePlateLoading({
      targetWeightKg: 35,
      currentPlatesPerSideKg: [],
      mode: 'warmup',
    });
    const screen = await renderSleeve(plan, 'light', { reduceMotion: false });

    const slideOffset =
      groupTranslateX(screen.getByTestId('plate-group-add-0'));
    expect(slideOffset).toBeGreaterThanOrEqual(28);
    expect(slideOffset).toBeLessThanOrEqual(36);
    expect(slideOffset).toBe(ADD_PLATE_SLIDE_DISTANCE + PLATE_SETTLE_OVERSHOOT);
    expect(groupTranslateX(screen.getByTestId('plate-group-add-1'))).toBe(
      slideOffset
    );

    // Seated geometry is fixed in the group; only the shared slide animation
    // moves the plate, sheen, highlights, and label together.
    const added = screen.getByTestId('plate-rect-add-0');
    const label5 = screen.getByTestId('plate-label-add-0');
    const label2_5 = screen.getByTestId('plate-label-add-1');
    expect(textContent(label5)).toBe('5');
    expect(textContent(label2_5)).toBe('2.5');
    expect(numericValue(label5.props.opacity)).toBe(1);
    expect(numericValue(label2_5.props.opacity)).toBe(1);
    expect(Number(added.props.x)).toBeLessThan(200);
    expect(numericValue(screen.getByTestId('delta-add-cue').props.opacity)).toBe(
      0
    );
  });

  it('skips animations when reduced motion is requested by prop', async () => {
    const plan = solvePlateLoading({ targetWeightKg: 70 });
    const timingSpy = jest.spyOn(Animated, 'timing');

    const screen = await renderSleeve(plan, 'light', { reduceMotion: true });

    expect(timingSpy).not.toHaveBeenCalled();
    expect(groupTranslateX(screen.getByTestId('plate-group-add-0'))).toBe(0);
    expect(textContent(screen.getByTestId('plate-label-add-0'))).toBe('20');
    expect(numericValue(screen.getByTestId('plate-label-add-0').props.opacity)).toBe(
      1
    );
    expect(numericValue(screen.getByTestId('delta-add-cue').props.opacity)).toBe(
      1
    );
  });

  it('respects the system reduce-motion preference', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    const timingSpy = jest.spyOn(Animated, 'timing');
    const plan = solvePlateLoading({ targetWeightKg: 70 });

    await renderSleeve(plan, 'dark');

    await waitFor(() => {
      expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalled();
    });
    expect(timingSpy).not.toHaveBeenCalled();
  });
});
