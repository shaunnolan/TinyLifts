import {
  buildStationShiftPlan,
  describePlatesForUnload,
  describePlatesPerSide,
} from '../program/stationShift';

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
    expect(plan.header).toBe('Moving from Squat to Bench press');
    expect(plan.directive).toBe('Drop weight down: Strip bar to empty');
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          'Remove all plates: slide off the 5 kg and 20 kg plates per side · return plates to tree'
      )
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) => step.text === 'Lower J-cups to #9, safeties to #5'
      )
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) => step.text === 'Roll flat bench into rack'
      )
    ).toBe(true);
    // Empty-bar next target omits the redundant Load card.
    expect(plan.steps.map((step) => step.id)).toEqual([
      'unload',
      'pins',
      'setup',
    ]);
    expect(plan.steps.some((step) => step.kind === 'load')).toBe(false);
    expect(
      plan.steps.some((step) => /pairs per side/i.test(step.text))
    ).toBe(false);
    expect(plan.statusLine).toBe(
      'Next: Bench press — Empty bar (5 reps × 20 kg)'
    );
    expect(plan.ctaLabel).toBe('Continue to Bench press');
    expect(plan.nextPlatesPerSideKg).toEqual([]);
    expect(plan.nextIsEmptyBar).toBe(true);
  });

  it('updates the bench setup instruction for Separate station', () => {
    const plan = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 70,
      toWeightKg: 20,
      environment: 'separate-station',
    });

    expect(plan.environment).toBe('separate-station');
    expect(
      plan.steps.some((step) => step.text === 'Move to bench station')
    ).toBe(true);
    expect(
      plan.steps.some((step) => step.text === 'Roll flat bench into rack')
    ).toBe(false);
  });

  it.each([
    ['same-rack', 'Clear standing space inside rack'],
    ['separate-station', 'Move to press station'],
  ] as const)(
    'uses exercise-specific setup for Squat to Overhead Press in %s',
    (environment, expectedSetup) => {
      const plan = buildStationShiftPlan({
        fromLiftId: 'squat',
        toLiftId: 'overhead-press',
        fromWeightKg: 70,
        toWeightKg: 20,
        environment,
      });

      expect(plan.scenario).toBe('weight-drop');
      expect(plan.header).toBe('Moving from Squat to Overhead press');
      expect(
        plan.steps.some(
          (step) => step.text === 'Set J-cups to #11, safeties to #5'
        )
      ).toBe(true);
      expect(plan.steps.some((step) => step.text === expectedSetup)).toBe(
        true
      );
      expect(plan.steps.some((step) => /bench/i.test(step.text))).toBe(false);
      expect(plan.steps.some((step) => step.kind === 'load')).toBe(false);
      expect(plan.statusLine).toBe(
        'Next: Overhead press — Empty bar (5 reps × 20 kg)'
      );
      expect(plan.ctaLabel).toBe('Continue to Overhead press');
    }
  );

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
        /Unload rack bar completely: remove the 5 kg and 20 kg plates per side/.test(
          step.text
        )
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
    expect(plan.steps.some((step) => /pairs per side/i.test(step.text))).toBe(
      false
    );
    expect(plan.nextPlatesPerSideKg).toEqual([20]);
    expect(plan.statusLine).toBe('Next: Deadlift — 5 reps × 60 kg');
  });

  it('builds a Direct Transfer / Re-use plan without a redundant Load card', () => {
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
    expect(plan.steps.map((step) => step.id)).toEqual(['pins', 'setup']);
    expect(
      plan.steps.some((step) => /Keep current plates on/.test(step.text))
    ).toBe(false);
    expect(
      plan.steps.some((step) => step.text === 'Move to barbell row station')
    ).toBe(true);
    expect(
      plan.steps.some((step) => step.text === 'Set J-cups to #9, safeties to #5')
    ).toBe(true);
    expect(plan.nextPlatesPerSideKg).toEqual([10]);
    expect(plan.statusLine).toBe('Next: Barbell row — 5 reps × 40 kg');
    expect(plan.ctaLabel).toBe('Continue to Barbell row');
  });

  it('clears the flat bench only when moving FROM Bench Press in the same rack', () => {
    const sameRack = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'barbell-row',
      fromWeightKg: 40,
      toWeightKg: 40,
      environment: 'same-rack',
    });
    expect(
      sameRack.steps.some(
        (step) => step.text === 'Clear flat bench from rack'
      )
    ).toBe(true);

    const separate = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'barbell-row',
      fromWeightKg: 40,
      toWeightKg: 40,
      environment: 'separate-station',
    });
    expect(
      separate.steps.some((step) =>
        /Clear flat bench from rack/.test(step.text)
      )
    ).toBe(false);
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
      plan.steps.some(
        (step) =>
          step.text ===
          'Raise J-cups to collarbone height (#11) · safeties to #5'
      )
    ).toBe(true);
    expect(
      plan.steps.some((step) => step.text === 'Clear flat bench from rack')
    ).toBe(true);
    expect(plan.steps.some((step) => step.kind === 'load')).toBe(false);
    expect(plan.statusLine).toBe(
      'Next: Overhead press — Empty bar (5 reps × 20 kg)'
    );
    expect(plan.ctaLabel).toBe('Continue to Overhead press');
    expect(plan.nextPlatesPerSideKg).toEqual([]);

    const separate = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'overhead-press',
      fromWeightKg: 20,
      toWeightKg: 20,
      environment: 'separate-station',
    });
    expect(
      separate.steps.some((step) => step.text === 'Move to press station')
    ).toBe(true);
    expect(
      separate.steps.some((step) => /Clear flat bench from rack/.test(step.text))
    ).toBe(false);
  });

  it('writes the empty-bar ground-platform target as reps × weight', () => {
    const plan = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'deadlift',
      fromWeightKg: 70,
      toWeightKg: 20,
      environment: 'same-rack',
      nextReps: 5,
    });

    expect(plan.scenario).toBe('floor-platform');
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          'Next target: Deadlift empty bar (5 reps × 20 kg) · set up ground bar empty'
      )
    ).toBe(true);
    expect(plan.statusLine).toBe(
      'Next: Deadlift — Empty bar (5 reps × 20 kg)'
    );
  });

  it('describes per-side plates without double-counting pairs', () => {
    expect(describePlatesPerSide([20, 5])).toBe('20 kg and 5 kg plates');
    expect(describePlatesPerSide([20])).toBe('20 kg plate');
    expect(describePlatesPerSide([])).toBe('no plates');
  });

  it('lists [20, 5] unload plates in physical outer-to-inner order', () => {
    expect(describePlatesForUnload([20, 5])).toBe('5 kg and 20 kg plates');

    const weightDrop = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'bench-press',
      fromWeightKg: 70,
      fromPlatesPerSideKg: [20, 5],
      toWeightKg: 20,
      environment: 'same-rack',
    });
    expect(
      weightDrop.steps.find((step) => step.id === 'unload')?.text
    ).toBe(
      'Remove all plates: slide off the 5 kg and 20 kg plates per side · return plates to tree'
    );

    const floorPlatform = buildStationShiftPlan({
      fromLiftId: 'squat',
      toLiftId: 'deadlift',
      fromWeightKg: 70,
      fromPlatesPerSideKg: [20, 5],
      toWeightKg: 60,
      environment: 'same-rack',
    });
    expect(
      floorPlatform.steps.find((step) => step.id === 'unload')?.text
    ).toBe(
      'Unload rack bar completely: remove the 5 kg and 20 kg plates per side · leave station tidy'
    );

    const benchToPress = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'overhead-press',
      fromWeightKg: 70,
      fromPlatesPerSideKg: [20, 5],
      toWeightKg: 20,
      environment: 'same-rack',
    });
    expect(benchToPress.steps.find((step) => step.id === 'unload')?.text).toBe(
      'Remove all plates: slide off the 5 kg and 20 kg plates per side · strip bench bar to empty (20 kg)'
    );
  });

  it('keeps singular and duplicate plate wording natural when unloading', () => {
    expect(describePlatesForUnload([20])).toBe('20 kg plate');
    expect(describePlatesForUnload([20, 20, 5])).toBe(
      '5 kg and 20 kg × 2 plates'
    );
    expect(describePlatesForUnload([])).toBe('no plates');
  });
});
