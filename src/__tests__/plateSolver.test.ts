import {
  DELTA_SUBLINE_SEPARATOR,
  NO_CHANGES_INSTRUCTION,
  formatAddPerSide,
  formatBarbellSleeveAccessibilityLabel,
  formatEmptyBarSleeveAccessibilityLabel,
  formatKeepOnBar,
  formatKeptPlatesClause,
  formatRemovalBadgeLabel,
  formatRemovePill,
  formatRemovePerSide,
  formatRoundedWeightNote,
  formatSlideOff,
  formatSolverInstruction,
  formatSwapPerSide,
  formatWeightList,
} from '../copy/format';
import {
  DEFAULT_PLATE_PAIR_LIMITS,
  diffPlateStacks,
  formatWeightKg,
  getPlateChange,
  solvePlateLoading,
} from '../solver/plateSolver';

describe('LIFO plate solver', () => {
  it('computes the physical common-prefix plate change for every state', () => {
    expect(getPlateChange([], [10])).toEqual({
      unchangedCount: 0,
      remove: [],
      add: [10],
    });
    expect(
      getPlateChange([10, 10, 5, 2.5], [10, 10, 5, 5, 0.5, 0.5, 0.5])
    ).toEqual({
      unchangedCount: 3,
      remove: [2.5],
      add: [5, 0.5, 0.5, 0.5],
    });
    expect(getPlateChange([10, 10, 5], [10, 10])).toEqual({
      unchangedCount: 2,
      remove: [5],
      add: [],
    });
    expect(getPlateChange([10, 5], [10, 5])).toEqual({
      unchangedCount: 2,
      remove: [],
      add: [],
    });
    expect(getPlateChange([10, 5], [15])).toEqual({
      unchangedCount: 0,
      remove: [5, 10],
      add: [15],
    });
    expect(getPlateChange([0.1 + 0.2], [0.3])).toEqual({
      unchangedCount: 1,
      remove: [],
      add: [],
    });
  });

  it('solves an empty bar with no plate changes', () => {
    const plan = solvePlateLoading({ targetWeightKg: 20 });

    expect(plan.achievedWeightKg).toBe(20);
    expect(plan.targetPlatesPerSideKg).toEqual([]);
    expect(plan.toRemove).toEqual([]);
    expect(plan.toAdd).toEqual([]);
    expect(plan.rounded).toBe(false);
    expect(plan.note).toBeNull();
    expect(plan.instruction).toBe(NO_CHANGES_INSTRUCTION);
  });

  it('keeps add-only warm-up progression when custom inventory supports repeated pairs', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [10],
      mode: 'warmup',
      availablePlatesKg: [20, 15, 10, 5, 2.5, 1.25],
    });

    expect(plan.targetPlatesPerSideKg).toEqual([10, 10]);
    expect(plan.sharedPrefix).toEqual([10]);
    expect(plan.toRemove).toEqual([]);
    expect(plan.toAdd).toEqual([10]);
    expect(plan.addPerSideKg).toBe(10);
    expect(plan.removePerSideKg).toBe(0);
    expect(plan.instruction).toBe(
      formatSolverInstruction(
        { sharedPrefix: [10], toAdd: [10], toRemove: [] },
        10,
        0
      )
    );
  });

  it('caps default warm-up plate pairs and falls back to a clean descending load', () => {
    expect(DEFAULT_PLATE_PAIR_LIMITS[15]).toBe(1);
    expect(DEFAULT_PLATE_PAIR_LIMITS[10]).toBe(1);
    expect(DEFAULT_PLATE_PAIR_LIMITS[5]).toBe(1);
    expect(DEFAULT_PLATE_PAIR_LIMITS[2.5]).toBe(1);
    expect(DEFAULT_PLATE_PAIR_LIMITS[1.25]).toBe(1);
    expect(Number.isFinite(DEFAULT_PLATE_PAIR_LIMITS[20])).toBe(false);

    const set3 = solvePlateLoading({
      targetWeightKg: 50,
      currentPlatesPerSideKg: [5, 2.5],
      mode: 'warmup',
    });
    expect(set3.targetPlatesPerSideKg).toEqual([15]);
    expect(set3.sharedPrefix).toEqual([]);
    expect(set3.toRemove).toEqual([2.5, 5]);
    expect(set3.toAdd).toEqual([15]);
    expect(set3.addPerSideKg).toBe(15);
    expect(set3.removePerSideKg).toBe(7.5);
    expect(set3.instruction).toBe(
      formatSolverInstruction(
        { sharedPrefix: [], toAdd: [15], toRemove: [2.5, 5] },
        15,
        7.5
      )
    );

    const set4 = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [15],
      mode: 'warmup',
    });
    expect(set4.targetPlatesPerSideKg).toEqual([20]);
    expect(set4.sharedPrefix).toEqual([]);
    expect(set4.toRemove).toEqual([15]);
    expect(set4.toAdd).toEqual([20]);
    expect(set4.instruction).toBe(
      formatSolverInstruction(
        { sharedPrefix: [], toAdd: [20], toRemove: [15] },
        20,
        15
      )
    );
  });

  it('allows multiple default 20 kg pairs while capping smaller pairs', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 140,
      mode: 'warmup',
    });
    expect(plan.targetPlatesPerSideKg).toEqual([20, 20, 20]);

    const capped = solvePlateLoading({
      targetWeightKg: 110,
      mode: 'warmup',
    });
    expect(capped.targetPlatesPerSideKg).toEqual([20, 20, 5]);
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
    expect(plan.instruction).toBe(formatSwapPerSide(20, 5));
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
    expect(plan.instruction).toBe(formatSwapPerSide(10, 20));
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
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [5], toRemove: [] },
        5,
        0
      )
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
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [5, 2.5], toRemove: [5, 10] },
        7.5,
        15
      )
    );
  });

  it('preserves the physical inner-to-outer order of kept warm-up plates', () => {
    const set3 = solvePlateLoading({
      targetWeightKg: 50,
      currentPlatesPerSideKg: [5, 2.5],
      mode: 'warmup',
      availablePlatesKg: [20, 15, 10, 5, 2.5, 1.25],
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
      availablePlatesKg: [20, 15, 10, 5, 2.5, 1.25],
    });
    expect(set4.currentPlatesPerSideKg).toEqual([5, 2.5, 5, 2.5]);
    expect(set4.targetPlatesPerSideKg).toEqual([5, 2.5, 5, 2.5, 5]);
    expect(set4.sharedPrefix).toEqual([5, 2.5, 5, 2.5]);
    expect(set4.toRemove).toEqual([]);
    expect(set4.toAdd).toEqual([5]);
    expect(set4.instruction).toBe(
      formatSolverInstruction(
        { sharedPrefix: [5, 2.5, 5, 2.5], toAdd: [5], toRemove: [] },
        5,
        0
      )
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

  it('turns the default capped warm-up ramp into a simple + 5 kg work-set add', () => {
    const workSet1 = solvePlateLoading({
      targetWeightKg: 70,
      currentPlatesPerSideKg: [20],
      mode: 'workset',
    });
    expect(workSet1.targetPlatesPerSideKg).toEqual([20, 5]);
    expect(workSet1.sharedPrefix).toEqual([20]);
    expect(workSet1.toRemove).toEqual([]);
    expect(workSet1.toAdd).toEqual([5]);
    expect(workSet1.instruction).toBe(
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [5], toRemove: [] },
        5,
        0
      )
    );
  });

  it('removes only outer plates when the shared prefix is sufficient', () => {
    const plan = solvePlateLoading({
      targetWeightKg: 60,
      currentPlatesPerSideKg: [20, 10],
    });

    expect(plan.sharedPrefix).toEqual([20]);
    expect(plan.toRemove).toEqual([10]);
    expect(plan.toAdd).toEqual([]);
    expect(plan.instruction).toBe(formatRemovePerSide(10));
  });

  it('rounds to the nearest achievable weight with an explanatory note', () => {
    const plan = solvePlateLoading({ targetWeightKg: 73 });

    expect(plan.achievedWeightKg).toBe(72.5);
    expect(plan.targetPlatesPerSideKg).toEqual([20, 5, 1.25]);
    expect(plan.rounded).toBe(true);
    expect(plan.note).toBe(formatRoundedWeightNote(72.5, 73));
  });

  it('rounds up to the empty bar when the target is below bar weight', () => {
    const plan = solvePlateLoading({ targetWeightKg: 15 });

    expect(plan.achievedWeightKg).toBe(20);
    expect(plan.rounded).toBe(true);
    expect(plan.note).toBe(formatRoundedWeightNote(20, 15));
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
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [], toRemove: [] },
        0,
        0
      )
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

describe('Plate copy formatting', () => {
  it('composes solver instructions from shared branches and kept-plate clauses', () => {
    expect(
      formatSolverInstruction(
        { sharedPrefix: [], toAdd: [], toRemove: [] },
        0,
        0
      )
    ).toBe(NO_CHANGES_INSTRUCTION);
    expect(
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [], toRemove: [] },
        0,
        0
      )
    ).toBe(`${NO_CHANGES_INSTRUCTION} ${formatKeptPlatesClause([20])}`);
    expect(
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [5], toRemove: [] },
        5,
        0
      )
    ).toBe(`${formatAddPerSide(5)} ${formatKeptPlatesClause([20])}`);
    expect(
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [], toRemove: [10] },
        0,
        10
      )
    ).toBe(formatRemovePerSide(10));
    expect(
      formatSolverInstruction(
        { sharedPrefix: [20], toAdd: [5, 2.5], toRemove: [5, 10] },
        7.5,
        15
      )
    ).toBe(
      `${formatSwapPerSide(15, 7.5)} ${formatKeptPlatesClause([20])}`
    );
    expect(formatKeptPlatesClause([5, 2.5, 5, 2.5])).toContain(
      formatWeightList([5, 2.5, 5, 2.5])
    );
  });

  it('composes sleeve copy with shared separators, order, glyphs, and labels', () => {
    const note = formatRoundedWeightNote(72.5, 73);
    expect(note).toContain(formatWeightKg(72.5));
    expect(note).toContain(formatWeightKg(73));
    expect(formatKeepOnBar([20])).toContain(formatWeightList([20]));

    const slideOff = formatSlideOff([5, 10]);
    expect(slideOff.indexOf(formatWeightKg(5))).toBeGreaterThan(-1);
    expect(slideOff.indexOf(formatWeightKg(5))).toBeLessThan(
      slideOff.indexOf(formatWeightKg(10))
    );
    expect(
      `${formatKeepOnBar([20])}${DELTA_SUBLINE_SEPARATOR}${slideOff}`
    ).toContain(DELTA_SUBLINE_SEPARATOR);

    expect(formatRemovalBadgeLabel(10).startsWith('− ')).toBe(true);
    expect(formatRemovePill(10).startsWith('− ')).toBe(true);
    expect(formatRemovePerSide(10).startsWith('− ')).toBe(true);
    expect(
      formatBarbellSleeveAccessibilityLabel(formatAddPerSide(5), 70)
    ).toContain(formatWeightKg(70));
    expect(formatEmptyBarSleeveAccessibilityLabel(20)).toContain(
      formatWeightKg(20)
    );
  });
});
