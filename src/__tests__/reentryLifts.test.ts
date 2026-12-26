import {
  getReentryLiftIds,
  getReentryLiftSuggestion,
  getReentryProgramSuggestions,
  getReentryWorkoutLiftGroups,
} from '../program/reentryLifts';
import {
  cloneDefaultSettings,
  deriveEquipmentConfig,
} from '../settings/settings';

function defaultConfig() {
  return deriveEquipmentConfig(cloneDefaultSettings().equipment);
}

describe('Re-entry program lift helpers', () => {
  it('groups the actual StrongLifts 5x5 Workout A/B lifts and dedupes Squat under A', () => {
    const groups = getReentryWorkoutLiftGroups('stronglifts-5x5');
    expect(groups).toEqual([
      {
        workoutId: 'A',
        liftIds: ['squat', 'bench-press', 'barbell-row'],
      },
      {
        workoutId: 'B',
        liftIds: ['overhead-press', 'deadlift'],
      },
    ]);
    expect(getReentryLiftIds('stronglifts-5x5')).toEqual([
      'squat',
      'bench-press',
      'barbell-row',
      'overhead-press',
      'deadlift',
    ]);
  });

  it('uses Starting Strength actual lifts instead of hardcoding other program days', () => {
    expect(getReentryWorkoutLiftGroups('starting-strength')).toEqual([
      {
        workoutId: 'A',
        liftIds: ['squat', 'bench-press', 'deadlift'],
      },
      {
        workoutId: 'B',
        liftIds: ['overhead-press', 'power-clean'],
      },
    ]);
    const ids = getReentryLiftIds('starting-strength');
    expect(ids).toContain('power-clean');
    expect(ids).not.toContain('barbell-row');
  });

  it('computes baseline-clamped current weights and per-lift suggestions', () => {
    const config = defaultConfig();
    expect(
      getReentryLiftSuggestion('squat', {
        liftWeights: {},
        equipmentConfig: config,
        dropPct: 0.1,
      })
    ).toEqual({
      liftId: 'squat',
      currentWeightKg: 20,
      suggestedWeightKg: 20,
    });

    expect(
      getReentryLiftSuggestion('squat', {
        liftWeights: { squat: 70 },
        equipmentConfig: config,
        dropPct: 0.1,
      })
    ).toEqual({
      liftId: 'squat',
      currentWeightKg: 70,
      suggestedWeightKg: 62.5,
    });

    const allBar = getReentryProgramSuggestions('stronglifts-5x5', {
      liftWeights: {
        squat: 20,
        'bench-press': 20,
        'barbell-row': 20,
        'overhead-press': 20,
        deadlift: 20,
      },
      equipmentConfig: config,
      dropPct: 0.1,
    });
    for (const suggestion of allBar) {
      expect(suggestion.currentWeightKg).toBe(20);
      expect(suggestion.suggestedWeightKg).toBe(20);
    }

    // Stored weights below the bar clamp to the bar.
    const clamped = getReentryLiftSuggestion('bench-press', {
      liftWeights: { 'bench-press': 15 },
      equipmentConfig: config,
      dropPct: 0.1,
    });
    expect(clamped.currentWeightKg).toBe(20);
    expect(clamped.suggestedWeightKg).toBe(20);
  });
});
