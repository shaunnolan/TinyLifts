import {
  canExtendRest,
  formatRestTime,
  getRestElapsedMs,
  getRestProgress,
  getRestRemainingMs,
  getRestSnack,
  getRestSnackIndex,
  getRestStage,
  isRestSnackVisible,
  isSingleCueDue,
  resolveRestExtension,
  REST_DURATION_MS,
  REST_EXTEND_STEP_MS,
  REST_MAX_DURATION_MS,
  REST_SNACKS,
  REST_SNACK_INTERVAL_MS,
  shouldKeepRestCuePlayed,
  SINGLE_CUE_REARM_THRESHOLD_MS,
  SINGLE_CUE_THRESHOLD_MS,
} from '../rest/restTimer';
import { REST_SNACK_COPY_POLICY } from '../copy/restCopy';

describe('Rest timer helpers', () => {
  it('derives remaining time from a saved restEndsAt timestamp', () => {
    const restEndsAt = 1_000_000 + REST_DURATION_MS;

    expect(getRestRemainingMs(restEndsAt, 1_000_000)).toBe(180_000);
    expect(getRestRemainingMs(restEndsAt, 1_060_000)).toBe(120_000);
    expect(getRestRemainingMs(restEndsAt, 1_500_000)).toBe(0);
  });

  it('formats the countdown as MM:SS with ceiling so 03:00 shows at start', () => {
    expect(formatRestTime(180_000)).toBe('03:00');
    expect(formatRestTime(179_001)).toBe('03:00');
    expect(formatRestTime(150_000)).toBe('02:30');
    expect(formatRestTime(30_000)).toBe('00:30');
    expect(formatRestTime(30_001)).toBe('00:31');
    expect(formatRestTime(9_000)).toBe('00:09');
    expect(formatRestTime(1)).toBe('00:01');
    expect(formatRestTime(0)).toBe('00:00');
    expect(formatRestTime(-500)).toBe('00:00');
  });

  it('rotates Rest Snacks every 20 seconds and loops', () => {
    expect(REST_SNACK_INTERVAL_MS).toBe(20_000);
    expect(getRestSnackIndex(0)).toBe(0);
    expect(getRestSnackIndex(19_999)).toBe(0);
    expect(getRestSnackIndex(20_000)).toBe(1);
    expect(getRestSnackIndex(39_999)).toBe(1);
    expect(getRestSnackIndex(40_000)).toBe(2);
    expect(getRestSnackIndex(60_000)).toBe(0);
    expect(getRestSnack(0)).toBe(REST_SNACKS[0]);
    expect(getRestSnack(20_000)).toBe(REST_SNACKS[1]);
    expect(getRestSnack(40_000)).toBe(REST_SNACKS[2]);
  });

  it('uses the standardized three-snack pool and none of the retired variants', () => {
    expect(REST_SNACKS).toEqual([
      'Mobility snack: 3 deep bodyweight hip hinges',
      'Bar check: Are collars locked?',
      'Focus: Where are your eyes looking on rep 1?',
    ]);
    const poolText = REST_SNACKS.join(' ');
    for (const retired of REST_SNACK_COPY_POLICY.retiredVariants) {
      expect(poolText).not.toContain(retired);
    }
  });

  it('shows Rest Snacks only before the 00:30 single-cue window', () => {
    expect(isRestSnackVisible(180_000)).toBe(true);
    expect(isRestSnackVisible(30_001)).toBe(true);
    expect(isRestSnackVisible(30_000)).toBe(false);
    expect(isRestSnackVisible(0)).toBe(false);
  });

  it('makes the single cue due inside the final 30 seconds but never at 0:00', () => {
    expect(SINGLE_CUE_THRESHOLD_MS).toBe(30_000);
    expect(isSingleCueDue(30_001)).toBe(false);
    expect(isSingleCueDue(30_000)).toBe(true);
    expect(isSingleCueDue(1)).toBe(true);
    expect(isSingleCueDue(0)).toBe(false);
    expect(isSingleCueDue(-100)).toBe(false);
  });

  it('classifies rest stages for snacks, single cue, and silent complete', () => {
    expect(getRestStage(180_000)).toBe('snacks');
    expect(getRestStage(30_001)).toBe('snacks');
    expect(getRestStage(30_000)).toBe('single-cue');
    expect(getRestStage(1)).toBe('single-cue');
    expect(getRestStage(0)).toBe('complete');
  });

  it('computes elapsed time and shrinking progress bar value', () => {
    expect(getRestElapsedMs(180_000)).toBe(0);
    expect(getRestElapsedMs(120_000)).toBe(60_000);
    expect(getRestElapsedMs(0)).toBe(180_000);
    expect(getRestProgress(180_000)).toBe(1);
    expect(getRestProgress(90_000)).toBe(0.5);
    expect(getRestProgress(0)).toBe(0);
    expect(getRestProgress(-10)).toBe(0);
    expect(getRestProgress(180_000, 210_000)).toBeCloseTo(6 / 7);
    expect(getRestProgress(210_000, 210_000)).toBe(1);
  });

  it('extends rest by 30s while clamping the remaining time at 7:00', () => {
    expect(REST_EXTEND_STEP_MS).toBe(30_000);
    expect(REST_MAX_DURATION_MS).toBe(420_000);

    const now = 1_000_000;
    const extended = resolveRestExtension(now + 180_000, now);
    expect(extended).toEqual({
      restEndsAt: now + 210_000,
      addedMs: 30_000,
      remainingMs: 210_000,
    });

    const nearCeiling = resolveRestExtension(now + 405_000, now);
    expect(nearCeiling).toEqual({
      restEndsAt: now + 420_000,
      addedMs: 15_000,
      remainingMs: 420_000,
    });

    const atCeiling = resolveRestExtension(now + 420_000, now);
    expect(atCeiling).toEqual({
      restEndsAt: now + 420_000,
      addedMs: 0,
      remainingMs: 420_000,
    });

    const expired = resolveRestExtension(now - 1_000, now);
    expect(expired).toEqual({
      restEndsAt: now - 1_000,
      addedMs: 0,
      remainingMs: 0,
    });
  });

  it('allows extending only while rest is active and below 7:00', () => {
    expect(canExtendRest(420_000)).toBe(false);
    expect(canExtendRest(420_001)).toBe(false);
    expect(canExtendRest(419_999)).toBe(true);
    expect(canExtendRest(180_000)).toBe(true);
    expect(canExtendRest(1)).toBe(true);
    expect(canExtendRest(0)).toBe(false);
    expect(canExtendRest(-50)).toBe(false);
  });

  it('keeps the single cue spent for small bumps but re-arms it strictly above 1:00', () => {
    expect(SINGLE_CUE_REARM_THRESHOLD_MS).toBe(60_000);
    expect(shouldKeepRestCuePlayed(false, 45_000)).toBe(false);
    expect(shouldKeepRestCuePlayed(false, 120_000)).toBe(false);
    expect(shouldKeepRestCuePlayed(true, 45_000)).toBe(true);
    expect(shouldKeepRestCuePlayed(true, 60_000)).toBe(true);
    expect(shouldKeepRestCuePlayed(true, 60_001)).toBe(false);
    expect(shouldKeepRestCuePlayed(true, 65_000)).toBe(false);
  });
});
