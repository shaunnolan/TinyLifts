import React from 'react';
import {
  AccessibilityInfo,
  Animated,
  processColor,
  StyleSheet,
} from 'react-native';
import { cleanup, render, waitFor } from '@testing-library/react-native';
import {
  ADD_PLATE_OFFSET,
  BarbellSleeve,
  BUMPER_PLATE_HEIGHT,
  COMPACT_PLATE_HEIGHT,
  PLATE_CORNER_RADIUS,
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
  getPlateIdentity,
} from '../components/BarbellSleeve';
import { solvePlateLoading } from '../solver/plateSolver';
import { ThemeProvider } from '../theme/ThemeProvider';
import { fontFamilies, typography } from '../theme/tokens';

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

  it('renders two-tier bumper and compact plate sizing with crisp corners', async () => {
    const plan = solvePlateLoading({ targetWeightKg: 115 });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    // 47.5 kg per side solves to 20 + 20 + 5 + 2.5 kg.
    const bumper20A = getByTestId('plate-rect-add-0');
    const bumper20B = getByTestId('plate-rect-add-1');
    const compact5 = getByTestId('plate-rect-add-2');
    const compact2_5 = getByTestId('plate-rect-add-3');

    expect([25, 20, 15, 10].map(computePlateWidth)).toEqual([27, 27, 27, 27]);
    expect([25, 20, 15, 10].map(computePlateHeight)).toEqual(
      [25, 20, 15, 10].map(() => BUMPER_PLATE_HEIGHT)
    );
    expect([5, 2.5, 1.25].map(computePlateHeight)).toEqual(
      [5, 2.5, 1.25].map(() => COMPACT_PLATE_HEIGHT)
    );
    expect(BUMPER_PLATE_HEIGHT).toBeGreaterThanOrEqual(56);
    expect(BUMPER_PLATE_HEIGHT).toBeLessThanOrEqual(60);
    expect(COMPACT_PLATE_HEIGHT).toBeGreaterThanOrEqual(36);
    expect(COMPACT_PLATE_HEIGHT).toBeLessThanOrEqual(38);

    expect(Number(bumper20A.props.height)).toBe(BUMPER_PLATE_HEIGHT);
    expect(Number(bumper20B.props.height)).toBe(BUMPER_PLATE_HEIGHT);
    expect(Number(compact5.props.height)).toBe(COMPACT_PLATE_HEIGHT);
    expect(Number(compact2_5.props.height)).toBe(COMPACT_PLATE_HEIGHT);
    expect(Number(bumper20A.props.width)).toBeGreaterThanOrEqual(26);
    expect(Number(bumper20A.props.width)).toBeLessThanOrEqual(28);
    expect(computePlateWidth(1.25)).toBeGreaterThanOrEqual(26);

    for (const plate of [bumper20A, bumper20B, compact5, compact2_5]) {
      expect(Number(plate.props.rx)).toBeGreaterThanOrEqual(2);
      expect(Number(plate.props.rx)).toBeLessThanOrEqual(3);
      expect(Number(plate.props.y) + Number(plate.props.height) / 2).toBe(44);
    }
    expect(PLATE_CORNER_RADIUS).toBeGreaterThanOrEqual(2);
    expect(PLATE_CORNER_RADIUS).toBeLessThanOrEqual(3);
  });

  it('uses bold 10-11px tabular labels that fit compact plates', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 62.5,
      currentPlatesPerSideKg: [],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    // 21.25 kg per side solves to 20 + 1.25 kg.
    const compactLabel = getByTestId('plate-label-add-1');
    expect(compactLabel).toHaveTextContent('1.25');
    expect(compactLabel.props.numberOfLines).toBe(1);
    const compactStyle = StyleSheet.flatten(compactLabel.props.style);
    expect(compactStyle.fontFamily).toBe(fontFamilies.bold);
    expect(compactStyle.fontWeight).toBe('700');
    expect(compactStyle.fontSize).toBeGreaterThanOrEqual(10);
    expect(compactStyle.fontSize).toBeLessThanOrEqual(11);
    expect(compactStyle.fontVariant).toEqual(['tabular-nums']);

    const bumperLabel = getByTestId('plate-label-add-0');
    expect(bumperLabel).toHaveTextContent('20');
    const bumperStyle = StyleSheet.flatten(bumperLabel.props.style);
    expect(bumperStyle.fontFamily).toBe(fontFamilies.bold);
    expect(bumperStyle.fontSize).toBe(typography.caption.fontSize);
    expect(bumperStyle.fontVariant).toEqual(['tabular-nums']);
  });

  it.each([
    ['light', '25', '#C53B3B', '#FFFFFF', '#7F1D1D', 1],
    ['light', '20', '#2563EB', '#FFFFFF', '#1E40AF', 1],
    ['light', '15', '#EAB308', '#12161A', '#A16207', 1],
    ['light', '10', '#2E7D5A', '#FFFFFF', '#1B5139', 1],
    ['light', '5', '#F4F6F8', '#12161A', '#64748B', 1.5],
    ['light', '2.5', '#334155', '#F8FAFC', '#1E293B', 1],
    ['light', '1.25', '#CBD5E1', '#12161A', '#64748B', 1],
    ['dark', '25', '#C53B3B', '#FFFFFF', '#E06C6C', 1.5],
    ['dark', '20', '#2563EB', '#FFFFFF', '#93C5FD', 1.5],
    ['dark', '15', '#EAB308', '#12161A', '#FDE047', 1],
    ['dark', '10', '#2E7D5A', '#FFFFFF', '#52A681', 1.5],
    ['dark', '5', '#F4F6F8', '#12161A', '#CBD5E1', 1],
    ['dark', '2.5', '#334155', '#F8FAFC', '#94A3B8', 1.5],
    ['dark', '1.25', '#CBD5E1', '#12161A', '#94A3B8', 1],
  ] as const)(
    'renders %s theme %s kg plate with fixed identity fill, ink, and stroke',
    async (theme, weight, fill, text, stroke, strokeWidth) => {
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
      expect(Number(plate.props.strokeWidth)).toBe(strokeWidth);
      expect(StyleSheet.flatten(label.props.style).color).toBe(text);
      expect(getPlateIdentity(weightKg)).toBe(PLATE_IDENTITIES[weight]);
      expect(PLATE_OUTLINE_WIDTH).toBe(1);
    }
  );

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

    // The 20 kg kept plate sits flush against the flange, while the incoming
    // 5 kg plate is shifted right by the addition offset.
    const kept = getByTestId('plate-rect-keep-0');
    const added = getByTestId('plate-rect-add-1');
    const keptEnd = Number(kept.props.x) + Number(kept.props.width);
    expect(numericValue(added.props.x)).toBeCloseTo(
      keptEnd + ADD_PLATE_OFFSET,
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
      seatedRemovedX + REMOVE_PLATE_OFFSET,
      2
    );
  });

  it('removes the collar and seats kept plates flush against flange and each other', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 90,
      currentPlatesPerSideKg: [20, 15],
    });
    const screen = await renderSleeve(plan, 'light', { reduceMotion: true });

    expect(screen.queryByTestId('barbell-collar')).toBeNull();
    const shaft = screen.getByTestId('barbell-shaft');
    const flange = screen.getByTestId('barbell-flange');
    const sleeve = screen.getByTestId('barbell-sleeve');
    const innerPlate = screen.getByTestId('plate-rect-keep-0');
    const outerPlate = screen.getByTestId('plate-rect-keep-1');

    expect(Number(shaft.props.rx)).toBe(0);
    const flangeWidth = Number(flange.props.width);
    const flangeHeight = Number(flange.props.height);
    const sleeveHeight = Number(sleeve.props.height);
    const sleeveHeightRatio =
      sleeveHeight / Number(shaft.props.height);
    expect(flangeWidth).toBeGreaterThanOrEqual(8);
    expect(flangeWidth).toBeLessThanOrEqual(10);
    expect(flangeHeight).toBeGreaterThan(sleeveHeight);
    expect(flangeHeight).toBeLessThan(COMPACT_PLATE_HEIGHT);
    expect(Number(flange.props.rx)).toBeGreaterThanOrEqual(1);
    expect(Number(flange.props.rx)).toBeLessThanOrEqual(2);
    expect(Number(sleeve.props.rx)).toBeLessThanOrEqual(1);
    expect(sleeveHeightRatio).toBeLessThan(2);

    const flangeRight = Number(flange.props.x) + flangeWidth;
    expect(Number(sleeve.props.x)).toBeCloseTo(flangeRight, 3);
    expect(Number(innerPlate.props.x)).toBeCloseTo(flangeRight, 3);
    expect(
      Number(outerPlate.props.x) -
        (Number(innerPlate.props.x) + Number(innerPlate.props.width))
    ).toBeLessThanOrEqual(1);
  });

  it('leaves 12-18px of open sleeve past the outermost plate and scales wider stacks', async () => {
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
    const stub = sleeveEnd - outermostEnd;
    expect(stub).toBeGreaterThanOrEqual(12);
    expect(stub).toBeLessThanOrEqual(18);
    expect(Number(sleeve.props.width)).toBeGreaterThanOrEqual(124);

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
    expect(Number(wideSleeve.props.width)).toBeGreaterThan(
      Number(sleeve.props.width)
    );
    expect(wideOutermostEnd).toBeLessThanOrEqual(wideSleeveEnd - 12);
    // Plate world widths stay full-size; the viewBox scales the whole diagram.
    expect(Number(five.getByTestId('plate-rect-keep-0').props.width)).toBe(27);
    expect(Number(five.getByTestId('plate-rect-keep-4').props.width)).toBe(26);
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
