import {
  formatStationCtaLabel,
  formatStationShiftHeader,
  formatStationStatusLine,
  sentenceCaseLiftName,
} from '../copy/format';
import {
  STATION_SHIFT_COPY,
  STATION_SHIFT_POLICY,
} from '../copy/stationShiftCopy';
import {
  buildStationShiftPlan,
  describePlatesForUnload,
  describePlatesPerSide,
} from '../program/stationShift';

const squatName = sentenceCaseLiftName('squat');
const benchPressName = sentenceCaseLiftName('bench-press');
const overheadPressName = sentenceCaseLiftName('overhead-press');
const barbellRowName = sentenceCaseLiftName('barbell-row');
const deadliftName = sentenceCaseLiftName('deadlift');

const lowerFirst = (value: string) =>
  value.charAt(0).toLowerCase() + value.slice(1);

const plateWeight = (weightKg: number) =>
  STATION_SHIFT_COPY.plates.weightKg(weightKg);
const platePairSeparator = STATION_SHIFT_COPY.plates.pairSeparator;
const plateSingular = STATION_SHIFT_COPY.plates.singleSuffix;
const platePlural = STATION_SHIFT_COPY.plates.pluralSuffix;
const unloadPlates20And5 = `${plateWeight(5)}${platePairSeparator}${plateWeight(
  20
)}${platePlural}`;

const bannedStepPhrasePattern = new RegExp(
  STATION_SHIFT_POLICY.bannedStepPhrases.join('|'),
  'i'
);
const benchMentionPattern = new RegExp(
  STATION_SHIFT_POLICY.benchMentionTerm,
  'i'
);
const legacyPhrasePattern = new RegExp(
  STATION_SHIFT_POLICY.legacyPhrases.join('|'),
  'i'
);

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
      formatStationShiftHeader(squatName, benchPressName)
    );
    expect(plan.directive).toBe(
      STATION_SHIFT_COPY.directives.weightDropEmpty
    );
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          STATION_SHIFT_COPY.steps.weightDropUnloadAll(unloadPlates20And5)
      )
    ).toBe(true);
    expect(
      plan.steps.some((step) => step.text === STATION_SHIFT_COPY.pins.benchPress)
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) => step.text === STATION_SHIFT_COPY.setup.rollBenchIntoRack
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
      plan.steps.some((step) => bannedStepPhrasePattern.test(step.text))
    ).toBe(false);
    expect(plan.statusLine).toBe(
      formatStationStatusLine({
        liftName: benchPressName,
        reps: 5,
        weightKg: 20,
        isEmptyBar: true,
      })
    );
    expect(plan.ctaLabel).toBe(formatStationCtaLabel(benchPressName));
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
      plan.steps.some(
        (step) => step.text === STATION_SHIFT_COPY.setup.moveToBenchStation
      )
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) => step.text === STATION_SHIFT_COPY.setup.rollBenchIntoRack
      )
    ).toBe(false);
  });

  it.each([
    ['same-rack', STATION_SHIFT_COPY.setup.clearStandingSpace],
    ['separate-station', STATION_SHIFT_COPY.setup.moveToPressStation],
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
      expect(plan.header).toBe(
        formatStationShiftHeader(squatName, overheadPressName)
      );
      expect(
        plan.steps.some(
          (step) => step.text === STATION_SHIFT_COPY.pins.overheadPress
        )
      ).toBe(true);
      expect(plan.steps.some((step) => step.text === expectedSetup)).toBe(
        true
      );
      expect(
        plan.steps.some((step) => benchMentionPattern.test(step.text))
      ).toBe(false);
      expect(plan.steps.some((step) => step.kind === 'load')).toBe(false);
      expect(plan.statusLine).toBe(
        formatStationStatusLine({
          liftName: overheadPressName,
          reps: 5,
          weightKg: 20,
          isEmptyBar: true,
        })
      );
      expect(plan.ctaLabel).toBe(formatStationCtaLabel(overheadPressName));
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
    expect(plan.directive).toBe(
      STATION_SHIFT_COPY.directives.floorPlatform
    );
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          STATION_SHIFT_COPY.steps.floorUnloadWithPlates(unloadPlates20And5)
      )
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          STATION_SHIFT_COPY.steps.floorPlatformSameRack(
            lowerFirst(deadliftName)
          )
      )
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          STATION_SHIFT_COPY.steps.floorTargetLoaded(
            deadliftName,
            60,
            STATION_SHIFT_COPY.groundBar.bigPlates(20)
          )
      )
    ).toBe(true);
    expect(
      plan.steps.some((step) => bannedStepPhrasePattern.test(step.text))
    ).toBe(false);
    expect(plan.nextPlatesPerSideKg).toEqual([20]);
    expect(plan.statusLine).toBe(
      formatStationStatusLine({
        liftName: deadliftName,
        reps: 5,
        weightKg: 60,
        isEmptyBar: false,
      })
    );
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
      STATION_SHIFT_COPY.directives.directTransferSame
    );
    expect(plan.steps.map((step) => step.id)).toEqual(['pins', 'setup']);
    expect(
      plan.steps.some((step) => legacyPhrasePattern.test(step.text))
    ).toBe(false);
    expect(
      plan.steps.some(
        (step) =>
          step.text ===
          STATION_SHIFT_COPY.setup.moveToStation(lowerFirst(barbellRowName))
      )
    ).toBe(true);
    expect(
      plan.steps.some((step) => step.text === STATION_SHIFT_COPY.pins.barbellRow)
    ).toBe(true);
    expect(plan.nextPlatesPerSideKg).toEqual([10]);
    expect(plan.statusLine).toBe(
      formatStationStatusLine({
        liftName: barbellRowName,
        reps: 5,
        weightKg: 40,
        isEmptyBar: false,
      })
    );
    expect(plan.ctaLabel).toBe(formatStationCtaLabel(barbellRowName));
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
        (step) => step.text === STATION_SHIFT_COPY.setup.clearBenchFromRack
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
      separate.steps.some(
        (step) => step.text === STATION_SHIFT_COPY.setup.clearBenchFromRack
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
      STATION_SHIFT_COPY.directives.benchToOverheadPress
    );
    expect(
      plan.steps.some(
        (step) =>
          step.text === STATION_SHIFT_COPY.pins.benchToOverheadPress
      )
    ).toBe(true);
    expect(
      plan.steps.some(
        (step) => step.text === STATION_SHIFT_COPY.setup.clearBenchFromRack
      )
    ).toBe(true);
    expect(plan.steps.some((step) => step.kind === 'load')).toBe(false);
    expect(plan.statusLine).toBe(
      formatStationStatusLine({
        liftName: overheadPressName,
        reps: 5,
        weightKg: 20,
        isEmptyBar: true,
      })
    );
    expect(plan.ctaLabel).toBe(formatStationCtaLabel(overheadPressName));
    expect(plan.nextPlatesPerSideKg).toEqual([]);

    const separate = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'overhead-press',
      fromWeightKg: 20,
      toWeightKg: 20,
      environment: 'separate-station',
    });
    expect(
      separate.steps.some(
        (step) => step.text === STATION_SHIFT_COPY.setup.moveToPressStation
      )
    ).toBe(true);
    expect(
      separate.steps.some(
        (step) => step.text === STATION_SHIFT_COPY.setup.clearBenchFromRack
      )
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
          STATION_SHIFT_COPY.steps.floorTargetEmpty(deadliftName, 5, 20)
      )
    ).toBe(true);
    expect(plan.statusLine).toBe(
      formatStationStatusLine({
        liftName: deadliftName,
        reps: 5,
        weightKg: 20,
        isEmptyBar: true,
      })
    );
  });

  it('describes per-side plates without double-counting pairs', () => {
    expect(describePlatesPerSide([20, 5])).toBe(
      `${plateWeight(20)}${platePairSeparator}${plateWeight(
        5
      )}${platePlural}`
    );
    expect(describePlatesPerSide([20])).toBe(
      `${plateWeight(20)}${plateSingular}`
    );
    expect(describePlatesPerSide([])).toBe(STATION_SHIFT_COPY.plates.none);
  });

  it('lists [20, 5] unload plates in physical outer-to-inner order', () => {
    expect(describePlatesForUnload([20, 5])).toBe(unloadPlates20And5);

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
    ).toBe(STATION_SHIFT_COPY.steps.weightDropUnloadAll(unloadPlates20And5));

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
    ).toBe(STATION_SHIFT_COPY.steps.floorUnloadWithPlates(unloadPlates20And5));

    const benchToPress = buildStationShiftPlan({
      fromLiftId: 'bench-press',
      toLiftId: 'overhead-press',
      fromWeightKg: 70,
      fromPlatesPerSideKg: [20, 5],
      toWeightKg: 20,
      environment: 'same-rack',
    });
    expect(benchToPress.steps.find((step) => step.id === 'unload')?.text).toBe(
      STATION_SHIFT_COPY.steps.benchToOverheadUnload(unloadPlates20And5, 20)
    );
  });

  it('keeps singular and duplicate plate wording natural when unloading', () => {
    expect(describePlatesForUnload([20])).toBe(
      `${plateWeight(20)}${plateSingular}`
    );
    expect(describePlatesForUnload([20, 20, 5])).toBe(
      `${plateWeight(5)}${platePairSeparator}${STATION_SHIFT_COPY.plates.countedWeightKg(
        20,
        2
      )}${platePlural}`
    );
    expect(describePlatesForUnload([])).toBe(STATION_SHIFT_COPY.plates.none);
  });
});
