import React from 'react';
import { Animated, processColor } from 'react-native';
import { cleanup, render } from '@testing-library/react-native';
import { BarbellSleeve } from '../components/BarbellSleeve';
import { EmptyBarSleeve } from '../components/EmptyBarSleeve';
import {
  EMPTY_BAR_SLEEVE_GEOMETRY,
  RIGHT_SLEEVE_COLORS,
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

function expectRightSleeveLayout(getByTestId: TestIdGetter) {
  const shaft = getByTestId('barbell-shaft');
  const flange = getByTestId('barbell-flange');
  const sleeve = getByTestId('barbell-sleeve');

  const shaftX = Number(shaft.props.x);
  const flangeX = Number(flange.props.x);
  const sleeveX = Number(sleeve.props.x);
  const shaftHeight = Number(shaft.props.height);
  const sleeveHeight = Number(sleeve.props.height);
  const flangeWidth = Number(flange.props.width);
  const flangeHeight = Number(flange.props.height);

  // Inner shaft anchored on the left, flange in the middle, open sleeve right.
  expect(shaftX).toBeLessThan(flangeX);
  expect(flangeX).toBeLessThan(sleeveX);
  expect(shaftX + Number(shaft.props.width)).toBe(flangeX);
  expect(flangeX + flangeWidth).toBe(sleeveX);

  // Crisp machined hardware: flat shaft, narrow flange, crisp sleeve corners.
  expect(Number(shaft.props.rx)).toBe(0);
  expect(flangeWidth).toBeGreaterThanOrEqual(8);
  expect(flangeWidth).toBeLessThanOrEqual(10);
  expect(flangeHeight).toBeGreaterThan(sleeveHeight);
  expect(flangeHeight).toBeGreaterThanOrEqual(24);
  expect(flangeHeight).toBeLessThanOrEqual(28);
  expect(Number(flange.props.rx)).toBeGreaterThanOrEqual(1);
  expect(Number(flange.props.rx)).toBeLessThanOrEqual(2);
  expect(Number(sleeve.props.rx)).toBeLessThanOrEqual(1);

  // Realistic Olympic silhouette: thick sleeve stepping down to a thinner shaft.
  expect(sleeveHeight).toBeGreaterThan(shaftHeight);
  expect(sleeveHeight / shaftHeight).toBeLessThan(2);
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

describe('Right-sleeve barbell base', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('renders Screen 1 with the inner shaft left and the loadable sleeve right', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderThemed(
      <EmptyBarSleeve weightKg={20} />
    );

    expectRightSleeveLayout(getByTestId);
    expect(queryByTestId('barbell-collar')).toBeNull();
    expect(getByText('Empty bar (0 plates) • 20 kg')).toBeTruthy();
  });

  it('uses the same right-sleeve orientation and hardware on Screen 2', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });

    const { getByTestId, queryByTestId } = await renderThemed(
      <BarbellSleeve plan={plan} reduceMotion />
    );

    expectRightSleeveLayout(getByTestId);
    expect(queryByTestId('barbell-collar')).toBeNull();

    const flange = getByTestId('barbell-flange');
    const sleeve = getByTestId('barbell-sleeve');
    const firstPlate = getByTestId('plate-rect-keep-0');
    const flangeRight = Number(flange.props.x) + Number(flange.props.width);
    const firstPlateX = animatedX(firstPlate);

    // Plates seat flush on the sleeve immediately after the shoulder flange.
    expect(firstPlateX).toBeGreaterThanOrEqual(flangeRight);
    expect(firstPlateX - flangeRight).toBeLessThanOrEqual(1);
    expect(firstPlateX).toBeGreaterThan(Number(sleeve.props.x) - 0.001);
  });

  it('reuses the empty-bar hardware geometry and crisp corners for the loaded sleeve', async () => {
    const empty = await renderThemed(<EmptyBarSleeve weightKg={20} />);
    const baseIds = ['barbell-shaft', 'barbell-flange', 'barbell-sleeve'];
    const emptyBase = baseIds.map((id) => {
      const props = empty.getByTestId(id).props;
      return {
        id,
        x: props.x,
        y: props.y,
        height: props.height,
        rx: props.rx,
      };
    });
    await cleanup();

    const plan = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });
    const loaded = await renderThemed(
      <BarbellSleeve plan={plan} reduceMotion />
    );
    for (const expected of emptyBase) {
      const props = loaded.getByTestId(expected.id).props;
      expect({
        id: expected.id,
        x: props.x,
        y: props.y,
        height: props.height,
        rx: props.rx,
      }).toEqual(expected);
    }

    const sleeve = loaded.getByTestId('barbell-sleeve');
    const sleeveEnd = Number(sleeve.props.x) + Number(sleeve.props.width);
    const plateIds = [
      'plate-rect-keep-0',
      'plate-rect-add-1',
      'plate-rect-add-2',
    ];
    for (const id of plateIds) {
      const plate = loaded.getByTestId(id);
      const x = animatedX(plate);
      expect(x).toBeGreaterThanOrEqual(Number(sleeve.props.x));
      expect(x + Number(plate.props.width)).toBeLessThanOrEqual(sleeveEnd);
    }
    // The open sleeve ends 12-18px beyond the outermost loaded plate.
    const outermost = loaded.getByTestId('plate-rect-add-2');
    const stub =
      sleeveEnd -
      (animatedX(outermost) + Number(outermost.props.width));
    expect(stub).toBeGreaterThanOrEqual(12);
    expect(stub).toBeLessThanOrEqual(18);
    expect(loaded.queryByTestId('barbell-collar')).toBeNull();
  });

  it.each(['light', 'dark'] as const)(
    'renders the shoulder flange in bar steel with no collar in %s theme',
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
      const palette = RIGHT_SLEEVE_COLORS[theme];

      expect(resolvedColor(shaft.props.fill)).toBe(processColor(palette.shaft));
      expect(resolvedColor(flange.props.fill)).toBe(
        processColor(palette.flange)
      );
      expect(resolvedColor(flange.props.fill)).toBe(
        resolvedColor(shaft.props.fill)
      );
      expect(screen.queryByTestId('barbell-collar')).toBeNull();
    }
  );

  it.each(['light', 'dark'] as const)(
    'renders the empty bar with the shared right-facing base and bar-steel flange in %s theme',
    async (theme) => {
      const screen = await renderThemed(
        <EmptyBarSleeve weightKg={20} />,
        theme
      );

      expectRightSleeveLayout(screen.getByTestId);
      const palette = RIGHT_SLEEVE_COLORS[theme];
      expect(
        resolvedColor(screen.getByTestId('barbell-flange').props.fill)
      ).toBe(processColor(palette.flange));
      expect(
        resolvedColor(screen.getByTestId('barbell-flange').props.fill)
      ).toBe(
        resolvedColor(screen.getByTestId('barbell-shaft').props.fill)
      );
      expect(screen.queryByTestId('barbell-collar')).toBeNull();
      expect(EMPTY_BAR_SLEEVE_GEOMETRY.viewBoxWidth).toBe(280);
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

    // Addition: at progress 0 the plate starts to the right of its resting x.
    const addPlan = solvePlateLoading({ targetWeightKg: 25 });
    const addStart = await renderThemed(
      <BarbellSleeve plan={addPlan} reduceMotion={false} />
    );
    const addSlideStartX = animatedX(addStart.getByTestId('plate-rect-add-0'));
    await cleanup();

    const addRest = await renderThemed(
      <BarbellSleeve plan={addPlan} reduceMotion />
    );
    const addRestX = animatedX(addRest.getByTestId('plate-rect-add-0'));
    expect(addSlideStartX).toBeGreaterThan(addRestX);
    await cleanup();

    // Removal: at progress 0 the plate rests, then slides right to exit.
    const removePlan = solvePlateLoading({
      targetWeightKg: 20,
      currentPlatesPerSideKg: [5],
    });
    const removeStart = await renderThemed(
      <BarbellSleeve plan={removePlan} reduceMotion={false} />
    );
    const removeRestX = animatedX(
      removeStart.getByTestId('plate-rect-remove-0')
    );
    await cleanup();

    const removeEnd = await renderThemed(
      <BarbellSleeve plan={removePlan} reduceMotion />
    );
    const removeEndX = animatedX(removeEnd.getByTestId('plate-rect-remove-0'));
    expect(removeEndX).toBeGreaterThan(removeRestX);
  });
});
