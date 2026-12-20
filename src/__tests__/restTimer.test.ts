import {
  formatRestTime,
  getRestElapsedMs,
  getRestProgress,
  getRestRemainingMs,
  getRestSnack,
  getRestSnackIndex,
  getRestStage,
  isRestSnackVisible,
  isSingleCueDue,
  REST_DURATION_MS,
  REST_SNACK_INTERVAL_MS,
  SINGLE_CUE_THRESHOLD_MS,
} from '../rest/restTimer';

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
    expect(getRestSnack(0)).toBe(
      'Mobility snack: 3 deep bodyweight hip hinges'
    );
    expect(getRestSnack(20_000)).toBe('Bar check: Are collars locked?');
    expect(getRestSnack(40_000)).toBe(
      'Focus: Where are your eyes looking on rep 1?'
    );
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
  });
});
