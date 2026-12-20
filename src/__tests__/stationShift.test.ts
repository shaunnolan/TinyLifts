import { buildStationShiftPlan } from '../program/stationShift';

describe('Station Shift scenarios', () => {
  it('builds a Weight Drop / Strip Down plan for Squat to Bench Press', () => {
    const plan = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 70,
      toWeightKg: 20,
      environment: 'same-rack',
    });

    expect(plan.scenario).toBe('weight-drop');
    expect(plan.header).toBe(
      'Station Shift: Moving from Squat to Bench Press'
    );
    expect(plan.directive).toBe('Drop weight down: Strip bar to empty');
    expect(
      plan.steps.some((step) =>
        /Remove all plates: slide off 20 kg and 5 kg pairs/.test(step.text)
      )
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) => step.text === 'Lower J-cups to #9, Safeties to #5'
      )
    ).toBe(true);
    expect(plan.steps.some((step) => step.text === 'Roll flat bench into rack')).toBe(
      true
    );
    expect(plan.statusLine).toBe(
      'Next: Bench Press — Empty Bar (20 kg × 5)'
    );
    expect(plan.ctaLabel).toBe('Continue to Bench Press');
    expect(plan.nextPlatesPerSideKg).toEqual([]);
    expect(plan.nextIsEmptyBar).toBe(true);
  });

  it('updates the bench setup instruction for Separate Station', () => {
    const plan = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 70,
      toWeightKg: 20,
      environment: 'separate-station',
    });

    expect(plan.environment).toBe('separate-station');
    expect(
      plan.steps.some((step) => step.text === 'Move to Flat Bench station')
    ).toBe(true);
    expect(plan.steps.some((step) => step.text === 'Roll flat bench into rack')).toBe(
      false
    );
  });

  it('builds a Moving to Floor / Platform plan for Squat to Deadlift', () => {
    const plan = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'deadlift',
      fromWeightKg: 70,
      toWeightKg: 60,
      environment: 'same-rack',
    });

    expect(plan.scenario).toBe('floor-platform');
    expect(plan.directive).toBe('Transition to ground platform.');
    expect(
      plan.steps.some((step) =>
        /Unload rack bar completely/.test(step.text)
      )
    ).toBe(true);
    expect(
      plan.steps.some((step) => /Move to floor platform/.test(step.text))
    ).toBe(true);
    expect(
      plan.steps.some((step) => /set up ground bar/.test(step.text))
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          'Next target: Deadlift 60 kg (20 kg big plates on ground bar)'
      )
    ).toBe(true);
    expect(plan.nextPlatesPerSideKg).toEqual([20]);
    expect(plan.statusLine).toBe('Next: Deadlift — 60 kg × 5 reps');
  });

  it('builds a Direct Transfer / Re-use plan when weight matches', () => {
    const plan = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'barbell-row',
      fromWeightKg: 40,
      toWeightKg: 40,
      environment: 'separate-station',
    });

    expect(plan.scenario).toBe('direct-transfer');
    expect(plan.directive).toBe(
      'Keep plates loaded (weight matches next target).'
    );
    expect(
      plan.steps.some((step) =>
        /Keep current plates on \(10 kg plate per side\)/.test(step.text)
      )
    ).toBe(true);
    expect(
      plan.steps.some((step) => step.text === 'Move to Barbell Row station')
    ).toBe(true);
    expect(plan.nextPlatesPerSideKg).toEqual([10]);
    expect(plan.ctaLabel).toBe('Continue to Barbell Row');
  });

  it('builds a Bench-to-Overhead Press rack shift plan', () => {
    const plan = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'overhead-press',
      fromWeightKg: 20,
      toWeightKg: 20,
      environment: 'same-rack',
    });

    expect(plan.scenario).toBe('bench-to-overhead-press');
    expect(plan.directive).toBe(
      'Raise J-cups to collarbone height (#11). Empty bar setup.'
    );
    expect(
      plan.steps.some((step) =>
        /Raise J-cups to collarbone height \(#11\)/.test(step.text)
      )
    ).toBe(true);
    expect(plan.statusLine).toBe(
      'Next: Overhead Press — Empty Bar (20 kg × 5)'
    );
    expect(plan.ctaLabel).toBe('Continue to Overhead Press');
    expect(plan.nextPlatesPerSideKg).toEqual([]);
  });
});
