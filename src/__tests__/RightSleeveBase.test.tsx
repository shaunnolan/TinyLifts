import React from 'react';
import { Animated, processColor } from 'react-native';
import { cleanup, render } from '@testing-library/react-native';
import { BarbellSleeve } from '../components/BarbellSleeve';
import { EmptyBarSleeve } from '../components/EmptyBarSleeve';
import { RIGHT_SLEEVE_COLORS } from '../components/RightSleeveBase';
import { solvePlateLoading } from '../solver/plateSolver';
import { ThemeProvider } from '../theme/ThemeProvider';

type TestIdGetter = (testID: string) => { props: Record<string, any> };

const COLLAR_FILL: Record<'light' | 'dark', string> = {
  light: '#64748B',
  dark: '#94A3B8',
};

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

function expectRightSleeveLayout(getByTestId: TestIdGetter) {
  const shaft = getByTestId('barbell-shaft');
  const flange = getByTestId('barbell-flange');
  const sleeve = getByTestId('barbell-sleeve');

  const shaftX = Number(shaft.props.x);
  const flangeX = Number(flange.props.x);
  const sleeveX = Number(sleeve.props.x);
  const shaftHeight = Number(shaft.props.height);
  const sleeveHeight = Number(sleeve.props.height);

  // Inner shaft anchored on the left, flange in the middle, open sleeve right.
  expect(shaftX).toBeLessThan(flangeX);
  expect(flangeX).toBeLessThan(sleeveX);
  expect(shaftX + Number(shaft.props.width)).toBe(flangeX);
  expect(flangeX + Number(flange.props.width)).toBe(sleeveX);

  // Realistic Olympic silhouette: thick sleeve stepping down to a thinner shaft.
  expect(sleeveHeight).toBeGreaterThan(shaftHeight);
  expect(sleeveHeight / shaftHeight).toBeLessThan(2);
}

function animatedX(node: { props: Record<string, any> }): number {
  const x = node.props.x;
  return typeof x === 'number' ? x : (x.__getValue() as number);
}

describe('Right-sleeve barbell base', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('renders Screen 1 with the inner shaft left and the loadable sleeve right', async () => {
    const { getByTestId, getByText } = await renderThemed(
      <EmptyBarSleeve weightKg={20} />
    );

    expectRightSleeveLayout(getByTestId);
    expect(getByText('Empty bar (0 plates) • 20 kg')).toBeTruthy();
  });

  it('uses the same right-sleeve orientation on Screen 2', async () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });

    const { getAllByTestId, getByTestId } = await renderThemed(
      <BarbellSleeve plan={plan} reduceMotion />
    );

    expectRightSleeveLayout(getByTestId);

    const flange = getByTestId('barbell-flange');
    const sleeve = getByTestId('barbell-sleeve');
    const firstPlate = getByTestId('plate-rect-keep-0');
    const flangeRight = Number(flange.props.x) + Number(flange.props.width);
    const firstPlateX = animatedX(firstPlate);

    // Plates load on the right-hand sleeve, after the shoulder flange.
    expect(firstPlateX).toBeGreaterThan(flangeRight);
    expect(firstPlateX).toBeGreaterThan(Number(sleeve.props.x));

    // The collar lock is a single clamp at the outer (right) end of the stack.
    const collar = getByTestId('barbell-collar');
    const collarX = animatedX(collar);
    const lastPlate = getByTestId('plate-rect-add-1');
    const lastPlateEnd = animatedX(lastPlate) + Number(lastPlate.props.width);
    expect(collarX).toBeGreaterThan(lastPlateEnd);
    expect(collarX + Number(collar.props.width)).toBeLessThanOrEqual(
      Number(sleeve.props.x) + Number(sleeve.props.width)
    );
    expect(getAllByTestId('barbell-collar')).toHaveLength(1);
  });

  it('reuses the exact empty-bar base geometry for the loaded sleeve', async () => {
    const empty = await renderThemed(<EmptyBarSleeve weightKg={20} />);
    const baseIds = ['barbell-shaft', 'barbell-flange', 'barbell-sleeve'];
    const emptyBase = baseIds.map((id) => {
      const props = empty.getByTestId(id).props;
      return {
        id,
        x: props.x,
        y: props.y,
        width: props.width,
        height: props.height,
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
        width: props.width,
        height: props.height,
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
      expect(x).toBeGreaterThan(Number(sleeve.props.x));
      expect(x + Number(plate.props.width)).toBeLessThanOrEqual(sleeveEnd);
    }
    const collar = loaded.getByTestId('barbell-collar');
    expect(animatedX(collar) + Number(collar.props.width)).toBeLessThanOrEqual(
      sleeveEnd
    );
  });

  it.each(['light', 'dark'] as const)(
    'renders the shoulder flange in bar steel with one collar lock in %s theme',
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
      const collar = screen.getByTestId('barbell-collar');
      const palette = RIGHT_SLEEVE_COLORS[theme];

      expect(resolvedColor(shaft.props.fill)).toBe(processColor(palette.shaft));
      expect(resolvedColor(flange.props.fill)).toBe(
        processColor(palette.flange)
      );
      expect(resolvedColor(flange.props.fill)).toBe(
        resolvedColor(shaft.props.fill)
      );
      expect(resolvedColor(collar.props.fill)).toBe(
        processColor(COLLAR_FILL[theme])
      );
      expect(resolvedColor(flange.props.fill)).not.toBe(
        resolvedColor(collar.props.fill)
      );

      // Only the end clamp uses collar styling; the flange is not a second collar.
      const collarNodes = collectNodesByFill(
        screen.toJSON(),
        processColor(COLLAR_FILL[theme])
      );
      expect(collarNodes).toHaveLength(1);
      expect(collarNodes[0].props?.testID).toBe('barbell-collar');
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
