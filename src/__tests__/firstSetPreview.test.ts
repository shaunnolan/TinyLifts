import { FIRST_SET_LABELS } from '../copy/activeSetCopy';
import {
  formatFirstSetCardTitle,
  formatRepsWeight,
} from '../copy/format';
import { getFirstSetPreview } from '../program/firstSetPreview';
import {
  generateWarmupRamp,
  shouldShowEmptyBarPrimerCue,
} from '../program/warmup';
import {
  DEFAULT_COMMERCIAL_PLATES,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';

function commercialProfile(
  overrides: Partial<EquipmentSettings> = {}
) {
  return deriveEquipmentConfig({
    ...cloneDefaultSettings().equipment,
    environment: 'commercial',
    ...overrides,
  });
}

describe('First-set preview', () => {
  it('uses the first scaled warm-up and prefers non-fractional plates', () => {
    const profile = commercialProfile({
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    const preview = getFirstSetPreview({
      liftId: 'squat',
      liftName: 'Squat',
      workWeightKg: 70,
      workReps: 5,
      barWeightKg: profile.barWeightKg,
      availablePlatesKg: profile.availablePlatesKg,
      platePairLimits: profile.platePairLimits,
    });

    expect(preview).toEqual({
      weightKg: 27,
      reps: 5,
      platesPerSide: [10],
      label: FIRST_SET_LABELS.firstWarmup,
    });
    expect(formatFirstSetCardTitle('Squat', preview.label)).toBe(
      'Squat — First warm-up'
    );
    expect(formatRepsWeight(preview.reps, preview.weightKg)).toBe(
      '5 reps × 27 kg'
    );
  });

  it('labels a bar-weight first set as the empty bar with a bare sleeve', () => {
    const profile = commercialProfile();
    const overheadPress = getFirstSetPreview({
      liftId: 'overhead-press',
      liftName: 'Overhead press',
      workWeightKg: 30,
      workReps: 5,
      barWeightKg: profile.barWeightKg,
      availablePlatesKg: profile.availablePlatesKg,
      platePairLimits: profile.platePairLimits,
    });

    expect(overheadPress).toEqual({
      weightKg: 20,
      reps: 5,
      platesPerSide: [],
      label: FIRST_SET_LABELS.emptyBar,
    });
    expect(
      formatFirstSetCardTitle('Overhead press', overheadPress.label)
    ).toBe('Overhead press — Empty bar');
    const overheadPressWarmups = generateWarmupRamp(30, {
      barWeightKg: profile.barWeightKg,
      availablePlatesKg: profile.availablePlatesKg,
      platePairLimits: profile.platePairLimits,
    });
    expect(
      shouldShowEmptyBarPrimerCue({
        liftId: 'overhead-press',
        liftName: 'Overhead press',
        barWeightKg: profile.barWeightKg,
        warmups: overheadPressWarmups,
      })
    ).toBe(false);

    const emptyBarWork = getFirstSetPreview({
      liftId: 'squat',
      liftName: 'Squat',
      workWeightKg: 20,
      workReps: 5,
      barWeightKg: profile.barWeightKg,
      availablePlatesKg: profile.availablePlatesKg,
      platePairLimits: profile.platePairLimits,
    });
    expect(emptyBarWork).toEqual({
      weightKg: 20,
      reps: 5,
      platesPerSide: [],
      label: FIRST_SET_LABELS.emptyBar,
    });
  });

  it('previews a loaded warm-up for a heavy deadlift', () => {
    const profile = commercialProfile();
    expect(
      getFirstSetPreview({
        liftId: 'deadlift',
        liftName: 'Deadlift',
        workWeightKg: 100,
        workReps: 5,
        barWeightKg: profile.barWeightKg,
        availablePlatesKg: profile.availablePlatesKg,
        platePairLimits: profile.platePairLimits,
      })
    ).toEqual({
      weightKg: 40,
      reps: 5,
      platesPerSide: [10],
      label: FIRST_SET_LABELS.firstWarmup,
    });
  });

  it('falls back to the first work set when no warm-up can load below work weight', () => {
    const profile = commercialProfile({
      commercialPlates: [1.25],
    });
    const preview = getFirstSetPreview({
      liftId: 'squat',
      liftName: 'Squat',
      workWeightKg: 22.5,
      workReps: 5,
      barWeightKg: profile.barWeightKg,
      availablePlatesKg: profile.availablePlatesKg,
      platePairLimits: profile.platePairLimits,
    });

    expect(preview).toEqual({
      weightKg: 22.5,
      reps: 5,
      platesPerSide: [1.25],
      label: FIRST_SET_LABELS.firstWorkSet,
    });
    expect(formatFirstSetCardTitle('Squat', preview.label)).toBe(
      'Squat — First work set'
    );
  });

  it('respects active Home rack pair limits in the plate preview', () => {
    const profile = deriveEquipmentConfig({
      ...cloneDefaultSettings().equipment,
      environment: 'home',
    });
    const preview = getFirstSetPreview({
      liftId: 'squat',
      liftName: 'Squat',
      workWeightKg: 70,
      workReps: 5,
      barWeightKg: profile.barWeightKg,
      availablePlatesKg: profile.availablePlatesKg,
      platePairLimits: profile.platePairLimits,
    });
    expect(preview.label).toBe(FIRST_SET_LABELS.firstWarmup);
    expect(preview.weightKg).toBe(30);
    expect(preview.platesPerSide).toEqual([5]);
  });

  it('uses the configured default commercial inventory when no profile is supplied', () => {
    const preview = getFirstSetPreview({
      liftId: 'bench-press',
      liftName: 'Bench press',
      workWeightKg: 20,
      workReps: 5,
      barWeightKg: 20,
      availablePlatesKg: [...DEFAULT_COMMERCIAL_PLATES],
    });
    expect(preview.label).toBe(FIRST_SET_LABELS.emptyBar);
    expect(preview.weightKg).toBe(20);
    expect(preview.platesPerSide).toEqual([]);
  });

  it('formats singular reps in the hero metric', () => {
    expect(formatRepsWeight(1, 27.5)).toBe('1 rep × 27.5 kg');
  });
});
