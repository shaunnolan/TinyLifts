import {
  formatDeltaInstruction,
  formatDeltaPreviewAccessibilityLabel,
  formatDeltaPreviewTitle,
  formatKeepCurrentWeightInstruction,
  formatRoundedWeightNote,
} from '../copy/format';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import { buildDeltaPreview } from '../rest/deltaPreview';

const upcomingSet = {
  liftName: 'Squat',
  role: 'work' as const,
  ordinal: 1,
  totalInRole: 5,
  reps: 5,
};

describe('Delta Preview', () => {
  it('keeps the current weight on the bar when the next set matches', () => {
    const preview = buildDeltaPreview({
      upcomingSet,
      setNumber: 2,
      currentWeightKg: 20,
    });

    expect(preview.change).toBe('keep');
    expect(preview.title).toBe(formatDeltaPreviewTitle('Squat', upcomingSet));
    expect(preview.instruction).toBe(
      formatDeltaInstruction({ change: 'keep', setNumber: 2 })
    );
    expect(preview.instruction).toBe(PLATE_CHANGE_COPY.noChange);
    expect(preview.instruction).not.toBe(formatKeepCurrentWeightInstruction(2));
    expect(preview.roundedNote).toBeNull();
    expect(preview.accessibilityLabel).toBe(
      formatDeltaPreviewAccessibilityLabel(preview.instruction, null)
    );
  });

  it('computes an additive per-side change with the LIFO solver', () => {
    const preview = buildDeltaPreview({
      upcomingSet,
      setNumber: 2,
      currentWeightKg: 20,
      nextWeightKg: 25,
    });

    expect(preview.change).toBe('increase');
    expect(preview.instruction).toBe(
      formatDeltaInstruction({ change: 'increase', addPerSideKg: 2.5 })
    );
    expect(preview.addPerSideKg).toBe(2.5);
    expect(preview.removePerSideKg).toBe(0);
    expect(preview.targetWeightKg).toBe(25);
    expect(preview.targetPlan.currentPlatesPerSideKg).toEqual([]);
    expect(preview.targetPlan.targetPlatesPerSideKg).toEqual([2.5]);
  });

  it('computes a removal per-side change with the LIFO solver', () => {
    const preview = buildDeltaPreview({
      upcomingSet,
      currentWeightKg: 40,
      currentPlatesPerSideKg: [10],
      nextWeightKg: 20,
    });

    expect(preview.change).toBe('decrease');
    expect(preview.instruction).toBe(
      formatDeltaInstruction({ change: 'decrease', removePerSideKg: 10 })
    );
    expect(preview.removePerSideKg).toBe(10);
  });

  it('describes a swap when plates come off and go back on', () => {
    const preview = buildDeltaPreview({
      upcomingSet: { ...upcomingSet, role: 'warmup', ordinal: 1, totalInRole: 1 },
      currentWeightKg: 60,
      currentPlatesPerSideKg: [20],
      nextWeightKg: 40,
    });

    expect(preview.change).toBe('swap');
    expect(preview.instruction).toBe(
      formatDeltaInstruction({
        change: 'swap',
        removePerSideKg: 20,
        addPerSideKg: 10,
      })
    );
    expect(preview.removePerSideKg).toBe(20);
    expect(preview.addPerSideKg).toBe(10);
  });

  it('surfaces the nearest-achievable rounding note', () => {
    const preview = buildDeltaPreview({
      upcomingSet,
      currentWeightKg: 20,
      nextWeightKg: 73,
    });

    expect(preview.targetWeightKg).toBe(72.5);
    expect(preview.roundedNote).toBe(formatRoundedWeightNote(72.5, 73));
    expect(preview.roundedNote).not.toBeNull();
    expect(preview.accessibilityLabel).toContain(preview.roundedNote);
    expect(preview.accessibilityLabel).toBe(
      formatDeltaPreviewAccessibilityLabel(
        preview.instruction,
        preview.roundedNote
      )
    );
  });
});
