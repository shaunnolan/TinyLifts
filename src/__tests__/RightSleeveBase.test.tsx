import React from 'react';
import { Animated, processColor } from 'react-native';
import { cleanup, render } from '@testing-library/react-native';
import {
  formatBarbellSleeveAccessibilityLabel,
  formatEmptyBarSleeveAccessibilityLabel,
} from '../copy/format';
import {
  BarbellSleeve,
  PLATE_GAP,
  REMOVE_PLATE_OFFSET,
} from '../components/BarbellSleeve';
import { EmptyBarSleeve } from '../components/EmptyBarSleeve';
import {
  EMPTY_BAR_SLEEVE_GEOMETRY,
  HARDWARE_STROKE_WIDTH,
  RIGHT_SLEEVE_COLORS,
  SLEEVE_VIEWBOX_HEIGHT,
  SLEEVE_VIEWBOX_WIDTH,
} from '../components/RightSleeveBase';
import { solvePlateLoading } from '../solver/plateSolver';
import { ThemeProvider } from '../theme/ThemeProvider';

type TestIdGetter = (testID: string) => { props: Record<string, any> };

async function renderThemed(
  node: React.ReactElement,
  theme: 'light' | 'dark' = 'light'
) {
  return render(
    <ThemeProvider initialPreference={theme}>{node}</ThemeProvider>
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

function expectRightSleeveLayout(getByTestId: TestIdGetter, svg: { props: Record<string, any> }) {
  expect(svg.props.vbWidth).toBe(SLEEVE_VIEWBOX_WIDTH);
  expect(svg.props.vbHeight).toBe(SLEEVE_VIEWBOX_HEIGHT);
  expect(svg.props.align).toBe('xMidYMid');
  expect(svg.props.meetOrSlice).toBe(0);

  const shaft = getByTestId('barbell-shaft');
  const flange = getByTestId('barbell-flange');
  const sleeve = getByTestId('barbell-sleeve');

  const shaftX = Number(shaft.props.x);
  const flangeX = Number(flange.props.x);
  const sleeveX = Number(sleeve.props.x);
  const flangeRight = flangeX + Number(flange.props.width);
  const sleeveRight = sleeveX + Number(sleeve.props.width);

  // Inner shaft anchored on the left, flange in the middle, open sleeve right.
  expect(shaftX).toBeLessThan(flangeX);
  expect(flangeX).toBeLessThan(sleeveX);
  expect(shaftX + Number(shaft.props.width)).toBeCloseTo(flangeX, 3);
  expect(flangeRight).toBeCloseTo(sleeveX, 3);

  // Fixed 320x120 scale, centered horizontally inside the viewBox.
  expect(shaftX).toBeCloseTo(SLEEVE_VIEWBOX_WIDTH - sleeveRight, 3);

  // Exact hardware proportions.
  expect(Number(shaft.props.width)).toBe(86);
  expect(Number(shaft.props.height)).toBe(12);
  expect(Number(shaft.props.y)).toBe(54);
  expect(Number(shaft.props.rx)).toBe(0);
  expect(brushRef(shaft.props.fill)).toBe('steelGrad');
  expect(shaft.props.mask).toBe('shaftFadeMask');
  expect(shaft.props.stroke).toBeNull();

  expect(Number(flange.props.width)).toBe(9);
  expect(Number(flange.props.height)).toBe(38);
  expect(Number(flange.props.y)).toBe(41);
  expect(Number(flange.props.rx)).toBe(2);
  expect(brushRef(flange.props.fill)).toBe('steelGrad');

  expect(Number(sleeve.props.height)).toBe(18);
  expect(Number(sleeve.props.y)).toBe(51);
  expect(Number(sleeve.props.rx)).toBe(1.5);
  expect(brushRef(sleeve.props.fill)).toBe('steelGrad');
}

function animatedX(node: { props: Record<string, any> }): number {
  const x = node.props.x;
  if (typeof x === 'number') {
    return x;
  }
  if (x && typeof x.__getValue === 'function') {
    return x.__getValue() as number;
  }
  return Number(x);
}

function groupTranslateX(node: { props: Record<string, any> }): number {
  const matrix = node.props.matrix;
  if (Array.isArray(matrix) && matrix.length >= 6) {
    return Number(matrix[4]);
  }
  return 0;
}

describe('Right-sleeve barbell base', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('renders Screen 1 with the exact centered empty-bar hardware in the fixed viewBox', async () => {
    const screen = await renderThemed(<EmptyBarSleeve weightKg={20} />);

    expectRightSleeveLayout(
      screen.getByTestId,
      screen.getByTestId('barbell-svg')
    );
    expect(screen.queryByTestId('barbell-collar')).toBeNull();
    expect(screen.queryAllByText(/./)).toHaveLength(0);
    expect(screen.getByTestId('barbell-svg').props.accessibilityLabel).toBe(
      formatEmptyBarSleeveAccessibilityLabel(20)
    );
    expect(EMPTY_BAR_SLEEVE_GEOMETRY.viewBoxWidth).toBe(320);
    expect(EMPTY_BAR_SLEEVE_GEOMETRY.viewBoxHeight).toBe(120);
  });

  it('uses the same right-sleeve orientation, fixed scale, and hardware on Screen 2', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });

    const screen = await renderThemed(
      <BarbellSleeve plan={plan} reduceMotion />
    );

    expectRightSleeveLayout(
      screen.getByTestId,
      screen.getByTestId('barbell-svg')
    );
    expect(screen.queryByTestId('barbell-collar')).toBeNull();
    expect(screen.getByTestId('barbell-svg').props.accessibilityLabel).toBe(
      formatBarbellSleeveAccessibilityLabel(
        plan.instruction,
        plan.achievedWeightKg
      )
    );

    const flange = screen.getByTestId('barbell-flange');
    const flangeRight = Number(flange.props.x) + Number(flange.props.width);
    const firstPlate = screen.getByTestId('plate-rect-keep-0');

    // Plates start 1px right of the flange with a consistent 1.5px gap.
    expect(animatedX(firstPlate) - flangeRight).toBeCloseTo(1, 3);

    const addedPlate = screen.getByTestId('plate-rect-add-1');
    const firstPlateEnd =
      animatedX(firstPlate) + Number(firstPlate.props.width);
    expect(animatedX(addedPlate) - firstPlateEnd).toBeCloseTo(PLATE_GAP, 3);
    expect(groupTranslateX(screen.getByTestId('plate-group-add-1'))).toBe(0);
  });

  it('keeps the same hardware dimensions and crisp corners for empty and loaded sleeves', async () => {
    const empty = await renderThemed(<EmptyBarSleeve weightKg={20} />);
    const emptyShaft = empty.getByTestId('barbell-shaft').props;
    const emptyFlange = empty.getByTestId('barbell-flange').props;
    const emptySleeve = empty.getByTestId('barbell-sleeve').props;
    await cleanup();

    const plan = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });
    const loaded = await renderThemed(
      <BarbellSleeve plan={plan} reduceMotion />
    );
    const loadedShaft = loaded.getByTestId('barbell-shaft').props;
    const loadedFlange = loaded.getByTestId('barbell-flange').props;
    const loadedSleeve = loaded.getByTestId('barbell-sleeve').props;

    expect({
      height: loadedShaft.height,
      width: loadedShaft.width,
      rx: loadedShaft.rx,
      y: loadedShaft.y,
    }).toEqual({
      height: emptyShaft.height,
      width: emptyShaft.width,
      rx: emptyShaft.rx,
      y: emptyShaft.y,
    });
    expect({
      width: loadedFlange.width,
      height: loadedFlange.height,
      rx: loadedFlange.rx,
      y: loadedFlange.y,
    }).toEqual({
      width: emptyFlange.width,
      height: emptyFlange.height,
      rx: emptyFlange.rx,
      y: emptyFlange.y,
    });
    expect({
      height: loadedSleeve.height,
      rx: loadedSleeve.rx,
      y: loadedSleeve.y,
    }).toEqual({
      height: emptySleeve.height,
      rx: emptySleeve.rx,
      y: emptySleeve.y,
    });
    expect(brushRef(loadedFlange.fill)).toBe('steelGrad');
    expect(Number(loadedFlange.strokeWidth)).toBe(HARDWARE_STROKE_WIDTH);
    expect(brushRef(loadedSleeve.fill)).toBe('steelGrad');
    expect(Number(loadedSleeve.strokeWidth)).toBe(HARDWARE_STROKE_WIDTH);
  });

  it.each(['light', 'dark'] as const)(
    'applies theme-aware steel strokes with no collar in %s theme',
    async (theme) => {
      const plan = solvePlateLoading({
        targetWeightKg: 75,
        currentPlatesPerSideKg: [20, 10, 5],
      });
      const screen = await renderThemed(
        <BarbellSleeve plan={plan} reduceMotion />,
        theme
      );

      const shaft = screen.getByTestId('barbell-shaft');
      const flange = screen.getByTestId('barbell-flange');
      const sleeve = screen.getByTestId('barbell-sleeve');
      const palette = RIGHT_SLEEVE_COLORS[theme];

      expect(Number(flange.props.strokeWidth)).toBe(0.75);
      expect(resolvedColor(flange.props.stroke)).toBe(
        processColor(palette.stroke)
      );
      expect(Number(sleeve.props.strokeWidth)).toBe(0.75);
      expect(resolvedColor(sleeve.props.stroke)).toBe(
        processColor(palette.stroke)
      );
      expect(shaft.props.stroke).toBeNull();
      expect(screen.queryByTestId('barbell-collar')).toBeNull();
      expect(palette.steelStops).toHaveLength(4);
    }
  );

  it.each(['light', 'dark'] as const)(
    'renders the empty bar with the shared right-facing base and steel gradient in %s theme',
    async (theme) => {
      const screen = await renderThemed(
        <EmptyBarSleeve weightKg={20} />,
        theme
      );

      expectRightSleeveLayout(
        screen.getByTestId,
        screen.getByTestId('barbell-svg')
      );
      const palette = RIGHT_SLEEVE_COLORS[theme];
      expect(resolvedColor(screen.getByTestId('barbell-flange').props.stroke)).toBe(
        processColor(palette.stroke)
      );
      expect(screen.queryByTestId('barbell-collar')).toBeNull();
    }
  );

  it('slides added plates on from the right and removed plates off to the right', async () => {
    jest.spyOn(Animated, 'timing').mockImplementation(() => {
      return {
        start: () => {},
        stop: jest.fn(),
        reset: jest.fn(),
      } as unknown as Animated.CompositeAnimation;
    });

    // Addition: at progress 0 the plate group starts to the right of its seat.
    const addPlan = solvePlateLoading({ targetWeightKg: 25 });
    const addStart = await renderThemed(
      <BarbellSleeve plan={addPlan} reduceMotion={false} />
    );
    const addSlideStartX = groupTranslateX(
      addStart.getByTestId('plate-group-add-0')
    );
    await cleanup();

    const addRest = await renderThemed(
      <BarbellSleeve plan={addPlan} reduceMotion />
    );
    const addRestX = groupTranslateX(
      addRest.getByTestId('plate-group-add-0')
    );
    expect(addSlideStartX).toBeGreaterThan(addRestX);
    expect(addRestX).toBe(0);
    expect(addSlideStartX).toBeGreaterThanOrEqual(28);
    expect(addSlideStartX).toBeLessThanOrEqual(36);
    await cleanup();

    // Removal: at progress 0 the plate rests, then slides right to exit.
    const removePlan = solvePlateLoading({
      targetWeightKg: 20,
      currentPlatesPerSideKg: [5],
    });
    const removeStart = await renderThemed(
      <BarbellSleeve plan={removePlan} reduceMotion={false} />
    );
    const removeRestX = groupTranslateX(
      removeStart.getByTestId('plate-group-remove-0')
    );
    await cleanup();

    const removeEnd = await renderThemed(
      <BarbellSleeve plan={removePlan} reduceMotion />
    );
    const removeEndX = groupTranslateX(
      removeEnd.getByTestId('plate-group-remove-0')
    );
    expect(removeEndX).toBeGreaterThan(removeRestX);
    expect(removeEndX).toBeCloseTo(REMOVE_PLATE_OFFSET, 3);
  });
});
