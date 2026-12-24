import {
  CLEAR_BAR_ACCESSIBILITY_PREFIX,
  formatPlateChangeAccessibilityLabel,
} from '../copy/format';
import { getPlateChange } from '../solver/plateSolver';

describe('getPlateChange clearBar collapse rule', () => {
  it('keeps clearBar false for the first set of the session with an empty bar', () => {
    expect(getPlateChange([], [10])).toEqual({
      unchangedCount: 0,
      remove: [],
      add: [10],
      clearBar: false,
    });
  });

  it('collapses a 4+ plate stack with no shared inner plate and retains the LIFO diff', () => {
    expect(getPlateChange([10, 10, 5, 5, 0.5, 0.5, 0.5], [5])).toEqual({
      unchangedCount: 0,
      remove: [0.5, 0.5, 0.5, 5, 5, 10, 10],
      add: [5],
      clearBar: true,
    });
    expect(getPlateChange([10, 10, 5, 5], [])).toEqual({
      unchangedCount: 0,
      remove: [5, 5, 10, 10],
      add: [],
      clearBar: true,
    });
    expect(getPlateChange([10, 10, 5, 5], [5])).toEqual({
      unchangedCount: 0,
      remove: [5, 5, 10, 10],
      add: [5],
      clearBar: true,
    });
  });

  it('keeps individual chips for 1-3 plate strips when the previous stack is short', () => {
    expect(getPlateChange([10, 5], [5])).toEqual({
      unchangedCount: 0,
      remove: [5, 10],
      add: [5],
      clearBar: false,
    });
    expect(getPlateChange([10, 10, 5], [])).toEqual({
      unchangedCount: 0,
      remove: [5, 10, 10],
      add: [],
      clearBar: false,
    });
  });

  it('keeps individual chips when a shared inner plate or pure addition remains', () => {
    expect(
      getPlateChange([10, 10, 5, 2.5], [10, 10, 5, 5, 0.5, 0.5, 0.5])
    ).toEqual({
      unchangedCount: 3,
      remove: [2.5],
      add: [5, 0.5, 0.5, 0.5],
      clearBar: false,
    });
    expect(getPlateChange([10, 10, 5, 5], [10, 5])).toEqual({
      unchangedCount: 1,
      remove: [5, 5, 10],
      add: [5],
      clearBar: false,
    });
    expect(getPlateChange([10, 10, 5, 5], [10, 10, 5, 5, 2.5])).toEqual({
      unchangedCount: 4,
      remove: [],
      add: [2.5],
      clearBar: false,
    });
    expect(getPlateChange([10, 10, 5, 5], [10, 10, 5, 5])).toEqual({
      unchangedCount: 4,
      remove: [],
      add: [],
      clearBar: false,
    });
  });
});

describe('formatPlateChangeAccessibilityLabel clearBar summaries', () => {
  it('describes clearing both sides then adding the new plates', () => {
    const change = getPlateChange([10, 10, 5, 5, 0.5, 0.5, 0.5], [5]);
    const label = formatPlateChangeAccessibilityLabel(change);
    expect(label).toBe(
      `${CLEAR_BAR_ACCESSIBILITY_PREFIX} Then each side: add 5 kg.`
    );
    expect(label).not.toMatch(/remove/i);
  });

  it('joins multiple added plates after the clear-bar prefix', () => {
    const change = getPlateChange([10, 10, 5, 5], [5, 0.5, 0.5, 0.5]);
    expect(formatPlateChangeAccessibilityLabel(change)).toBe(
      `${CLEAR_BAR_ACCESSIBILITY_PREFIX} Then each side: add 5, 0.5, 0.5, 0.5 kg.`
    );
  });

  it('describes only clearing both sides when the target is the empty bar', () => {
    const change = getPlateChange([10, 10, 5, 5], []);
    const label = formatPlateChangeAccessibilityLabel(change);
    expect(label).toBe(CLEAR_BAR_ACCESSIBILITY_PREFIX);
    expect(label.toLowerCase()).toContain('both sides');
    expect(label).not.toMatch(/each side|add|remove/i);
  });

  it('keeps existing per-side labels compatible when clearBar is omitted or false', () => {
    expect(formatPlateChangeAccessibilityLabel({ remove: [], add: [10] })).toBe(
      'Each side: add 10 kg.'
    );
    expect(
      formatPlateChangeAccessibilityLabel({
        remove: [2.5],
        add: [5, 0.5, 0.5, 0.5],
      })
    ).toBe('Each side: remove 2.5 kg. Add 5, 0.5, 0.5, 0.5 kg.');
    expect(formatPlateChangeAccessibilityLabel({ remove: [], add: [] })).toBe(
      'Each side: no plate change.'
    );
    expect(
      formatPlateChangeAccessibilityLabel({
        clearBar: false,
        remove: [5, 10],
        add: [5],
      })
    ).toBe('Each side: remove 5, 10 kg. Add 5 kg.');
  });
});
