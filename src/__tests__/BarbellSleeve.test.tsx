import React from 'react';
import {
  AccessibilityInfo,
  Animated,
  processColor,
} from 'react-native';
import { cleanup, render, waitFor } from '@testing-library/react-native';
import {
  ADD_PLATE_OFFSET,
  BarbellSleeve,
  BUMPER_PLATE_HEIGHT,
  BUMPER_PLATE_WIDTH,
  COMPACT_PLATE_HEIGHT,
  COMPACT_PLATE_CORNER_RADIUS,
  COMPACT_PLATE_WIDTH,
  OPEN_SLEEVE_PROTRUSION,
  PLATE_CORNER_RADIUS,
  PLATE_GAP,
  PLATE_IDENTITIES,
  PLATE_OUTLINE_WIDTH,
  PLATE_SETTLE_DURATION_MS,
  PLATE_SETTLE_EASING,
  PLATE_SLIDE_DURATION_MS,
  PLATE_SLIDE_EASE_BEZIER,
  PLATE_SLIDE_EASING,
  REMOVE_PLATE_OFFSET,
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
  props: { reduceMotion?: boolean } = {}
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

describe('BarbellSleeve', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('renders explicit per-side delta instruction and redundant badges', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    expect(getByTestId('sleeve-instruction')).toHaveTextContent(
      '+ 5 kg per side (keep the 20 kg on the bar)'
    );
    expect(getByTestId('delta-badge-add')).toHaveTextContent(
      '+ 5 kg per side'
    );
    expect(textContent(getByTestId('plate-badge-add-1'))).toBe('+ 5');
    expect(textContent(getByTestId('plate-arrow-add-1'))).toBe('←');
  });

  it('renders removal instruction with minus indicators', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20, 10],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    expect(getByTestId('sleeve-instruction')).toHaveTextContent(
      '- 10 kg per side'
    );
    expect(getByTestId('delta-badge-remove')).toHaveTextContent(
      '- 10 kg per side'
    );
    expect(textContent(getByTestId('plate-badge-remove-1'))).toBe('− 10');
    expect(textContent(getByTestId('plate-arrow-remove-1'))).toBe('→');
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
    expect([5, 2.5, 1.25].map(computePlateWidth)).toEqual(
      [5, 2.5, 1.25].map(() => COMPACT_PLATE_WIDTH)
    );
    expect([25, 20, 15, 10].map(computePlateHeight)).toEqual(
      [25, 20, 15, 10].map(() => BUMPER_PLATE_HEIGHT)
    );
    expect([5, 2.5, 1.25].map(computePlateHeight)).toEqual(
      [5, 2.5, 1.25].map(() => COMPACT_PLATE_HEIGHT)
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
    }
    expect(Number(bumperLabel.props.font.fontSize)).toBe(13.5);
    expect(Number(compactLabel.props.font.fontSize)).toBe(9);
    expect(getPlateLabelFontSize(25)).toBe(13.5);
    expect(getPlateLabelFontSize(5)).toBe(13.5);
    expect(getPlateLabelFontSize(2.5)).toBe(10.5);
    expect(getPlateLabelFontSize(1.25)).toBe(9);
  });

  it.each([
    ['light', '25', '#C53B3B', '#FFFFFF', '#7F1D1D'],
    ['light', '20', '#2563EB', '#FFFFFF', '#1E40AF'],
    ['light', '15', '#EAB308', '#12161A', '#A16207'],
    ['light', '10', '#2E7D5A', '#FFFFFF', '#1B5139'],
    ['light', '5', '#F4F6F8', '#12161A', '#94A3B8'],
    ['light', '2.5', '#334155', '#F8FAFC', '#1E293B'],
    ['light', '1.25', '#CBD5E1', '#12161A', '#64748B'],
    ['dark', '25', '#C53B3B', '#FFFFFF', '#E06C6C'],
    ['dark', '20', '#2563EB', '#FFFFFF', '#93C5FD'],
    ['dark', '15', '#EAB308', '#12161A', '#FDE047'],
    ['dark', '10', '#2E7D5A', '#FFFFFF', '#52A681'],
    ['dark', '5', '#F4F6F8', '#12161A', '#CBD5E1'],
    ['dark', '2.5', '#334155', '#F8FAFC', '#94A3B8'],
    ['dark', '1.25', '#CBD5E1', '#12161A', '#94A3B8'],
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

  it('decouples delta states from weight fill colors', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    // Kept 20 kg remains blue, removed 10 kg remains green, added 5 kg remains white.
    expect(resolvedColor(getByTestId('plate-rect-keep-0').props.fill)).toBe(
      processColor('#2563EB')
    );
    expect(resolvedColor(getByTestId('plate-rect-remove-1').props.fill)).toBe(
      processColor('#2E7D5A')
    );
    expect(resolvedColor(getByTestId('plate-rect-add-1').props.fill)).toBe(
      processColor('#F4F6F8')
    );
    expect(resolvedColor(getByTestId('plate-rect-add-2').props.fill)).toBe(
      processColor('#334155')
    );

    // Kept and added plates are full opacity; removed plates are ~55%.
    expect(numericValue(getByTestId('plate-rect-keep-0').props.opacity)).toBe(
      1
    );
    expect(numericValue(getByTestId('plate-rect-add-1').props.opacity)).toBe(
      1
    );
    expect(
      numericValue(getByTestId('plate-rect-remove-1').props.opacity)
    ).toBeCloseTo(0.55, 1);

    const halo = getByTestId('plate-halo-add-1');
    expect([null, 'none']).toContain(halo.props.fill);
    expect(resolvedColor(halo.props.stroke)).toBe(processColor('#10B981'));
    expect(Number(halo.props.strokeWidth)).toBe(2);

    const dashed = getByTestId('plate-outline-remove-1');
    expect([null, 'none']).toContain(dashed.props.fill);
    expect(resolvedColor(dashed.props.stroke)).toBe(processColor('#EF4444'));
    expect(Number(dashed.props.strokeWidth)).toBe(1.5);
    expect(dashed.props.strokeDasharray).toBeTruthy();
  });

  it('offsets added and removed plates slightly right of their seated positions', async () => {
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
    expect(numericValue(added.props.x)).toBeCloseTo(
      keptEnd + PLATE_GAP + ADD_PLATE_OFFSET,
      2
    );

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
      seatedRemovedX + PLATE_GAP + REMOVE_PLATE_OFFSET,
      2
    );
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
      'Loading 72.5 kg instead of 73 kg (nearest available)'
    );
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

  it('skips animations when reduced motion is requested by prop', async () => {
    const plan = solvePlateLoading({ targetWeightKg: 70 });
    const timingSpy = jest.spyOn(Animated, 'timing');

    await renderSleeve(plan, 'light', { reduceMotion: true });

    expect(timingSpy).not.toHaveBeenCalled();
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
