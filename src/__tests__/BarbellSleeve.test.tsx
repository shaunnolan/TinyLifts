import React from 'react';
import {
  AccessibilityInfo,
  Animated,
  processColor,
  StyleSheet,
} from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import {
  BarbellSleeve,
  COLLAR_SETTLE_DURATION_MS,
  COLLAR_SETTLE_EASING,
  PLATE_OUTLINE_WIDTH,
  PLATE_SLIDE_DURATION_MS,
  PLATE_SLIDE_EASE_BEZIER,
  PLATE_SLIDE_EASING,
  computePlateWidth,
} from '../components/BarbellSleeve';
import { solvePlateLoading } from '../solver/plateSolver';
import { ThemeProvider } from '../theme/ThemeProvider';
import { typography } from '../theme/tokens';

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

interface JsonNode {
  props?: Record<string, any>;
  children?: unknown;
}

function collectNodesByFill(
  tree: unknown,
  expectedFill: ReturnType<typeof processColor>
): JsonNode[] {
  const matches: JsonNode[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node || typeof node !== 'object') {
      return;
    }
    const element = node as JsonNode;
    if (
      element.props &&
      resolvedColor(element.props.fill) === expectedFill
    ) {
      matches.push(element);
    }
    if (element.children !== undefined) {
      visit(element.children);
    }
  };
  visit(tree);
  return matches;
}

describe('BarbellSleeve', () => {
  afterEach(() => {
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
    expect(getByTestId('plate-badge-add-1').props.children.props.children).toBe(
      '+'
    );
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
    expect(
      getByTestId('plate-badge-remove-1').props.children.props.children
    ).toBe('-');
  });

  it('renders proportional plate widths with heavier plates thicker', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    const keep20Width = Number(getByTestId('plate-rect-keep-0').props.width);
    const remove10Width = Number(
      getByTestId('plate-rect-remove-1').props.width
    );
    const remove5Width = Number(
      getByTestId('plate-rect-remove-2').props.width
    );
    const add5Width = Number(getByTestId('plate-rect-add-1').props.width);
    const add2_5Width = Number(getByTestId('plate-rect-add-2').props.width);

    expect(computePlateWidth(20)).toBeGreaterThan(computePlateWidth(10));
    expect(computePlateWidth(10)).toBeGreaterThan(computePlateWidth(5));
    expect(computePlateWidth(5)).toBeGreaterThan(computePlateWidth(2.5));
    expect(keep20Width).toBeGreaterThan(remove10Width);
    expect(remove10Width).toBeGreaterThan(remove5Width);
    expect(add5Width).toBeGreaterThan(add2_5Width);
  });

  it('renders weight labels with caption typography and tabular numerals', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });
    const { getByTestId } = await renderSleeve(plan, 'light', {
      reduceMotion: true,
    });

    const keptLabel = getByTestId('plate-label-keep-0');
    const addedLabel = getByTestId('plate-label-add-1');
    expect(keptLabel).toHaveTextContent('20');
    expect(addedLabel).toHaveTextContent('5');

    const style = StyleSheet.flatten(addedLabel.props.style);
    expect(style.fontFamily).toBe(typography.caption.fontFamily);
    expect(style.fontSize).toBe(typography.caption.fontSize);
    expect(style.fontVariant).toEqual(['tabular-nums']);
  });

  it.each([
    ['light', '#12161A'],
    ['dark', '#F8FAFC'],
  ] as const)(
    'uses contrasting 1-1.5px outlines in %s theme',
    async (theme, expectedOutline) => {
      const plan = solvePlateLoading({
        targetWeightKg: 75,
        currentPlatesPerSideKg: [20, 10, 5],
      });
      const { getByTestId } = await renderSleeve(plan, theme, {
        reduceMotion: true,
      });

      for (const testId of [
        'plate-rect-keep-0',
        'plate-rect-add-1',
        'plate-rect-remove-1',
        'barbell-collar',
      ]) {
        const plate = getByTestId(testId);
        const stroke =
          typeof plate.props.stroke === 'object' && plate.props.stroke !== null
            ? plate.props.stroke.payload
            : plate.props.stroke;
        expect(stroke).toBe(processColor(expectedOutline));
        expect(Number(plate.props.strokeWidth)).toBe(PLATE_OUTLINE_WIDTH);
        expect(Number(plate.props.strokeWidth)).toBeGreaterThanOrEqual(1);
        expect(Number(plate.props.strokeWidth)).toBeLessThanOrEqual(1.5);
      }
    }
  );

  it.each([
    ['light', '#94A3B8', '#64748B'],
    ['dark', '#475569', '#94A3B8'],
  ] as const)(
    'renders a single distinct collar lock with a bar-steel shoulder flange in %s theme',
    async (theme, barColor, collarColor) => {
      const plan = solvePlateLoading({
        targetWeightKg: 75,
        currentPlatesPerSideKg: [20, 10, 5],
      });
      const screen = await renderSleeve(plan, theme, {
        reduceMotion: true,
      });

      const shaft = screen.getByTestId('barbell-shaft');
      const flange = screen.getByTestId('barbell-flange');
      const collar = screen.getByTestId('barbell-collar');

      expect(resolvedColor(shaft.props.fill)).toBe(processColor(barColor));
      expect(resolvedColor(flange.props.fill)).toBe(processColor(barColor));
      expect(resolvedColor(collar.props.fill)).toBe(processColor(collarColor));
      expect(resolvedColor(flange.props.fill)).not.toBe(
        resolvedColor(collar.props.fill)
      );

      const collarNodes = collectNodesByFill(
        screen.toJSON(),
        processColor(collarColor)
      );
      expect(collarNodes).toHaveLength(1);
      expect(collarNodes[0].props?.testID).toBe('barbell-collar');
    }
  );

  it('renders the nearest-achievable rounding note', async () => {
    const plan = solvePlateLoading({ targetWeightKg: 73 });
    const { getByTestId } = await renderSleeve(plan, 'dark', {
      reduceMotion: true,
    });

    expect(getByTestId('sleeve-note')).toHaveTextContent(
      'Loading 72.5 kg instead of 73 kg (nearest available)'
    );
  });

  it('animates plate slides for 320ms easeOutExpo then an 80ms collar settle', async () => {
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

    await renderSleeve(plan, 'light', { reduceMotion: false });

    expect(PLATE_SLIDE_DURATION_MS).toBe(320);
    expect(COLLAR_SETTLE_DURATION_MS).toBe(80);
    expect(PLATE_SLIDE_EASE_BEZIER).toEqual([0.16, 1, 0.3, 1]);

    expect(timingSpy).toHaveBeenCalledTimes(2);
    const [slideConfig, collarConfig] = timingSpy.mock.calls.map(
      ([, config]) => config
    );
    expect(slideConfig).toMatchObject({
      duration: 320,
      easing: PLATE_SLIDE_EASING,
      useNativeDriver: false,
    });
    expect(collarConfig).toMatchObject({
      duration: 80,
      easing: COLLAR_SETTLE_EASING,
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
