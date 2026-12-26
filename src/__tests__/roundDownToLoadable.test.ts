import { getReentryWeightKg } from '../program/reentry';
import {
  cloneDefaultSettings,
  deriveEquipmentConfig,
} from '../settings/settings';
import {
  roundDownToLoadable,
  type PlateInventoryInput,
} from '../solver/plateSolver';

const BAR_20_WITH_1_25: PlateInventoryInput = {
  availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
};
const BAR_20_NO_1_25: PlateInventoryInput = {
  availablePlatesKg: [25, 20, 15, 10, 5, 2.5],
};
const CUSTOM_7_BAR_PLATES: PlateInventoryInput = {
  availablePlatesKg: [5, 2.5, 1.25],
};

describe('roundDownToLoadable', () => {
  it('rounds 20 kg bar deload targets down to loadable weights with 1.25 kg plates', () => {
    expect(roundDownToLoadable(60 * 0.9, 20, BAR_20_WITH_1_25)).toBe(52.5);
    expect(roundDownToLoadable(50 * 0.9, 20, BAR_20_WITH_1_25)).toBe(45);
    expect(roundDownToLoadable(45 * 0.9, 20, BAR_20_WITH_1_25)).toBe(40);
    expect(roundDownToLoadable(100 * 0.9, 20, BAR_20_WITH_1_25)).toBe(90);
    expect(roundDownToLoadable(22.5 * 0.9, 20, BAR_20_WITH_1_25)).toBe(20);
    expect(roundDownToLoadable(20 * 0.9, 20, BAR_20_WITH_1_25)).toBe(20);
  });

  it('handles exact boundaries and IEEE-754 drift with a small epsilon', () => {
    expect(roundDownToLoadable(54, 20, BAR_20_WITH_1_25)).toBe(52.5);
    expect(roundDownToLoadable(54.0000000001, 20, BAR_20_WITH_1_25)).toBe(52.5);
    expect(roundDownToLoadable(45.0000000001, 20, BAR_20_WITH_1_25)).toBe(45);
    expect(roundDownToLoadable(40.5, 20, BAR_20_WITH_1_25)).toBe(40);
    expect(roundDownToLoadable(99.0000000001, 20, BAR_20_WITH_1_25)).toBe(97.5);
  });

  it('never assumes 1.25 kg plates are available', () => {
    expect(roundDownToLoadable(60 * 0.9, 20, BAR_20_NO_1_25)).toBe(50);
    expect(roundDownToLoadable(110 * 0.9, 20, BAR_20_NO_1_25)).toBe(95);
    expect(roundDownToLoadable(110 * 0.9, 20, BAR_20_WITH_1_25)).toBe(97.5);
    expect(roundDownToLoadable(54, 20, BAR_20_NO_1_25)).toBe(50);
  });

  it('rounds a custom 7 kg bar with 5, 2.5, and 1.25 kg plates exactly and floors at the bar', () => {
    expect(roundDownToLoadable(17 * 0.9, 7, CUSTOM_7_BAR_PLATES)).toBe(14.5);
    expect(roundDownToLoadable(15.3, 7, CUSTOM_7_BAR_PLATES)).toBe(14.5);
    expect(roundDownToLoadable(7.5 * 0.9, 7, CUSTOM_7_BAR_PLATES)).toBe(7);
    expect(roundDownToLoadable(6.75, 7, CUSTOM_7_BAR_PLATES)).toBe(7);
  });

  it('uses an exact bounded search over actual pair counts instead of greedy selection', () => {
    const nonCanonical: PlateInventoryInput = {
      availablePlatesKg: [15, 10, 10, 2.5],
      platePairLimits: { 15: 1, 10: 2, 2.5: 1 },
    };
    // Per-side target 20 kg: exact 10 + 10 = 20 (60 kg total); greedy would
    // stop at 15 + 2.5 = 17.5 per side (55 kg total).
    expect(roundDownToLoadable(60, 20, nonCanonical)).toBe(60);
    expect(roundDownToLoadable(59, 20, nonCanonical)).toBe(55);

    const homeRack: PlateInventoryInput = {
      availablePlatesKg: [20, 10],
      platePairLimits: { 20: 1, 10: 1 },
    };
    expect(roundDownToLoadable(72, 20, homeRack)).toBe(60);
    expect(roundDownToLoadable(80, 20, homeRack)).toBe(80);
    expect(roundDownToLoadable(100, 20, homeRack)).toBe(80);
  });

  it('returns the empty bar when the target is at/below the bar or no plates fit', () => {
    expect(roundDownToLoadable(18, 20, BAR_20_WITH_1_25)).toBe(20);
    expect(roundDownToLoadable(20, 20, BAR_20_WITH_1_25)).toBe(20);
    expect(roundDownToLoadable(15, 20, BAR_20_WITH_1_25)).toBe(20);
    expect(roundDownToLoadable(21, 20, BAR_20_WITH_1_25)).toBe(20);
    expect(roundDownToLoadable(54, 20, { availablePlatesKg: [] })).toBe(20);
    expect(
      roundDownToLoadable(54, 20, {
        availablePlatesKg: [],
        platePairLimits: {},
      })
    ).toBe(20);
    expect(roundDownToLoadable(Number.NaN, 20, BAR_20_WITH_1_25)).toBe(20);
  });

  it('accepts a plain plate list and a derived EquipmentConfig inventory', () => {
    expect(roundDownToLoadable(54, 20, [25, 20, 15, 10, 5, 2.5, 1.25])).toBe(
      52.5
    );
    const equipment = deriveEquipmentConfig(cloneDefaultSettings().equipment);
    expect(roundDownToLoadable(54, equipment.barWeightKg, equipment)).toBe(52.5);
    expect(roundDownToLoadable(110 * 0.9, 20)).toBe(97.5);
  });

  it('matches tiered re-entry ease-backs for -10%, -20%, and -30% and floors at the bar', () => {
    const equipment = deriveEquipmentConfig(cloneDefaultSettings().equipment);
    const customSevenBar = {
      barWeightKg: 7,
      availablePlatesKg: [5, 2.5, 1.25],
      platePairLimits: undefined,
      maxLoadKg: null,
    };
    for (const currentWeightKg of [60, 80, 100, 110, 22.5, 40]) {
      for (const dropPct of [0.1, 0.2, 0.3]) {
        expect(
          getReentryWeightKg(currentWeightKg, 20, dropPct, equipment)
        ).toBe(
          roundDownToLoadable(
            currentWeightKg * (1 - dropPct),
            20,
            equipment
          )
        );
        expect(
          getReentryWeightKg(currentWeightKg, 7, dropPct, customSevenBar)
        ).toBe(
          roundDownToLoadable(
            currentWeightKg * (1 - dropPct),
            7,
            customSevenBar
          )
        );
      }
    }
    expect(getReentryWeightKg(22.5, 20, 0.1, equipment)).toBe(20);
    expect(getReentryWeightKg(20, 20, 0.3, equipment)).toBe(20);
    expect(getReentryWeightKg(17, 7, 0.1, customSevenBar)).toBe(14.5);
  });
});
