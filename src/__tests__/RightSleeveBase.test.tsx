import React from 'react';
import { Animated } from 'react-native';
import { cleanup, render } from '@testing-library/react-native';
import { BarbellSleeve } from '../components/BarbellSleeve';
import { EmptyBarSleeve } from '../components/EmptyBarSleeve';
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

    const { getByTestId } = await renderThemed(
      <BarbellSleeve plan={plan} reduceMotion />
    );

    expectRightSleeveLayout(getByTestId);
  });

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
