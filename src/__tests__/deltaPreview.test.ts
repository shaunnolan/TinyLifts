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
    expect(preview.title).toBe('Up next: Squat • Work set 1 of 5');
    expect(preview.instruction).toBe(
      'Keep current weight on bar for Set 2'
    );
    expect(preview.accessibilityLabel).toBe(
      'Keep current weight on bar for Set 2'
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
    expect(preview.instruction).toBe('Next change: + 2.5 kg per side');
    expect(preview.addPerSideKg).toBe(2.5);
    expect(preview.removePerSideKg).toBe(0);
    expect(preview.targetWeightKg).toBe(25);
  });

  it('computes a removal per-side change with the LIFO solver', () => {
    const preview = buildDeltaPreview({
      upcomingSet,
      currentWeightKg: 40,
      currentPlatesPerSideKg: [10],
      nextWeightKg: 20,
    });

    expect(preview.change).toBe('decrease');
    expect(preview.instruction).toBe('Next change: - 10 kg per side');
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
      'Next change: - 20 kg, + 10 kg per side'
    );
  });

  it('surfaces the nearest-achievable rounding note', () => {
    const preview = buildDeltaPreview({
      upcomingSet,
      currentWeightKg: 20,
      nextWeightKg: 73,
    });

    expect(preview.targetWeightKg).toBe(72.5);
    expect(preview.roundedNote).toBe(
      'Loading 72.5 kg instead of 73 kg (nearest available)'
    );
    expect(preview.accessibilityLabel).toContain(preview.roundedNote);
  });
});
