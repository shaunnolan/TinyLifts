import {
  diffPlateStacks,
  formatWeightKg,
  solvePlateLoading,
} from '../solver/plateSolver';

describe('LIFO plate solver', () => {
  it('solves an empty bar with no plate changes', () => {
    const plan = solvePlateLoading({ targetWeightKg: 20 });

    expect(plan.achievedWeightKg).toBe(20);
    expect(plan.targetPlatesPerSideKg).toEqual([]);
    expect(plan.toRemove).toEqual([]);
    expect(plan.toAdd).toEqual([]);
    expect(plan.rounded).toBe(false);
    expect(plan.note).toBeNull();
    expect(plan.instruction).toBe('No changes per side');
  });

  it('prefers additive-only warm-up progression over a clean reload', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [10],
      mode: 'warmup',
    });

    expect(plan.targetPlatesPerSideKg).toEqual([10, 10]);
    expect(plan.sharedPrefix).toEqual([10]);
    expect(plan.toRemove).toEqual([]);
    expect(plan.toAdd).toEqual([10]);
    expect(plan.addPerSideKg).toBe(10);
    expect(plan.removePerSideKg).toBe(0);
    expect(plan.instruction).toBe(
      '+ 10 kg per side (keep the 10 kg on the bar)'
    );
  });

  it('falls back to a clean strip when warm-up target is below current load', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 30,
      currentPlatesPerSideKg: [20],
      mode: 'warmup',
    });

    expect(plan.targetPlatesPerSideKg).toEqual([5]);
    expect(plan.toRemove).toEqual([20]);
    expect(plan.toAdd).toEqual([5]);
    expect(plan.instruction).toBe('- 20 kg, + 5 kg per side');
  });

  it('anchors work sets to a clean heaviest-inside stack', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [10],
    });

    expect(plan.mode).toBe('workset');
    expect(plan.targetPlatesPerSideKg).toEqual([20]);
    expect(plan.toRemove).toEqual([10]);
    expect(plan.toAdd).toEqual([20]);
    expect(plan.instruction).toBe('- 10 kg, + 20 kg per side');
  });

  it('keeps the 20 kg base plate when adding 5 kg per side', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
    });

    expect(plan.achievedWeightKg).toBe(70);
    expect(plan.sharedPrefix).toEqual([20]);
    expect(plan.toRemove).toEqual([]);
    expect(plan.toAdd).toEqual([5]);
    expect(plan.instruction).toBe(
      '+ 5 kg per side (keep the 20 kg on the bar)'
    );
  });

  it('computes the longest shared prefix and LIFO removal order', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 75,
      currentPlatesPerSideKg: [20, 10, 5],
    });

    expect(plan.targetPlatesPerSideKg).toEqual([20, 5, 2.5]);
    expect(plan.sharedPrefix).toEqual([20]);
    // Outermost plates come off first: 5 kg then 10 kg.
    expect(plan.toRemove).toEqual([5, 10]);
    // New plates go on inside -> outside.
    expect(plan.toAdd).toEqual([5, 2.5]);
    expect(plan.removePerSideKg).toBe(15);
    expect(plan.addPerSideKg).toBe(7.5);
    expect(plan.netPerSideKg).toBe(-7.5);
    expect(plan.instruction).toBe(
      '- 15 kg, + 7.5 kg per side (keep the 20 kg on the bar)'
    );
  });

  it('preserves the physical inner-to-outer order of kept warm-up plates', () => {
    const set3 = solvePlateLoading({
      targetWeightKg: 50,
      currentPlatesPerSideKg: [5, 2.5],
      mode: 'warmup',
    });
    expect(set3.currentPlatesPerSideKg).toEqual([5, 2.5]);
    expect(set3.targetPlatesPerSideKg).toEqual([5, 2.5, 5, 2.5]);
    expect(set3.sharedPrefix).toEqual([5, 2.5]);
    expect(set3.toRemove).toEqual([]);
    expect(set3.toAdd).toEqual([5, 2.5]);

    const set4 = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [5, 2.5, 5, 2.5],
      mode: 'warmup',
    });
    expect(set4.currentPlatesPerSideKg).toEqual([5, 2.5, 5, 2.5]);
    expect(set4.targetPlatesPerSideKg).toEqual([5, 2.5, 5, 2.5, 5]);
    expect(set4.sharedPrefix).toEqual([5, 2.5, 5, 2.5]);
    expect(set4.toRemove).toEqual([]);
    expect(set4.toAdd).toEqual([5]);
    expect(set4.instruction).toBe(
      '+ 5 kg per side (keep the 5 + 2.5 + 5 + 2.5 kg on the bar)'
    );
  });

  it('sorts heaviest-inside only for clean loads and workset rebuilds', () => {
    const emptyBar = solvePlateLoading({ targetWeightKg: 35 });
    expect(emptyBar.targetPlatesPerSideKg).toEqual([5, 2.5]);

    const rebuild = solvePlateLoading({
      targetWeightKg: 35,
      currentPlatesPerSideKg: [2.5, 5],
      mode: 'workset',
    });
    expect(rebuild.targetPlatesPerSideKg).toEqual([5, 2.5]);
    expect(rebuild.sharedPrefix).toEqual([]);
    expect(rebuild.toRemove).toEqual([5, 2.5]);
    expect(rebuild.toAdd).toEqual([5, 2.5]);
  });

  it('removes only outer plates when the shared prefix is sufficient', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20, 10],
    });

    expect(plan.sharedPrefix).toEqual([20]);
    expect(plan.toRemove).toEqual([10]);
    expect(plan.toAdd).toEqual([]);
    expect(plan.instruction).toBe('- 10 kg per side');
  });

  it('rounds to the nearest achievable weight with an explanatory note', () => {
    const plan = solvePlateLoading({ targetWeightKg: 73 });

    expect(plan.achievedWeightKg).toBe(72.5);
    expect(plan.targetPlatesPerSideKg).toEqual([20, 5, 1.25]);
    expect(plan.rounded).toBe(true);
    expect(plan.note).toBe(
      'Loading 72.5 kg instead of 73 kg (nearest available)'
    );
  });

  it('rounds up to the empty bar when the target is below bar weight', () => {
    const plan = solvePlateLoading({ targetWeightKg: 15 });

    expect(plan.achievedWeightKg).toBe(20);
    expect(plan.rounded).toBe(true);
    expect(plan.note).toBe(
      'Loading 20 kg instead of 15 kg (nearest available)'
    );
  });

  it('finds exact non-greedy combinations using dynamic programming', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 44,
      availablePlatesKg: [10, 6, 4],
    });

    expect(plan.achievedWeightKg).toBe(44);
    expect(plan.targetPlatesPerSideKg).toEqual([6, 6]);
    expect(plan.rounded).toBe(false);
    expect(plan.note).toBeNull();
  });

  it('supports custom bar weights and exact loads without a note', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 55,
      barWeightKg: 15,
    });

    expect(plan.targetPlatesPerSideKg).toEqual([20]);
    expect(plan.achievedWeightKg).toBe(55);
    expect(plan.rounded).toBe(false);
    expect(plan.note).toBeNull();
  });

  it('reports no changes with the kept prefix when weight is unchanged', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20],
    });

    expect(plan.toRemove).toEqual([]);
    expect(plan.toAdd).toEqual([]);
    expect(plan.instruction).toBe(
      'No changes per side (keep the 20 kg on the bar)'
    );
  });

  it('diffs arbitrary stacks using longest shared prefix semantics', () => {
    expect(diffPlateStacks([20, 10, 5], [20, 10, 2.5])).toEqual({
      sharedPrefix: [20, 10],
      toRemove: [5],
      toAdd: [2.5],
    });
    expect(diffPlateStacks([20, 5], [20, 5])).toEqual({
      sharedPrefix: [20, 5],
      toRemove: [],
      toAdd: [],
    });
    expect(diffPlateStacks([5, 2.5, 5, 2.5], [5, 2.5, 5, 2.5, 5])).toEqual({
      sharedPrefix: [5, 2.5, 5, 2.5],
      toRemove: [],
      toAdd: [5],
    });
  });

  it('formats plate weights without floating point noise', () => {
    expect(formatWeightKg(0.1 + 0.2)).toBe('0.3');
    expect(formatWeightKg(72.5)).toBe('72.5');
    expect(formatWeightKg(20)).toBe('20');
  });
});
