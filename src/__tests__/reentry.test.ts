import {
  getLoadableTotalWeightsKg,
  getReentrySessionKey,
  getReentryTier,
  getReentryWeightKg,
  getWeightAdjustStepsKg,
  REENTRY_DAY_MS,
  type ReentryPlateProfile,
} from '../program/reentry';
import {
  cloneDefaultSettings,
  deriveEquipmentConfig,
} from '../settings/settings';

const BASE_TIME = Date.parse('2026-01-01T12:00:00.000Z');
const HOUR_MS = 3_600_000;
const PLATES_2_5_UP = [25, 20, 15, 10, 5, 2.5] as const;

function sessionAt(msBeforeNow: number, id = 'session-2') {
  return {
    id,
    bankedAt: new Date(BASE_TIME - msBeforeNow).toISOString(),
  };
}

function tierAt(days: number, hours = 0) {
  return getReentryTier({
    lastSession: sessionAt(days * REENTRY_DAY_MS + hours * HOUR_MS),
    sessionsBanked: 1,
    now: BASE_TIME,
  });
}

function commercialProfile(
  overrides: Partial<ReentryPlateProfile> = {}
): ReentryPlateProfile {
  return {
    availablePlatesKg: PLATES_2_5_UP,
    maxLoadKg: null,
    ...overrides,
  };
}

function expectSortedUniqueIncludingBar(
  steps: number[],
  barWeightKg: number
) {
  expect(steps[0]).toBe(barWeightKg);
  expect(steps).toContain(barWeightKg);
  expect(new Set(steps).size).toBe(steps.length);
  expect([...steps].sort((a, b) => a - b)).toEqual(steps);
}

describe('Re-entry tier engine', () => {
  it('returns null with no last session or zero banked sessions', () => {
    expect(
      getReentryTier({
        lastSession: null,
        sessionsBanked: 0,
        now: BASE_TIME,
      })
    ).toBeNull();
    expect(
      getReentryTier({
        lastSession: null,
        sessionsBanked: 4,
        now: BASE_TIME,
      })
    ).toBeNull();
    expect(
      getReentryTier({
        lastSession: sessionAt(30 * REENTRY_DAY_MS),
        sessionsBanked: 0,
        now: BASE_TIME,
      })
    ).toBeNull();
  });

  it('returns null for invalid or future banked timestamps', () => {
    expect(
      getReentryTier({
        lastSession: { id: 'session-2', bankedAt: 'not-a-date' },
        sessionsBanked: 1,
        now: BASE_TIME,
      })
    ).toBeNull();
    expect(
      getReentryTier({
        lastSession: { id: 'session-2', bankedAt: '' },
        sessionsBanked: 1,
        now: BASE_TIME,
      })
    ).toBeNull();
    expect(tierAt(-1)).toBeNull();
    expect(tierAt(-0.5)).toBeNull();
  });

  it('maps the fixed 14/28/60-day boundaries to stable tiers', () => {
    expect(tierAt(0)).toBeNull();
    expect(tierAt(1)).toBeNull();
    expect(tierAt(13, 23)).toBeNull();
    expect(tierAt(14)).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
    expect(tierAt(27, 23)).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
    expect(tierAt(28)).toEqual({ id: 'little-while', dropPct: 0.2 });
    expect(tierAt(59, 23)).toEqual({ id: 'little-while', dropPct: 0.2 });
    expect(tierAt(60)).toEqual({ id: 'fresh-start', dropPct: 0.3 });
    expect(tierAt(365)).toEqual({ id: 'fresh-start', dropPct: 0.3 });
  });

  it('suppresses only the dismissed last session id', () => {
    const lastSession = sessionAt(21 * REENTRY_DAY_MS, 'session-7');
    expect(
      getReentryTier({
        lastSession,
        sessionsBanked: 2,
        dismissedReentryForSessionId: 'session-7',
        now: BASE_TIME,
      })
    ).toBeNull();
    expect(
      getReentryTier({
        lastSession,
        sessionsBanked: 2,
        dismissedReentryForSessionId: 'session-6',
        now: BASE_TIME,
      })
    ).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
    expect(
      getReentryTier({
        lastSession,
        sessionsBanked: 2,
        dismissedReentryForSessionId: null,
        now: BASE_TIME,
      })
    ).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
  });

  it('derives a stable dismissal key from id, then completedAt, then bankedAt', () => {
    const bankedAt = new Date(BASE_TIME - 21 * REENTRY_DAY_MS).toISOString();
    const completedAt = new Date(BASE_TIME - 20 * REENTRY_DAY_MS).toISOString();

    expect(getReentrySessionKey({ id: '  session-9  ', bankedAt })).toBe(
      'session-9'
    );
    expect(
      getReentrySessionKey({ id: '   ', completedAt, bankedAt })
    ).toBe(completedAt);
    expect(getReentrySessionKey({ id: '', bankedAt })).toBe(bankedAt);
    expect(getReentrySessionKey({ completedAt: 1735689600000 })).toBe(
      '1735689600000'
    );
    expect(getReentrySessionKey({ id: '', completedAt: '', bankedAt: '' })).toBeNull();
    expect(getReentrySessionKey(null)).toBeNull();
    expect(getReentrySessionKey(undefined)).toBeNull();
  });

  it('matches dismissal against the derived fallback key when id is missing', () => {
    const completedAt = new Date(BASE_TIME - 21 * REENTRY_DAY_MS).toISOString();
    const fallbackSession = { id: '  ', completedAt };

    expect(
      getReentryTier({
        lastSession: fallbackSession,
        sessionsBanked: 1,
        dismissedReentryForSessionId: completedAt,
        now: BASE_TIME,
      })
    ).toBeNull();
    expect(
      getReentryTier({
        lastSession: fallbackSession,
        sessionsBanked: 1,
        dismissedReentryForSessionId: 'different-key',
        now: BASE_TIME,
      })
    ).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
    expect(
      getReentryTier({
        lastSession: { id: '', completedAt },
        sessionsBanked: 1,
        now: BASE_TIME,
      })
    ).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
    expect(
      getReentryTier({
        lastSession: { id: '', completedAt: '' },
        sessionsBanked: 1,
        now: BASE_TIME,
      })
    ).toBeNull();
  });

  it('defaults now to Date.now()', () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(BASE_TIME);
      expect(
        getReentryTier({
          lastSession: sessionAt(14 * REENTRY_DAY_MS),
          sessionsBanked: 1,
        })
      ).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
      expect(
        getReentryTier({
          lastSession: sessionAt(13 * REENTRY_DAY_MS),
          sessionsBanked: 1,
        })
      ).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('treats an omitted sessionsBanked with a last session as banked', () => {
    expect(
      getReentryTier({
        lastSession: sessionAt(20 * REENTRY_DAY_MS),
        now: BASE_TIME,
      })
    ).toEqual({ id: 'couple-of-weeks', dropPct: 0.1 });
  });
});

describe('Re-entry weight calculation', () => {
  const profile = commercialProfile();

  it.each([
    [40, 20, 0.1, 35],
    [40, 20, 0.2, 30],
    [40, 20, 0.3, 25],
    [70, 20, 0.1, 60],
    [70, 20, 0.2, 55],
    [70, 20, 0.3, 45],
    [100, 20, 0.1, 90],
    [100, 20, 0.2, 80],
    [100, 20, 0.3, 70],
    [70, 7, 0.1, 62],
    [70, 7, 0.2, 52],
    [70, 7, 0.3, 47],
    [52, 7, 0.1, 42],
    [62.5, 7.5, 0.1, 52.5],
  ])(
    'drops %s kg on a %s kg bar by %s to %s kg',
    (currentWeightKg, barWeightKg, dropPct, expectedKg) => {
      expect(
        getReentryWeightKg(currentWeightKg, barWeightKg, dropPct, profile)
      ).toBe(expectedKg);
    }
  );

  it('keeps every tier at the bar when the current weight is at or below the bar', () => {
    for (const dropPct of [0.1, 0.2, 0.3]) {
      expect(getReentryWeightKg(20, 20, dropPct, profile)).toBe(20);
    }
    expect(getReentryWeightKg(15, 20, 0.1, profile)).toBe(20);
  });

  it('accepts a derived EquipmentConfig directly', () => {
    const equipment = deriveEquipmentConfig(cloneDefaultSettings().equipment);
    expect(
      getReentryWeightKg(70, equipment.barWeightKg, 0.1, equipment)
    ).toBe(62.5);
  });

  it('snaps downward to loadable Home Rack weights', () => {
    const homeRack: ReentryPlateProfile = {
      availablePlatesKg: [20, 10],
      platePairLimits: { 20: 1, 10: 1 },
      maxLoadKg: 80,
    };
    // 80 kg - 10% = 72 kg (26 kg/side); stocked 20/10 pairs cap the load at 60 kg.
    expect(getReentryWeightKg(80, 20, 0.1, homeRack)).toBe(60);
    // 60 kg - 10% = 54 kg (17 kg/side); the heaviest Home Rack load <= target is 40 kg.
    expect(getReentryWeightKg(60, 20, 0.1, homeRack)).toBe(40);
    // 30 kg - 10% = 27 kg (3.5 kg/side); available 20/10 kg plates are too
    // heavy, so the result floors at the bar.
    expect(getReentryWeightKg(30, 20, 0.1, homeRack)).toBe(20);
  });

  it('rounds down with 1.25/0.5 kg micro-plates when they are the only stocked plates', () => {
    const microOnly: ReentryPlateProfile = {
      availablePlatesKg: [1.25, 0.5],
      maxLoadKg: null,
    };
    // 30 kg - 10% = 27 kg, which is exactly loadable with micro-plates.
    expect(getReentryWeightKg(30, 20, 0.1, microOnly)).toBe(27);

    const limitedMicro: ReentryPlateProfile = {
      availablePlatesKg: [1.25],
      platePairLimits: { 1.25: 1 },
      maxLoadKg: null,
    };
    // Target 27 kg; one 1.25 kg pair per side loads 22.5 kg.
    expect(getReentryWeightKg(30, 20, 0.1, limitedMicro)).toBe(22.5);

    expect(
      getReentryWeightKg(30, 20, 0.1, {
        availablePlatesKg: [],
        maxLoadKg: null,
      })
    ).toBe(20);
  });

  it('rounds down using all stocked plates when only 10 kg and 1.25 kg plates are available', () => {
    const profileWithMicro = commercialProfile({
      availablePlatesKg: [10, 1.25],
    });
    // 60 kg - 10% = 54 kg (17 kg/side); the closest loadable side weight is
    // 16.25 kg (10 + 5×1.25) -> 52.5 kg total.
    expect(getReentryWeightKg(60, 20, 0.1, profileWithMicro)).toBe(52.5);
  });

  it('rounds down with micro-plates when they are the only plates that fit', () => {
    const profileWithMicro = commercialProfile({
      availablePlatesKg: [10, 1.25],
    });
    // 38 kg - 10% = 34.2 kg (7.1 kg/side); 5 × 1.25 = 6.25 kg/side -> 32.5 kg.
    expect(getReentryWeightKg(38, 20, 0.1, profileWithMicro)).toBe(32.5);
  });
});

describe('Weight adjust stepping helper', () => {
  it('enumerates Commercial 2.5 kg increments by default when 0.5 kg is off', () => {
    const equipment = deriveEquipmentConfig(cloneDefaultSettings().equipment);
    const steps = getWeightAdjustStepsKg({
      ...equipment,
      currentWeightKg: 70,
    });

    expectSortedUniqueIncludingBar(steps, equipment.barWeightKg);
    expect(steps).toHaveLength(113);
    expect(steps[0]).toBe(20);
    expect(steps[1]).toBe(22.5);
    expect(steps[2]).toBe(25);
    expect(steps[steps.length - 1]).toBe(300);
    for (let index = 1; index < steps.length; index += 1) {
      expect(steps[index] - steps[index - 1]).toBeCloseTo(2.5, 10);
    }
    expect(steps).not.toContain(21);
    expect(steps).not.toContain(23.5);
  });

  it('includes stocked 1.25/0.5 kg micro-plates when enabled', () => {
    const withHalf = getWeightAdjustStepsKg({
      barWeightKg: 20,
      availablePlatesKg: [20, 10, 5, 2.5, 1.25, 0.5],
      environment: 'commercial',
      maxLoadKg: null,
      currentWeightKg: 40,
    });
    expectSortedUniqueIncludingBar(withHalf, 20);
    expect(withHalf).toContain(21);
    expect(withHalf).toContain(22);
    expect(withHalf).toContain(22.5);
    expect(withHalf).toContain(23.5);
    expect(withHalf).not.toContain(20.5);
    expect(withHalf).not.toContain(21.5);

    const withoutHalf = getWeightAdjustStepsKg({
      barWeightKg: 20,
      availablePlatesKg: [20, 10, 5, 2.5, 1.25],
      environment: 'commercial',
      maxLoadKg: null,
      currentWeightKg: 40,
    });
    expectSortedUniqueIncludingBar(withoutHalf, 20);
    expect(withoutHalf).toContain(22.5);
    expect(withoutHalf).not.toContain(21);
    expect(withoutHalf).not.toContain(23.5);
    for (let index = 1; index < withoutHalf.length; index += 1) {
      expect(withoutHalf[index] - withoutHalf[index - 1]).toBeCloseTo(2.5, 10);
    }
  });

  it('caps Home Rack steps at maxLoadKg, the profile maximum, or the bar when empty', () => {
    const homeRack = {
      barWeightKg: 20,
      availablePlatesKg: [20, 10],
      platePairLimits: { 20: 1, 10: 1 },
      environment: 'home' as const,
      maxLoadKg: 80,
      currentWeightKg: 20,
    };
    expect(getWeightAdjustStepsKg(homeRack)).toEqual([20, 40, 60, 80]);

    // Without maxLoadKg, the profile's actual maximum from pair limits caps it.
    expect(
      getWeightAdjustStepsKg({ ...homeRack, maxLoadKg: null })
    ).toEqual([20, 40, 60, 80]);

    // A finite maxLoadKg below the profile maximum caps the list.
    const cappedSteps = getWeightAdjustStepsKg({
      barWeightKg: 20,
      availablePlatesKg: [20, 10, 5],
      platePairLimits: { 20: 1, 10: 1, 5: 1 },
      environment: 'home',
      maxLoadKg: 60,
      currentWeightKg: 20,
    });
    expect(cappedSteps).toEqual([20, 30, 40, 50, 60]);
    expect(Math.max(...cappedSteps)).toBeLessThanOrEqual(60);

    expect(
      getWeightAdjustStepsKg({
        barWeightKg: 20,
        availablePlatesKg: [],
        platePairLimits: {},
        environment: 'home',
        maxLoadKg: 20,
        currentWeightKg: 20,
      })
    ).toEqual([20]);
  });

  it('uses the default Home Rack profile maximum (97.5 kg on a 20 kg bar)', () => {
    const homeEquipment = deriveEquipmentConfig({
      ...cloneDefaultSettings().equipment,
      environment: 'home',
    });
    const steps = getWeightAdjustStepsKg({
      ...homeEquipment,
      currentWeightKg: 20,
    });
    expectSortedUniqueIncludingBar(steps, 20);
    expect(steps).toHaveLength(32);
    expect(steps[steps.length - 1]).toBe(97.5);
    for (let index = 1; index < steps.length; index += 1) {
      expect(steps[index] - steps[index - 1]).toBeCloseTo(2.5, 10);
    }
    expect(steps).not.toContain(100);
  });

  it('caps Commercial steps at max(300, currentWeightKg + 40)', () => {
    const profile = {
      barWeightKg: 20,
      availablePlatesKg: [...PLATES_2_5_UP, 1.25],
      environment: 'commercial' as const,
      maxLoadKg: null,
    };
    const atSeventy = getWeightAdjustStepsKg({
      ...profile,
      currentWeightKg: 70,
    });
    expectSortedUniqueIncludingBar(atSeventy, 20);
    expect(atSeventy[atSeventy.length - 1]).toBe(300);

    const atThreeTwenty = getWeightAdjustStepsKg({
      ...profile,
      currentWeightKg: 320,
    });
    expectSortedUniqueIncludingBar(atThreeTwenty, 20);
    expect(atThreeTwenty).toHaveLength(137);
    expect(atThreeTwenty).toContain(300);
    expect(atThreeTwenty[atThreeTwenty.length - 1]).toBe(360);
  });

  it('respects pair limits in Commercial mode and always includes a custom bar', () => {
    const limitedCommercial = getWeightAdjustStepsKg({
      barWeightKg: 20,
      availablePlatesKg: [20, 10],
      platePairLimits: { 20: 1, 10: 1 },
      environment: 'commercial',
      maxLoadKg: null,
      currentWeightKg: 70,
    });
    expect(limitedCommercial).toEqual([20, 40, 60, 80]);

    const oddBarSteps = getWeightAdjustStepsKg({
      barWeightKg: 7,
      availablePlatesKg: [10, 5, 2.5, 1.25],
      environment: 'commercial',
      maxLoadKg: null,
      currentWeightKg: 12,
    });
    expectSortedUniqueIncludingBar(oddBarSteps, 7);
    expect(oddBarSteps[1]).toBe(9.5);
    expect(oddBarSteps[2]).toBe(12);
  });

  it('enumerates loadable totals up to an inclusive explicit cap', () => {
    const homeRack: ReentryPlateProfile = {
      availablePlatesKg: [20, 10],
      platePairLimits: { 20: 1, 10: 1 },
    };
    expect(getLoadableTotalWeightsKg(20, homeRack, 70)).toEqual([20, 40, 60]);
    expect(getLoadableTotalWeightsKg(20, homeRack, 60)).toEqual([20, 40, 60]);
  });
});
