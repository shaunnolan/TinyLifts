import { findBannedNotificationTerms } from '../notifications/notificationCopy';
import {
  DELOAD_MESSAGE,
  DELOAD_NOTICE_COPY,
  formatDeloadNotice,
  formatDeloadNoticeLine,
  getMaintenanceCue,
  getReducedSessionChoiceCopy,
  isMaintenanceBatteryMode,
  MAINTENANCE_CUE_COPY,
  PROGRESSION_COPY,
  PROGRESSION_POLICY,
  REDUCED_SESSION_CHOICE_COPY,
  formatReducedSessionChoiceBody,
} from '../copy/progressionCopy';

const bannedShamePattern = new RegExp(
  PROGRESSION_POLICY.bannedShameTerms.join('|'),
  'i'
);

describe('Progression, maintenance, deload, and keep-going copy', () => {
  it('exposes the calm maintenance cue only for half and low battery', () => {
    expect(isMaintenanceBatteryMode('half')).toBe(true);
    expect(isMaintenanceBatteryMode('low')).toBe(true);
    expect(isMaintenanceBatteryMode('full')).toBe(false);

    expect(getMaintenanceCue('full')).toBeNull();
    expect(MAINTENANCE_CUE_COPY.full).toBeNull();
    for (const battery of ['half', 'low'] as const) {
      const cue = getMaintenanceCue(battery);
      expect(cue).toBe(MAINTENANCE_CUE_COPY[battery]);
      expect(cue).toBeTruthy();
      expect(cue).not.toMatch(/[\r\n]/);
      expect(cue).toMatch(/maintenance/i);
      expect(cue).toMatch(/weight holds/i);
      expect(cue).toMatch(/no stall penalty/i);
      expect(cue).not.toMatch(bannedShamePattern);
      expect(findBannedNotificationTerms(cue!)).toEqual([]);
      expect(cue).not.toMatch(PROGRESSION_POLICY.hiddenStallCounterPattern);
    }
  });

  it('uses inventory-rounded deload notice copy with the new target load', () => {
    expect(DELOAD_MESSAGE).toBe(PROGRESSION_COPY.deloadMessage);
    expect(DELOAD_MESSAGE).toContain(PROGRESSION_POLICY.deloadRoundingPhrase);
    expect(DELOAD_MESSAGE).not.toMatch(
      PROGRESSION_POLICY.retiredDeloadRoundingPattern
    );
    expect(DELOAD_MESSAGE).not.toMatch(bannedShamePattern);
    expect(findBannedNotificationTerms(DELOAD_MESSAGE)).toEqual([]);

    const notice = formatDeloadNotice(62.5);
    expect(notice).toContain(DELOAD_NOTICE_COPY.explanation);
    expect(notice).toContain('62.5 kg');
    expect(notice).not.toMatch(
      PROGRESSION_POLICY.retiredDeloadRoundingPattern
    );
    expect(notice).not.toMatch(bannedShamePattern);
    expect(findBannedNotificationTerms(notice)).toEqual([]);
    expect(notice).not.toMatch(PROGRESSION_POLICY.hiddenStallCounterPattern);

    const line = formatDeloadNoticeLine('Squat', 70, 62.5);
    expect(line).toContain('Squat');
    expect(line).toContain('70 kg');
    expect(line).toContain('62.5 kg');
    expect(line).toContain(DELOAD_NOTICE_COPY.roundingNote);
    expect(line).not.toMatch(bannedShamePattern);
  });

  it('offers explicit finish and keep-going options for reduced battery sessions', () => {
    expect(REDUCED_SESSION_CHOICE_COPY.finishCta).toBeTruthy();
    expect(REDUCED_SESSION_CHOICE_COPY.keepGoingCta).toBeTruthy();
    expect(REDUCED_SESSION_CHOICE_COPY.finishCta).not.toBe(
      REDUCED_SESSION_CHOICE_COPY.keepGoingCta
    );
    expect(REDUCED_SESSION_CHOICE_COPY.finishAccessibilityLabel).toBeTruthy();
    expect(REDUCED_SESSION_CHOICE_COPY.keepGoingAccessibilityLabel).toBeTruthy();

    for (const battery of ['half', 'low'] as const) {
      const body = formatReducedSessionChoiceBody(battery);
      expect(body).toBe(
        battery === 'low'
          ? REDUCED_SESSION_CHOICE_COPY.lowBody
          : REDUCED_SESSION_CHOICE_COPY.halfBody
      );
      expect(body).toMatch(/keep going/i);
      expect(body).not.toMatch(bannedShamePattern);
      const copy = getReducedSessionChoiceCopy(battery);
      expect(copy).toEqual({
        title: REDUCED_SESSION_CHOICE_COPY.title,
        body,
        finishLabel: REDUCED_SESSION_CHOICE_COPY.finishCta,
        finishAccessibilityLabel:
          REDUCED_SESSION_CHOICE_COPY.finishAccessibilityLabel,
        keepGoingLabel: REDUCED_SESSION_CHOICE_COPY.keepGoingCta,
        keepGoingAccessibilityLabel:
          REDUCED_SESSION_CHOICE_COPY.keepGoingAccessibilityLabel,
      });
    }
    expect(formatReducedSessionChoiceBody('half')).not.toBe(
      formatReducedSessionChoiceBody('low')
    );

    const allChoiceCopy = [
      REDUCED_SESSION_CHOICE_COPY.title,
      REDUCED_SESSION_CHOICE_COPY.halfBody,
      REDUCED_SESSION_CHOICE_COPY.lowBody,
      REDUCED_SESSION_CHOICE_COPY.finishCta,
      REDUCED_SESSION_CHOICE_COPY.keepGoingCta,
      REDUCED_SESSION_CHOICE_COPY.finishAccessibilityLabel,
      REDUCED_SESSION_CHOICE_COPY.keepGoingAccessibilityLabel,
    ];
    for (const text of allChoiceCopy) {
      expect(text).not.toMatch(bannedShamePattern);
      expect(findBannedNotificationTerms(text)).toEqual([]);
      expect(text).not.toMatch(PROGRESSION_POLICY.hiddenStallCounterPattern);
    }
  });

  it('defines copy-policy guards for hidden stall counters and retired wording', () => {
    expect(PROGRESSION_POLICY.retiredDeloadRoundingPattern.test('nearest 2.5 kg')).toBe(
      true
    );
    expect(PROGRESSION_POLICY.retiredDeloadRoundingPhrase).toBe('nearest 2.5 kg');
    expect(PROGRESSION_POLICY.hiddenStallCounterPattern.test('1/3')).toBe(true);
    expect(PROGRESSION_POLICY.hiddenStallCounterPattern.test('2/3')).toBe(true);
    expect(
      PROGRESSION_POLICY.hiddenStallCounterPattern.test('Try 2 of 3')
    ).toBe(true);
    expect(PROGRESSION_POLICY.hiddenStallCounterPattern.test('5 reps')).toBe(
      false
    );
  });
});
