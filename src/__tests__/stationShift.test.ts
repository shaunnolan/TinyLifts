import {
  formatRoundedWeightNote,
  formatSetSlotLabel,
  formatStationCtaLabel,
  formatStationFirstSetLabel,
  formatStationShiftHeader,
  formatStationStatusLine,
  sentenceCaseLiftName,
} from '../copy/format';
import {
  describePlatesForUnload,
  describePlatesPerSide,
  formatStationSourceBarName,
  STATION_SHIFT_COPY,
  STATION_SHIFT_POLICY,
} from '../copy/stationShiftCopy';
import {
  buildStationShiftPlan,
  StationEnvironment,
  StationShiftInput,
  StationShiftPlan,
} from '../program/stationShift';
import {
  expandPlanSets,
  generateSessionPlan,
  LiftId,
} from '../program/programEngine';
import { WorkingWeightsKg } from '../program/liftWeights';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';

const commercialConfig = deriveEquipmentConfig(
  DEFAULT_APP_SETTINGS.equipment
);
const commercialOptions = {
  barWeightKg: commercialConfig.barWeightKg,
  availablePlatesKg: commercialConfig.availablePlatesKg,
  platePairLimits: commercialConfig.platePairLimits,
};

const squatName = sentenceCaseLiftName('squat');
const benchPressName = sentenceCaseLiftName('bench-press');
const overheadPressName = sentenceCaseLiftName('overhead-press');
const barbellRowName = sentenceCaseLiftName('barbell-row');
const deadliftName = sentenceCaseLiftName('deadlift');

const lowerNames = {
  squat: sentenceCaseLiftName('squat').split(' ')[0].toLowerCase(),
  benchPress: 'bench press',
  overheadPress: 'overhead press',
  barbellRow: 'barbell row',
  deadlift: 'deadlift',
} as const;

const hardwarePattern = STATION_SHIFT_POLICY.bannedHardwarePattern;
const separateStationPattern =
  STATION_SHIFT_POLICY.bannedSeparateStationPattern;
const benchMentionPattern = new RegExp(
  STATION_SHIFT_POLICY.benchMentionTerm,
  'i'
);
const legacyPhrasePattern = new RegExp(
  STATION_SHIFT_POLICY.legacyPhrases.join('|'),
  'i'
);

function buildPlan(
  input: Omit<
    StationShiftInput,
    | 'barWeightKg'
    | 'availablePlatesKg'
    | 'platePairLimits'
  > &
    Partial<
      Pick<
        StationShiftInput,
        'barWeightKg' | 'availablePlatesKg' | 'platePairLimits'
      >
    >
): StationShiftPlan {
  return buildStationShiftPlan({
    ...commercialOptions,
    ...input,
  });
}

function firstSetFor(
  liftId: LiftId,
  workoutId: 'A' | 'B' = 'A',
  liftWeights: WorkingWeightsKg = {}
) {
  const sessionPlan = generateSessionPlan(
    'stronglifts-5x5',
    workoutId,
    'full',
    commercialOptions,
    liftWeights
  );
  const set = expandPlanSets(sessionPlan, liftWeights).find(
    (entry) => entry.liftId === liftId
  );
  if (!set) {
    throw new Error(`No planned set for ${liftId} in workout ${workoutId}`);
  }
  return set;
}

function planForFirstSet(params: {
  fromLiftId: LiftId;
  toLiftId: LiftId;
  fromWeightKg: number;
  environment: StationEnvironment;
  workoutId?: 'A' | 'B';
  liftWeights?: WorkingWeightsKg;
  fromPlatesPerSideKg?: readonly number[];
}): StationShiftPlan {
  const firstSet = firstSetFor(
    params.toLiftId,
    params.workoutId ?? 'A',
    params.liftWeights
  );
  return buildPlan({
    fromLiftId: params.fromLiftId,
    toLiftId: params.toLiftId,
    fromWeightKg: params.fromWeightKg,
    fromPlatesPerSideKg: params.fromPlatesPerSideKg,
    toWeightKg: firstSet.weightKg,
    nextReps: firstSet.reps,
    nextSetRole: firstSet.role,
    nextSetOrdinal: firstSet.ordinal,
    environment: params.environment,
  });
}

function planTexts(plan: StationShiftPlan): string[] {
  return [
    plan.header,
    plan.directive,
    plan.statusLine,
    plan.ctaLabel,
    ...plan.steps.map((step) => step.text),
  ];
}

function stepKinds(plan: StationShiftPlan): string[] {
  return plan.steps.map((step) => step.kind);
}

describe('Station Shift scenario matrix', () => {
  describe('Squat -> Bench press / Squat -> Overhead press (Rack -> Rack)', () => {
    it('sets up bench press with the empty bar when both bars are empty (Same rack and Separate station)', () => {
      for (const environment of [
        'same-rack',
        'separate-station',
      ] as const) {
        const plan = planForFirstSet({
          fromLiftId: 'squat',
          toLiftId: 'bench-press',
          fromWeightKg: 20,
          environment,
        });

        expect(plan.nextIsEmptyBar).toBe(true);
        expect(plan.nextSetLabel).toBe(
          formatStationFirstSetLabel({
            isEmptyBar: true,
            role: 'work',
            ordinal: 1,
          })
        );
        expect(plan.directive).toBe(
          STATION_SHIFT_COPY.directives.rackToRack.setupEmptyBar(
            lowerNames.benchPress
          )
        );
        expect(plan.directive).toBe('Set up bench press with the empty bar.');
        expect(plan.header).toBe(
          formatStationShiftHeader(squatName, benchPressName)
        );
        expect(plan.nextSetRole).toBe('work');
        expect(plan.nextSetOrdinal).toBe(1);
        expect(plan.steps).toHaveLength(2);
        expect(stepKinds(plan)).toEqual(['setup', 'setup']);
        expect(plan.steps.some((step) => step.kind === 'load')).toBe(false);
        expect(plan.statusLine).toBe(
          formatStationStatusLine({
            liftName: benchPressName,
            reps: 5,
            weightKg: 20,
            isEmptyBar: true,
            role: 'work',
            ordinal: 1,
          })
        );
        expect(plan.statusLine).toBe(
          'Next: Bench press — Empty bar (5 reps × 20 kg)'
        );
        expect(plan.ctaLabel).toBe(formatStationCtaLabel(benchPressName));

        if (environment === 'same-rack') {
          expect(plan.steps.map((step) => step.text)).toEqual([
            STATION_SHIFT_COPY.steps.barAlreadyEmpty(20),
            STATION_SHIFT_COPY.setup.rollBenchIntoRack,
          ]);
        } else {
          expect(plan.steps.map((step) => step.text)).toEqual([
            STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty('squat bar', 20),
            STATION_SHIFT_COPY.setup.moveToBenchStation,
          ]);
          expect(plan.directive).not.toMatch(separateStationPattern);
          plan.steps.forEach((step) => {
            expect(step.text).not.toMatch(separateStationPattern);
            expect(
              STATION_SHIFT_POLICY.bannedSeparateStationStepKinds
            ).not.toContain(step.kind);
          });
        }
      }
    });

    it.each(['same-rack', 'separate-station'] as const)(
      'sets up overhead press with the empty bar without mentioning a bench in %s',
      (environment) => {
        const plan = planForFirstSet({
          fromLiftId: 'squat',
          toLiftId: 'overhead-press',
          fromWeightKg: 20,
          environment,
          workoutId: 'B',
        });

        expect(plan.directive).toBe(
          STATION_SHIFT_COPY.directives.rackToRack.setupEmptyBar(
            lowerNames.overheadPress
          )
        );
        expect(stepKinds(plan)).toEqual(['setup', 'setup']);
        expect(plan.steps.some((step) => step.kind === 'load')).toBe(false);
        expect(plan.statusLine).toBe(
          formatStationStatusLine({
            liftName: overheadPressName,
            reps: 5,
            weightKg: 20,
            isEmptyBar: true,
            role: 'work',
            ordinal: 1,
          })
        );

        if (environment === 'same-rack') {
          expect(plan.steps.map((step) => step.text)).toEqual([
            STATION_SHIFT_COPY.steps.barAlreadyEmpty(20),
            STATION_SHIFT_COPY.setup.clearStandingSpace,
          ]);
        } else {
          expect(plan.steps.map((step) => step.text)).toEqual([
            STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty('squat bar', 20),
            STATION_SHIFT_COPY.setup.moveToPressStation,
          ]);
        }

        expect(planTexts(plan).join('\n')).not.toMatch(benchMentionPattern);
        expect(planTexts(plan).join('\n')).not.toMatch(hardwarePattern);
      }
    );

    it('adjusts from an empty bar to a loaded target (Same rack and Separate station)', () => {
      const expectedPlates = describePlatesPerSide([5]);

      const sameRack = buildPlan({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 20,
        toWeightKg: 30,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      });
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
          lowerNames.benchPress
        )
      );
      expect(stepKinds(sameRack)).toEqual(['setup', 'setup', 'load']);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.barAlreadyEmpty(20),
        STATION_SHIFT_COPY.setup.rollBenchIntoRack,
        STATION_SHIFT_COPY.steps.addPerSide(
          expectedPlates,
          30,
          lowerNames.benchPress
        ),
      ]);
      expect(sameRack.statusLine).toBe(
        formatStationStatusLine({
          liftName: benchPressName,
          reps: 5,
          weightKg: 30,
          isEmptyBar: false,
          role: 'warmup',
          ordinal: 1,
        })
      );
      expect(sameRack.statusLine).toBe(
        'Next: Bench press — Warm-up 1 (5 reps × 30 kg)'
      );

      const separate = buildPlan({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 20,
        toWeightKg: 30,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
        environment: 'separate-station',
      });
      expect(separate.directive).toBe(
        STATION_SHIFT_COPY.directives.separateStation.moveToStationForLift(
          STATION_SHIFT_COPY.stations.bench,
          lowerNames.benchPress
        )
      );
      expect(stepKinds(separate)).toEqual(['setup', 'setup', 'load']);
      expect(separate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty('squat bar', 20),
        STATION_SHIFT_COPY.setup.moveToBenchStation,
        STATION_SHIFT_COPY.steps.addPerSide(
          expectedPlates,
          30,
          lowerNames.benchPress
        ),
      ]);
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
        expect(step.text).not.toMatch(/slide off\s+per side/i);
      });
    });

    it('strips to empty and omits the Load step when the target bar is empty', () => {
      const oldPlates = describePlatesForUnload([25]);

      const sameRack = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        environment: 'same-rack',
      });
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.stripToEmpty
      );
      expect(stepKinds(sameRack)).toEqual(['unload', 'setup']);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.removeAllToTree(oldPlates),
        STATION_SHIFT_COPY.setup.rollBenchIntoRack,
      ]);
      expect(sameRack.nextIsEmptyBar).toBe(true);
      expect(sameRack.statusLine).toBe(
        'Next: Bench press — Empty bar (5 reps × 20 kg)'
      );

      const separate = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        environment: 'separate-station',
      });
      expect(separate.directive).toBe(
        STATION_SHIFT_COPY.directives.separateStation.moveToStationForEmptyTarget(
          STATION_SHIFT_COPY.stations.bench
        )
      );
      expect(stepKinds(separate)).toEqual(['unload', 'setup']);
      expect(separate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadSourceBar('squat bar', oldPlates),
        STATION_SHIFT_COPY.setup.moveToBenchStation,
      ]);
      expect(separate.statusLine).toBe(
        'Next: Bench press — Empty bar (5 reps × 20 kg)'
      );
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
      });
    });

    it('keeps plates loaded for an exact match in Same rack only, while Separate station unloads, moves, and reloads', () => {
      const sameRack = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 50,
        environment: 'same-rack',
        liftWeights: { squat: 50, 'bench-press': 125 },
      });
      expect(sameRack.nextSetRole).toBe('warmup');
      expect(sameRack.nextSetOrdinal).toBe(1);
      expect(sameRack.nextPlatesPerSideKg).toEqual([15]);
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.keepLoaded
      );
      expect(sameRack.directive).toBe(
        'Keep plates loaded — weight matches next target.'
      );
      expect(stepKinds(sameRack)).toEqual(['keep', 'setup']);
      expect(
        STATION_SHIFT_COPY.stepKindLabels[sameRack.steps[0].kind]
      ).toBe('Keep');
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.keepPlates(
          describePlatesPerSide([15]),
          50,
          lowerNames.benchPress
        ),
        STATION_SHIFT_COPY.setup.rollBenchIntoRack,
      ]);
      expect(sameRack.statusLine).toBe(
        'Next: Bench press — Warm-up 1 (5 reps × 50 kg)'
      );

      const separate = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 50,
        environment: 'separate-station',
        liftWeights: { squat: 50, 'bench-press': 125 },
      });
      expect(separate.directive).toBe(
        STATION_SHIFT_COPY.directives.separateStation.unloadAndMoveToStation(
          STATION_SHIFT_COPY.stations.bench
        )
      );
      expect(stepKinds(separate)).toEqual(['unload', 'setup', 'load']);
      expect(separate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadSourceBar(
          'squat bar',
          describePlatesForUnload([15])
        ),
        STATION_SHIFT_COPY.setup.moveToBenchStation,
        STATION_SHIFT_COPY.steps.addPerSide(
          describePlatesPerSide([15]),
          50,
          lowerNames.benchPress
        ),
      ]);
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
        expect(
          STATION_SHIFT_POLICY.bannedSeparateStationStepKinds
        ).not.toContain(step.kind);
      });
    });

    it('uses Adjust plates for a true partial overlap in Same rack and never Adjust/Keep in Separate station', () => {
      // Squat 60 -> [20]; OHP Warm-up 1 @ 65 -> [20, 2.5] (partial add).
      const sameRackAdd = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'overhead-press',
        fromWeightKg: 60,
        environment: 'same-rack',
        workoutId: 'B',
        liftWeights: { 'overhead-press': 160 },
      });
      expect(sameRackAdd.nextSetRole).toBe('warmup');
      expect(sameRackAdd.nextPlatesPerSideKg).toEqual([20, 2.5]);
      expect(sameRackAdd.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
          lowerNames.overheadPress
        )
      );
      expect(stepKinds(sameRackAdd)).toEqual(['adjust', 'setup']);
      expect(
        STATION_SHIFT_COPY.stepKindLabels[sameRackAdd.steps[0].kind]
      ).toBe('↕ Adjust');
      const addStepText = STATION_SHIFT_COPY.steps.adjustPlates(
        '+ 2.5 kg per side (keep the 20 kg on the bar)',
        65,
        lowerNames.overheadPress
      );
      expect(sameRackAdd.steps.map((step) => step.text)).toEqual([
        addStepText,
        STATION_SHIFT_COPY.setup.clearStandingSpace,
      ]);
      expect(sameRackAdd.steps[0].text).toContain('per side');
      expect(sameRackAdd.steps[0].text).toContain('65 kg');
      expect(planTexts(sameRackAdd).join('\n')).not.toMatch(benchMentionPattern);

      // Partial overlap that removes a plate keeps the true minus sign.
      const sameRackRemove = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        fromPlatesPerSideKg: [20, 5],
        environment: 'same-rack',
        liftWeights: { 'bench-press': 150 },
      });
      expect(sameRackRemove.nextSetRole).toBe('warmup');
      expect(sameRackRemove.nextPlatesPerSideKg).toEqual([20]);
      expect(sameRackRemove.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
          lowerNames.benchPress
        )
      );
      expect(stepKinds(sameRackRemove)).toEqual(['adjust', 'setup']);
      expect(sameRackRemove.steps[0].text).toBe(
        STATION_SHIFT_COPY.steps.adjustPlates(
          '− 5 kg per side',
          60,
          lowerNames.benchPress
        )
      );
      expect(sameRackRemove.steps[0].text).toContain('−');
      expect(sameRackRemove.steps[0].text).not.toContain('- 5 kg');

      // Separate station always unloads, moves, and loads instead of Adjust.
      const separate = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'overhead-press',
        fromWeightKg: 60,
        environment: 'separate-station',
        workoutId: 'B',
        liftWeights: { 'overhead-press': 160 },
      });
      expect(separate.directive).toBe(
        STATION_SHIFT_COPY.directives.separateStation.unloadAndMoveToStation(
          STATION_SHIFT_COPY.stations.press
        )
      );
      expect(stepKinds(separate)).toEqual(['unload', 'setup', 'load']);
      expect(separate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadSourceBar(
          'squat bar',
          describePlatesForUnload([20])
        ),
        STATION_SHIFT_COPY.setup.moveToPressStation,
        STATION_SHIFT_COPY.steps.addPerSide(
          describePlatesPerSide([20, 2.5]),
          65,
          lowerNames.overheadPress
        ),
      ]);
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
        expect(
          STATION_SHIFT_POLICY.bannedSeparateStationStepKinds
        ).not.toContain(step.kind);
      });
      expect(planTexts(separate).join('\n')).not.toMatch(benchMentionPattern);
    });

    it('handles the Squat 60 -> OHP Warm-up 1 @ 25 solver stacks as a zero-overlap drop, and never Keep/Adjust in Separate station', () => {
      const sameRack = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'overhead-press',
        fromWeightKg: 60,
        environment: 'same-rack',
        workoutId: 'B',
        liftWeights: { 'overhead-press': 60 },
      });
      expect(sameRack.nextSetRole).toBe('warmup');
      expect(sameRack.nextSetOrdinal).toBe(1);
      expect(sameRack.currentPlatesPerSideKg).toEqual([20]);
      expect(sameRack.nextPlatesPerSideKg).toEqual([2.5]);
      // The solver stacks [20] -> [2.5] share no inner plate, so the
      // zero-overlap rule drops the heavy plate before loading 25 kg.
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.dropHeavyPlates(
          lowerNames.overheadPress
        )
      );
      expect(stepKinds(sameRack)).toEqual(['unload', 'setup', 'load']);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.removeAllToTree(
          describePlatesForUnload([20])
        ),
        STATION_SHIFT_COPY.setup.clearStandingSpace,
        STATION_SHIFT_COPY.steps.addPerSide(
          describePlatesPerSide([2.5]),
          25,
          lowerNames.overheadPress
        ),
      ]);
      expect(sameRack.statusLine).toBe(
        'Next: Overhead press — Warm-up 1 (5 reps × 25 kg)'
      );
      expect(planTexts(sameRack).join('\n')).not.toMatch(benchMentionPattern);

      const separate = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'overhead-press',
        fromWeightKg: 60,
        environment: 'separate-station',
        workoutId: 'B',
        liftWeights: { 'overhead-press': 60 },
      });
      expect(separate.directive).toBe(
        STATION_SHIFT_COPY.directives.separateStation.unloadAndMoveToStation(
          STATION_SHIFT_COPY.stations.press
        )
      );
      expect(stepKinds(separate)).toEqual(['unload', 'setup', 'load']);
      expect(separate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadSourceBar(
          'squat bar',
          describePlatesForUnload([20])
        ),
        STATION_SHIFT_COPY.setup.moveToPressStation,
        STATION_SHIFT_COPY.steps.addPerSide(
          describePlatesPerSide([2.5]),
          25,
          lowerNames.overheadPress
        ),
      ]);
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
        expect(step.text).not.toMatch(benchMentionPattern);
        expect(
          STATION_SHIFT_POLICY.bannedSeparateStationStepKinds
        ).not.toContain(step.kind);
      });
    });

    it('extends the existing stack on a warm-up partial overlap (Squat 40 -> Bench Warm-up 1 @ 50)', () => {
      const sameRack = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 40,
        environment: 'same-rack',
        liftWeights: { 'bench-press': 125 },
      });
      expect(sameRack.currentPlatesPerSideKg).toEqual([10]);
      // Warm-up solving matches the transition rest card: add 5 kg outside
      // the kept 10 kg rather than rebuilding [15].
      expect(sameRack.nextPlatesPerSideKg).toEqual([10, 5]);
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
          lowerNames.benchPress
        )
      );
      expect(stepKinds(sameRack)).toEqual(['adjust', 'setup']);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.adjustPlates(
          '+ 5 kg per side (keep the 10 kg on the bar)',
          50,
          lowerNames.benchPress
        ),
        STATION_SHIFT_COPY.setup.rollBenchIntoRack,
      ]);
    });

    it('uses Adjust plates for zero-overlap reloads when the achieved weight is not a drop', () => {
      const sameRack = buildPlan({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 40,
        toWeightKg: 50,
        nextSetRole: 'work',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      });
      expect(sameRack.currentPlatesPerSideKg).toEqual([10]);
      expect(sameRack.nextPlatesPerSideKg).toEqual([15]);
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
          lowerNames.benchPress
        )
      );
      expect(stepKinds(sameRack)).toEqual(['unload', 'setup', 'load']);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.removeAllToTree(
          describePlatesForUnload([10])
        ),
        STATION_SHIFT_COPY.setup.rollBenchIntoRack,
        STATION_SHIFT_COPY.steps.addPerSide(
          describePlatesPerSide([15]),
          50,
          lowerNames.benchPress
        ),
      ]);
    });

    it('uses zero-overlap drop copy when the achieved weight is lower (Squat 70 -> Bench Warm-up 1 @ 30)', () => {
      const sameRack = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        environment: 'same-rack',
        liftWeights: { 'bench-press': 70 },
      });
      expect(sameRack.currentPlatesPerSideKg).toEqual([25]);
      expect(sameRack.nextPlatesPerSideKg).toEqual([5]);
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.dropHeavyPlates(
          lowerNames.benchPress
        )
      );
      expect(sameRack.directive).toBe(
        'Drop weight down: Remove heavy plates for bench press'
      );
      expect(stepKinds(sameRack)).toEqual(['unload', 'setup', 'load']);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.removeAllToTree(
          describePlatesForUnload([25])
        ),
        STATION_SHIFT_COPY.setup.rollBenchIntoRack,
        STATION_SHIFT_COPY.steps.addPerSide(
          describePlatesPerSide([5]),
          30,
          lowerNames.benchPress
        ),
      ]);
      expect(sameRack.nextPlatesPerSideKg).toEqual([5]);
      expect(sameRack.statusLine).toBe(
        'Next: Bench press — Warm-up 1 (5 reps × 30 kg)'
      );
    });
  });

  describe('Bench press -> Barbell row / Overhead press -> Deadlift (Floor / Platform)', () => {
    it('uses the floor/platform builder for Bench press -> Barbell row in both modes and clears the bench only in Same rack', () => {
      const expectedOldPlates = describePlatesForUnload([15]);
      const expectedNewPlates = describePlatesPerSide([2.5]);

      const sameRack = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 50,
        environment: 'same-rack',
        liftWeights: { 'barbell-row': 60 },
      });
      expect(sameRack.scenario).toBe('floor-platform');
      expect(sameRack.nextSetRole).toBe('warmup');
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.floorPlatform
      );
      expect(sameRack.directive).toBe('Transition to ground platform.');
      expect(stepKinds(sameRack)).toEqual([
        'unload',
        'setup',
        'setup',
        'load',
      ]);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadRackBarCompletely(expectedOldPlates),
        STATION_SHIFT_COPY.setup.clearBenchFromRack,
        STATION_SHIFT_COPY.steps.platformSameRack(lowerNames.barbellRow),
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          expectedNewPlates,
          25,
          lowerNames.barbellRow
        ),
      ]);
      expect(sameRack.steps[3].text).toContain('per side on ground bar');
      expect(sameRack.steps[3].text).not.toContain('Deadlift');
      expect(planTexts(sameRack).join('\n')).not.toMatch(/deadlift/i);
      expect(sameRack.statusLine).toBe(
        'Next: Barbell row — Warm-up 1 (5 reps × 25 kg)'
      );
      expect(sameRack.ctaLabel).toBe(formatStationCtaLabel(barbellRowName));
      expect(planTexts(sameRack).join('\n')).not.toMatch(legacyPhrasePattern);

      const separate = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 50,
        environment: 'separate-station',
        liftWeights: { 'barbell-row': 60 },
      });
      expect(separate.scenario).toBe('floor-platform');
      expect(separate.directive).toBe(
        STATION_SHIFT_COPY.directives.floorPlatform
      );
      expect(stepKinds(separate)).toEqual(['unload', 'setup', 'load']);
      expect(separate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadSourceBarCompletely(
          'bench bar',
          expectedOldPlates
        ),
        STATION_SHIFT_COPY.steps.platformSeparate(lowerNames.barbellRow),
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          expectedNewPlates,
          25,
          lowerNames.barbellRow
        ),
      ]);
      expect(separate.steps.some((step) => step.text === STATION_SHIFT_COPY.setup.clearBenchFromRack)).toBe(false);
      expect(separate.steps.map((step) => step.text).join('\n')).not.toContain('Clear flat bench');
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
        expect(step.text).not.toMatch(hardwarePattern);
      });
      expect(separate.statusLine).toBe(
        'Next: Barbell row — Warm-up 1 (5 reps × 25 kg)'
      );
    });

    it('uses the floor/platform builder for Overhead press -> Deadlift without bench or hardware copy', () => {
      const expectedOldPlates = describePlatesForUnload([10]);
      const expectedNewPlates = describePlatesPerSide([10]);

      const sameRack = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 40,
        environment: 'same-rack',
        workoutId: 'B',
        liftWeights: { deadlift: 100 },
      });
      expect(sameRack.scenario).toBe('floor-platform');
      expect(sameRack.nextSetRole).toBe('warmup');
      expect(sameRack.nextSetOrdinal).toBe(1);
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.floorPlatform
      );
      expect(stepKinds(sameRack)).toEqual(['unload', 'setup', 'load']);
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadRackBarCompletely(expectedOldPlates),
        STATION_SHIFT_COPY.steps.platformSameRack(lowerNames.deadlift),
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          expectedNewPlates,
          40,
          lowerNames.deadlift
        ),
      ]);
      expect(sameRack.steps[2].text).toContain('per side on ground bar');
      expect(sameRack.statusLine).toBe(
        'Next: Deadlift — Warm-up 1 (5 reps × 40 kg)'
      );
      expect(planTexts(sameRack).join('\n')).not.toMatch(benchMentionPattern);
      expect(planTexts(sameRack).join('\n')).not.toMatch(hardwarePattern);

      const separate = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 40,
        environment: 'separate-station',
        workoutId: 'B',
        liftWeights: { deadlift: 100 },
      });
      expect(separate.directive).toBe(
        STATION_SHIFT_COPY.directives.floorPlatform
      );
      expect(stepKinds(separate)).toEqual(['unload', 'setup', 'load']);
      expect(separate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.unloadSourceBarCompletely(
          'press bar',
          expectedOldPlates
        ),
        STATION_SHIFT_COPY.steps.platformSeparate(lowerNames.deadlift),
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          expectedNewPlates,
          40,
          lowerNames.deadlift
        ),
      ]);
      expect(planTexts(separate).join('\n')).not.toMatch(benchMentionPattern);
      expect(planTexts(separate).join('\n')).not.toMatch(hardwarePattern);
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
        expect(
          STATION_SHIFT_POLICY.bannedSeparateStationStepKinds
        ).not.toContain(step.kind);
      });
    });

    it('never uses Keep/Adjust for an exact-match floor transition', () => {
      const sameRack = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 50,
        environment: 'same-rack',
        liftWeights: { 'barbell-row': 125 },
      });
      expect(sameRack.currentPlatesPerSideKg).toEqual([15]);
      expect(sameRack.nextPlatesPerSideKg).toEqual([15]);
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.floorPlatform
      );
      expect(stepKinds(sameRack)).toEqual([
        'unload',
        'setup',
        'setup',
        'load',
      ]);
      expect(sameRack.steps.some((step) => step.kind === 'keep')).toBe(false);
      expect(sameRack.steps.some((step) => step.kind === 'adjust')).toBe(false);

      const separate = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 50,
        environment: 'separate-station',
        liftWeights: { 'barbell-row': 125 },
      });
      expect(stepKinds(separate)).toEqual(['unload', 'setup', 'load']);
      expect(separate.directive).not.toMatch(separateStationPattern);
      separate.steps.forEach((step) => {
        expect(step.text).not.toMatch(separateStationPattern);
        expect(
          STATION_SHIFT_POLICY.bannedSeparateStationStepKinds
        ).not.toContain(step.kind);
      });
    });

    it('shows explicit already-empty lines and omits Load when floor targets are empty', () => {
      // OHP 20 empty -> Deadlift default first set is Warm-up 1 @ 20 (empty bar).
      const emptySourceSameRack = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 20,
        environment: 'same-rack',
        workoutId: 'B',
      });
      expect(emptySourceSameRack.currentPlatesPerSideKg).toEqual([]);
      expect(emptySourceSameRack.nextSetRole).toBe('warmup');
      expect(emptySourceSameRack.nextIsEmptyBar).toBe(true);
      expect(emptySourceSameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.rackBarAlreadyEmpty(20),
        STATION_SHIFT_COPY.steps.platformSameRack(lowerNames.deadlift),
      ]);
      expect(stepKinds(emptySourceSameRack)).toEqual(['setup', 'setup']);
      expect(
        emptySourceSameRack.steps.some((step) =>
          /slide off\s+per side/i.test(step.text)
        )
      ).toBe(false);
      expect(emptySourceSameRack.statusLine).toBe(
        'Next: Deadlift — Empty bar (5 reps × 20 kg)'
      );

      const emptySourceSeparate = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 20,
        environment: 'separate-station',
        workoutId: 'B',
      });
      expect(emptySourceSeparate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty('press bar', 20),
        STATION_SHIFT_COPY.steps.platformSeparate(lowerNames.deadlift),
      ]);
      expect(
        emptySourceSeparate.steps.some((step) =>
          /slide off\s+per side/i.test(step.text)
        )
      ).toBe(false);

      // Empty source -> loaded target keeps the explicit empty line and Load step.
      const loadedFromEmpty = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 20,
        environment: 'same-rack',
        workoutId: 'B',
        liftWeights: { deadlift: 60 },
      });
      expect(loadedFromEmpty.nextSetRole).toBe('warmup');
      expect(loadedFromEmpty.nextIsEmptyBar).toBe(false);
      expect(loadedFromEmpty.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.rackBarAlreadyEmpty(20),
        STATION_SHIFT_COPY.steps.platformSameRack(lowerNames.deadlift),
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          describePlatesPerSide([2.5]),
          25,
          lowerNames.deadlift
        ),
      ]);
      expect(loadedFromEmpty.statusLine).toBe(
        'Next: Deadlift — Warm-up 1 (5 reps × 25 kg)'
      );

      // Bench 40 loaded -> Barbell row Work set 1 @ 20 empty bar.
      const emptyTargetSameRack = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 40,
        environment: 'same-rack',
      });
      expect(emptyTargetSameRack.nextIsEmptyBar).toBe(true);
      expect(stepKinds(emptyTargetSameRack)).toEqual([
        'unload',
        'setup',
        'setup',
      ]);
      expect(emptyTargetSameRack.steps.some((step) => step.kind === 'load')).toBe(
        false
      );
      expect(emptyTargetSameRack.statusLine).toBe(
        'Next: Barbell row — Empty bar (5 reps × 20 kg)'
      );

      const emptyTargetSeparate = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 40,
        environment: 'separate-station',
      });
      expect(emptyTargetSeparate.steps.some((step) => step.kind === 'load')).toBe(
        false
      );
      expect(stepKinds(emptyTargetSeparate)).toEqual(['unload', 'setup']);
      expect(
        emptyTargetSeparate.steps.some(
          (step) => step.text === STATION_SHIFT_COPY.setup.clearBenchFromRack
        )
      ).toBe(false);

      // Empty source and empty target floor transition.
      const bothEmpty = buildPlan({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 20,
        toWeightKg: 20,
        nextSetRole: 'work',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      });
      expect(stepKinds(bothEmpty)).toEqual(['setup', 'setup']);
      expect(bothEmpty.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.rackBarAlreadyEmpty(20),
        STATION_SHIFT_COPY.steps.platformSameRack(lowerNames.deadlift),
      ]);
      expect(bothEmpty.nextIsEmptyBar).toBe(true);
    });
  });

  describe('Day 1 defaults and actual first-set selection', () => {
    it('uses the session plan first set for default StrongLifts transitions', () => {
      const benchFirst = firstSetFor('bench-press', 'A');
      expect(benchFirst.role).toBe('work');
      expect(benchFirst.ordinal).toBe(1);
      expect(benchFirst.weightKg).toBe(20);

      const rowFirst = firstSetFor('barbell-row', 'A');
      expect(rowFirst.role).toBe('warmup');
      expect(rowFirst.ordinal).toBe(1);
      expect(rowFirst.weightKg).toBe(20);

      const overheadPressFirst = firstSetFor('overhead-press', 'B');
      expect(overheadPressFirst.role).toBe('work');
      expect(overheadPressFirst.ordinal).toBe(1);
      expect(overheadPressFirst.weightKg).toBe(20);

      const deadliftFirst = firstSetFor('deadlift', 'B');
      expect(deadliftFirst.role).toBe('warmup');
      expect(deadliftFirst.ordinal).toBe(1);
      expect(deadliftFirst.weightKg).toBe(20);

      const squatToBench = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        environment: 'same-rack',
      });
      expect(squatToBench.statusLine).toBe(
        'Next: Bench press — Empty bar (5 reps × 20 kg)'
      );
      expect(stepKinds(squatToBench)).toEqual(['unload', 'setup']);

      const benchToRowSameRack = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 20,
        environment: 'same-rack',
      });
      expect(benchToRowSameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.floorPlatform
      );
      expect(benchToRowSameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.rackBarAlreadyEmpty(20),
        STATION_SHIFT_COPY.setup.clearBenchFromRack,
        STATION_SHIFT_COPY.steps.platformSameRack(lowerNames.barbellRow),
      ]);
      expect(benchToRowSameRack.statusLine).toBe(
        'Next: Barbell row — Empty bar (5 reps × 20 kg)'
      );

      const benchToRowSeparate = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 20,
        environment: 'separate-station',
      });
      expect(benchToRowSeparate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty('bench bar', 20),
        STATION_SHIFT_COPY.steps.platformSeparate(lowerNames.barbellRow),
      ]);
      expect(
        benchToRowSeparate.steps.some(
          (step) => step.text === STATION_SHIFT_COPY.setup.clearBenchFromRack
        )
      ).toBe(false);

      const overheadPressToDeadlift = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 20,
        environment: 'same-rack',
        workoutId: 'B',
      });
      expect(overheadPressToDeadlift.nextSetRole).toBe('warmup');
      expect(overheadPressToDeadlift.nextIsEmptyBar).toBe(true);
      expect(overheadPressToDeadlift.statusLine).toBe(
        'Next: Deadlift — Empty bar (5 reps × 20 kg)'
      );
    });

    it('supports a warm-up first set at 20 kg (empty bar) for Bench->Row and OHP->Deadlift', () => {
      const rowFirst = firstSetFor('barbell-row', 'A', {
        'barbell-row': 30,
      });
      expect(rowFirst.role).toBe('warmup');
      expect(rowFirst.ordinal).toBe(1);
      expect(rowFirst.weightKg).toBe(20);

      const benchToRowSameRack = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 20,
        environment: 'same-rack',
        liftWeights: { 'barbell-row': 30 },
      });
      expect(benchToRowSameRack.nextSetRole).toBe('warmup');
      expect(benchToRowSameRack.nextIsEmptyBar).toBe(true);
      expect(benchToRowSameRack.nextSetLabel).toBe('Empty bar');
      expect(stepKinds(benchToRowSameRack)).toEqual([
        'setup',
        'setup',
        'setup',
      ]);
      expect(
        benchToRowSameRack.steps.some((step) => step.kind === 'load')
      ).toBe(false);
      expect(benchToRowSameRack.statusLine).toBe(
        'Next: Barbell row — Empty bar (5 reps × 20 kg)'
      );

      const deadliftFirst = firstSetFor('deadlift', 'B', {
        deadlift: 30,
      });
      expect(deadliftFirst.role).toBe('warmup');
      expect(deadliftFirst.ordinal).toBe(1);
      expect(deadliftFirst.weightKg).toBe(20);

      const overheadPressToDeadlift = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 20,
        environment: 'separate-station',
        workoutId: 'B',
        liftWeights: { deadlift: 30 },
      });
      expect(overheadPressToDeadlift.nextIsEmptyBar).toBe(true);
      expect(stepKinds(overheadPressToDeadlift)).toEqual(['setup', 'setup']);
      expect(
        overheadPressToDeadlift.steps.some((step) => step.kind === 'load')
      ).toBe(false);
      expect(overheadPressToDeadlift.statusLine).toBe(
        'Next: Deadlift — Empty bar (5 reps × 20 kg)'
      );
    });
  });

  describe('Custom bar weight, rounding, plates, and policy', () => {
    const custom7Config = deriveEquipmentConfig({
      ...DEFAULT_APP_SETTINGS.equipment,
      barWeightKg: 7,
      barWeightPreset: 'custom',
      customBarWeightKg: 7,
    });
    const custom7Options = {
      barWeightKg: custom7Config.barWeightKg,
      availablePlatesKg: custom7Config.availablePlatesKg,
      platePairLimits: custom7Config.platePairLimits,
    };

    it('substitutes a 7 kg bar and nearest-available achieved weight everywhere without a hardcoded 20 kg', () => {
      const expectedNote = formatRoundedWeightNote(27, 26);
      const expectedPlates = describePlatesPerSide([10]);

      const sameRack = buildPlan({
        ...custom7Options,
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 7,
        toWeightKg: 26,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      });
      expect(sameRack.currentPlatesPerSideKg).toEqual([]);
      expect(sameRack.nextPlatesPerSideKg).toEqual([10]);
      expect(sameRack.directive).toBe(
        STATION_SHIFT_COPY.directives.rackToRack.adjustPlates(
          lowerNames.benchPress
        )
      );
      expect(sameRack.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.barAlreadyEmpty(7),
        STATION_SHIFT_COPY.setup.rollBenchIntoRack,
        STATION_SHIFT_COPY.steps.addPerSide(
          expectedPlates,
          27,
          lowerNames.benchPress
        ),
      ]);
      expect(sameRack.statusLine).toBe(
        'Next: Bench press — Warm-up 1 (5 reps × 27 kg)'
      );
      expect(sameRack.platePlan.note).toBe(expectedNote);
      expect(sameRack.platePlan.achievedWeightKg).toBe(27);
      const sameRackText = [
        ...planTexts(sameRack),
        sameRack.platePlan.note ?? '',
      ].join('\n');
      expect(sameRackText).toContain('7 kg');
      expect(sameRackText).toContain('27 kg');
      expect(sameRackText).not.toContain('20 kg');
      expect(sameRackText).not.toMatch(/Loading 26 kg/);

      const floorSeparate = buildPlan({
        ...custom7Options,
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 7,
        toWeightKg: 26,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
        environment: 'separate-station',
      });
      expect(floorSeparate.steps.map((step) => step.text)).toEqual([
        STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty('bench bar', 7),
        STATION_SHIFT_COPY.steps.platformSeparate(lowerNames.barbellRow),
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          expectedPlates,
          27,
          lowerNames.barbellRow
        ),
      ]);
      expect(floorSeparate.steps[2].text).toContain(
        'per side on ground bar'
      );
      expect(floorSeparate.statusLine).toBe(
        'Next: Barbell row — Warm-up 1 (5 reps × 27 kg)'
      );
      expect(floorSeparate.platePlan.note).toBe(expectedNote);
      const floorText = [
        ...planTexts(floorSeparate),
        floorSeparate.platePlan.note ?? '',
      ].join('\n');
      expect(floorText).toContain('7 kg');
      expect(floorText).toContain('27 kg');
      expect(floorText).not.toContain('20 kg');
    });

    it('formats plates inner-to-outer for loads and outer-to-inner for unloads', () => {
      expect(describePlatesPerSide([20, 5])).toBe(
        `${STATION_SHIFT_COPY.plates.weightKg(20)}${
          STATION_SHIFT_COPY.plates.pairSeparator
        }${STATION_SHIFT_COPY.plates.weightKg(5)}${
          STATION_SHIFT_COPY.plates.pluralSuffix
        }`
      );
      expect(describePlatesPerSide([20, 5])).toBe('20 kg and 5 kg plates');
      expect(describePlatesPerSide([5, 20])).toBe('5 kg and 20 kg plates');
      expect(describePlatesPerSide([20])).toBe('20 kg plate');
      expect(describePlatesPerSide([20, 20, 5])).toBe(
        '20 kg × 2 and 5 kg plates'
      );
      expect(describePlatesPerSide([])).toBe(STATION_SHIFT_COPY.plates.none);

      expect(describePlatesForUnload([20, 5])).toBe(
        '5 kg and 20 kg plates'
      );
      expect(describePlatesForUnload([20])).toBe('20 kg plate');
      expect(describePlatesForUnload([20, 20, 5])).toBe(
        '5 kg and 20 kg × 2 plates'
      );
      expect(describePlatesForUnload([])).toBe(STATION_SHIFT_COPY.plates.none);

      const unloadOrderPlan = buildPlan({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        fromPlatesPerSideKg: [20, 5],
        toWeightKg: 20,
        nextSetRole: 'work',
        nextSetOrdinal: 1,
        environment: 'same-rack',
      });
      expect(unloadOrderPlan.steps[0].text).toBe(
        STATION_SHIFT_COPY.steps.removeAllToTree('5 kg and 20 kg plates')
      );
      expect(unloadOrderPlan.steps[0].text).toBe(
        'Remove all plates: slide off 5 kg and 20 kg plates per side · return plates to tree'
      );

      const multiPlateTarget = buildPlan({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 20,
        toWeightKg: 80,
        nextSetRole: 'warmup',
        nextSetOrdinal: 1,
        environment: 'separate-station',
      });
      expect(multiPlateTarget.nextPlatesPerSideKg).toEqual([25, 5]);
      expect(multiPlateTarget.steps[2].text).toBe(
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          '25 kg and 5 kg plates',
          80,
          lowerNames.barbellRow
        )
      );
      expect(multiPlateTarget.steps[2].text).toBe(
        'Add 25 kg and 5 kg plates per side on ground bar · 80 kg for barbell row'
      );
    });

    it('uses the true Unicode minus for unload/adjust labels and deltas', () => {
      expect(STATION_SHIFT_COPY.stepKindLabels.unload).toBe('\u2212 Unload');
      expect(STATION_SHIFT_COPY.stepKindLabels.unload.charCodeAt(0)).toBe(
        0x2212
      );
      expect(STATION_SHIFT_COPY.stepKindLabels.adjust).toBe('↕ Adjust');
      expect(STATION_SHIFT_COPY.stepKindLabels.setup).toBe('Setup');
      expect(STATION_SHIFT_COPY.stepKindLabels.load).toBe('+ Load');
      expect(STATION_SHIFT_COPY.stepKindLabels.keep).toBe('Keep');

      const swapPlan = planForFirstSet({
        fromLiftId: 'squat',
        toLiftId: 'bench-press',
        fromWeightKg: 70,
        fromPlatesPerSideKg: [20, 5],
        environment: 'same-rack',
        liftWeights: { 'bench-press': 125 },
      });
      // Old [20, 5] (70 kg) -> target 50 kg [15]? No shared inner plate:
      // exercise the adjust formatter directly with a true-minus delta.
      const encodedMinus = '\u2212';
      expect(
        STATION_SHIFT_COPY.steps.adjustPlates(
          `${encodedMinus} 5 kg per side`,
          65,
          lowerNames.benchPress
        )
      ).toContain(encodedMinus);
      expect(
        STATION_SHIFT_COPY.steps.adjustPlates(
          `${encodedMinus} 5 kg per side`,
          65,
          lowerNames.benchPress
        )
      ).not.toContain('- 5 kg');
      expect(swapPlan.steps.some((step) => step.kind === 'unload')).toBe(true);
    });

    it('generalizes floor/platform copy to the next lift instead of hardcoding Deadlift', () => {
      const rowPlan = planForFirstSet({
        fromLiftId: 'bench-press',
        toLiftId: 'barbell-row',
        fromWeightKg: 50,
        environment: 'same-rack',
        liftWeights: { 'barbell-row': 60 },
      });
      const rowText = planTexts(rowPlan).join('\n');
      expect(rowText).toContain('barbell row');
      expect(rowText).not.toMatch(/deadlift/i);

      const deadliftPlan = planForFirstSet({
        fromLiftId: 'overhead-press',
        toLiftId: 'deadlift',
        fromWeightKg: 40,
        environment: 'same-rack',
        workoutId: 'B',
        liftWeights: { deadlift: 100 },
      });
      const deadliftText = planTexts(deadliftPlan).join('\n');
      expect(deadliftText).toContain('deadlift');
      expect(deadliftText).not.toContain('barbell row');
      expect(formatStationSourceBarName('squat')).toBe('squat bar');
      expect(formatStationSourceBarName('bench-press')).toBe('bench bar');
      expect(formatStationSourceBarName('overhead-press')).toBe(
        'press bar'
      );
    });

    it('never emits rack-hardware terms and never mentions a bench on Squat<->OHP transitions', () => {
      const cases: Array<{
        fromLiftId: LiftId;
        toLiftId: LiftId;
        fromWeightKg: number;
        toWeightKg: number;
        nextSetRole: 'warmup' | 'work';
        nextSetOrdinal: number;
        fromPlatesPerSideKg?: readonly number[];
      }> = [
        {
          fromLiftId: 'squat',
          toLiftId: 'bench-press',
          fromWeightKg: 70,
          toWeightKg: 30,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
        },
        {
          fromLiftId: 'bench-press',
          toLiftId: 'barbell-row',
          fromWeightKg: 50,
          toWeightKg: 25,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
        },
        {
          fromLiftId: 'squat',
          toLiftId: 'overhead-press',
          fromWeightKg: 70,
          toWeightKg: 25,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
        },
        {
          fromLiftId: 'overhead-press',
          toLiftId: 'deadlift',
          fromWeightKg: 40,
          toWeightKg: 40,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
        },
        {
          fromLiftId: 'overhead-press',
          toLiftId: 'deadlift',
          fromWeightKg: 20,
          toWeightKg: 25,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
        },
      ];

      for (const environment of [
        'same-rack',
        'separate-station',
      ] as const) {
        for (const testCase of cases) {
          const plan = buildPlan({ ...testCase, environment });
          const text = planTexts(plan).join('\n');
          expect(text).not.toMatch(hardwarePattern);
          for (const term of STATION_SHIFT_POLICY.bannedHardwareTerms) {
            expect(text.toLowerCase()).not.toContain(term.toLowerCase());
          }
          expect(text).not.toMatch(/pairs per side/i);
          expect(text).not.toMatch(legacyPhrasePattern);

          if (environment === 'separate-station') {
            expect(plan.directive).not.toMatch(separateStationPattern);
            expect(text).not.toMatch(separateStationPattern);
            plan.steps.forEach((step) => {
              expect(
                STATION_SHIFT_POLICY.bannedSeparateStationStepKinds
              ).not.toContain(step.kind);
              expect(
                STATION_SHIFT_COPY.stepKindLabels[step.kind]
              ).not.toMatch(separateStationPattern);
            });
          }
        }
      }

      // Squat <-> Overhead press transitions never mention a bench anywhere.
      const squatToOverheadPressPlans = [
        buildPlan({
          fromLiftId: 'squat',
          toLiftId: 'overhead-press',
          fromWeightKg: 70,
          toWeightKg: 20,
          nextSetRole: 'work',
          nextSetOrdinal: 1,
          environment: 'same-rack',
        }),
        buildPlan({
          fromLiftId: 'squat',
          toLiftId: 'overhead-press',
          fromWeightKg: 70,
          toWeightKg: 20,
          nextSetRole: 'work',
          nextSetOrdinal: 1,
          environment: 'separate-station',
        }),
        buildPlan({
          fromLiftId: 'squat',
          toLiftId: 'overhead-press',
          fromWeightKg: 20,
          toWeightKg: 30,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
          environment: 'same-rack',
        }),
        buildPlan({
          fromLiftId: 'squat',
          toLiftId: 'overhead-press',
          fromWeightKg: 20,
          toWeightKg: 30,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
          environment: 'separate-station',
        }),
      ];
      squatToOverheadPressPlans.forEach((plan) => {
        expect(planTexts(plan).join('\n')).not.toMatch(benchMentionPattern);
      });

      // Overhead press -> Deadlift never mentions a bench anywhere.
      const overheadPressToDeadliftPlans = [
        buildPlan({
          fromLiftId: 'overhead-press',
          toLiftId: 'deadlift',
          fromWeightKg: 40,
          toWeightKg: 40,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
          environment: 'same-rack',
        }),
        buildPlan({
          fromLiftId: 'overhead-press',
          toLiftId: 'deadlift',
          fromWeightKg: 40,
          toWeightKg: 40,
          nextSetRole: 'warmup',
          nextSetOrdinal: 1,
          environment: 'separate-station',
        }),
      ];
      overheadPressToDeadliftPlans.forEach((plan) => {
        expect(planTexts(plan).join('\n')).not.toMatch(benchMentionPattern);
      });
    });

    it('locks the shared copy contract and policy patterns', () => {
      expect(STATION_SHIFT_COPY.directives.rackToRack.setupEmptyBar('bench press')).toBe(
        'Set up bench press with the empty bar.'
      );
      expect(STATION_SHIFT_COPY.directives.rackToRack.adjustPlates('overhead press')).toBe(
        'Adjust plates for overhead press.'
      );
      expect(STATION_SHIFT_COPY.directives.rackToRack.stripToEmpty).toBe(
        'Drop weight down: Strip bar to empty'
      );
      expect(STATION_SHIFT_COPY.directives.rackToRack.keepLoaded).toBe(
        'Keep plates loaded — weight matches next target.'
      );
      expect(
        STATION_SHIFT_COPY.directives.rackToRack.dropHeavyPlates(
          'bench press'
        )
      ).toBe('Drop weight down: Remove heavy plates for bench press');
      expect(STATION_SHIFT_COPY.directives.floorPlatform).toBe(
        'Transition to ground platform.'
      );
      expect(
        STATION_SHIFT_COPY.directives.separateStation.moveToStationForEmptyTarget(
          STATION_SHIFT_COPY.stations.bench
        )
      ).toBe('Move to bench station · empty bar target.');
      expect(
        STATION_SHIFT_COPY.directives.separateStation.moveToStationForLift(
          STATION_SHIFT_COPY.stations.press,
          'overhead press'
        )
      ).toBe('Move to press station for overhead press.');
      expect(
        STATION_SHIFT_COPY.directives.separateStation.unloadAndMoveToStation(
          STATION_SHIFT_COPY.stations.press
        )
      ).toBe('Unload and move to press station.');
      expect(
        STATION_SHIFT_COPY.directives.separateStation.setupEmptyBar(
          'bench press'
        )
      ).toBe('Set up bench press with the empty bar.');

      expect(STATION_SHIFT_COPY.steps.barAlreadyEmpty(20)).toBe(
        'Bar is already empty (20 kg).'
      );
      expect(STATION_SHIFT_COPY.steps.rackBarAlreadyEmpty(20)).toBe(
        'Rack bar is already empty (20 kg) · leave station tidy'
      );
      expect(
        STATION_SHIFT_COPY.steps.sourceBarAlreadyEmpty('press bar', 20)
      ).toBe('Press bar is already empty (20 kg) · leave station tidy');
      expect(STATION_SHIFT_COPY.steps.platformSameRack('barbell row')).toBe(
        'Move to floor platform by your rack for barbell row · set up ground bar'
      );
      expect(STATION_SHIFT_COPY.steps.platformSeparate('deadlift')).toBe(
        'Move to floor platform for deadlift · set up ground bar'
      );
      expect(
        STATION_SHIFT_COPY.steps.addOnGroundBar(
          describePlatesPerSide([2.5]),
          25,
          'barbell row'
        )
      ).toBe(
        'Add 2.5 kg plate per side on ground bar · 25 kg for barbell row'
      );
      expect(STATION_SHIFT_COPY.setup.moveToBenchStation).toBe(
        'Move to bench station'
      );
      expect(STATION_SHIFT_COPY.setup.moveToPressStation).toBe(
        'Move to press station'
      );

      expect('pins' in STATION_SHIFT_COPY).toBe(false);
      expect('checkmark' in STATION_SHIFT_COPY).toBe(false);
      expect('benchToOverheadPress' in STATION_SHIFT_COPY.directives).toBe(
        false
      );
      expect(STATION_SHIFT_POLICY.bannedHardwarePattern.test('Adjust J-cup')).toBe(
        true
      );
      expect(
        STATION_SHIFT_POLICY.bannedHardwarePattern.test('Move to press station')
      ).toBe(false);
      expect(
        STATION_SHIFT_POLICY.bannedSeparateStationPattern.test(
          'Keep plates loaded — weight matches next target.'
        )
      ).toBe(true);
      expect(
        STATION_SHIFT_POLICY.bannedSeparateStationPattern.test(
          'Adjust plates: + 2.5 kg per side'
        )
      ).toBe(true);
      expect(
        STATION_SHIFT_POLICY.bannedSeparateStationPattern.test(
          'Unload squat bar: slide off 25 kg plate per side · leave station tidy'
        )
      ).toBe(false);
      expect(formatSetSlotLabel('warmup', 1)).toBe('Warm-up 1');
      expect(formatSetSlotLabel('work', 1)).toBe('Work set 1');
      expect(
        formatStationStatusLine({
          liftName: 'Deadlift',
          reps: 5,
          weightKg: 60,
          isEmptyBar: false,
        })
      ).toBe('Next: Deadlift — 5 reps × 60 kg');
      expect(
        formatStationFirstSetLabel({
          isEmptyBar: false,
          role: 'warmup',
          ordinal: 1,
        })
      ).toBe('Warm-up 1');
      expect(
        formatStationFirstSetLabel({
          isEmptyBar: true,
          role: 'warmup',
          ordinal: 1,
        })
      ).toBe('Empty bar');
    });
  });
});
