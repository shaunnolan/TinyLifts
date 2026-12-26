import {
  allRecoveryCopy,
  formatUndoLinkForSet,
  formatUndoWorkSetLink,
  PAUSE_WORKOUT_COPY,
  RECOVERY_COPY_POLICY,
  UNDO_COPY,
  UNFINISHED_WORKOUT_COPY,
} from '../copy/recoveryCopy';

describe('Recovery copy module and policy', () => {
  it('formats the quiet inline Undo link for work sets and final warm-ups', () => {
    expect(formatUndoWorkSetLink(5)).toBe('Logged 5 reps · Undo');
    expect(formatUndoWorkSetLink(1)).toBe('Logged 1 rep · Undo');
    expect(formatUndoWorkSetLink(4)).toBe('Logged 4 reps · Undo');
    expect(UNDO_COPY.warmupLink).toBe('Logged warm-up · Undo');
    expect(formatUndoLinkForSet({ role: 'work', reps: 5 })).toBe(
      formatUndoWorkSetLink(5)
    );
    expect(formatUndoLinkForSet({ role: 'work', reps: 4 })).toBe(
      formatUndoWorkSetLink(4)
    );
    expect(formatUndoLinkForSet({ role: 'warmup', reps: 5 })).toBe(
      UNDO_COPY.warmupLink
    );
  });

  it('keeps calm Pause workout sheet and Discard confirm copy', () => {
    expect(PAUSE_WORKOUT_COPY.title).toBe('Pause workout?');
    expect(PAUSE_WORKOUT_COPY.keepLifting).toBe('Keep lifting');
    expect(PAUSE_WORKOUT_COPY.saveAndLeave).toBe('Save & leave');
    expect(PAUSE_WORKOUT_COPY.discardWorkout).toBe('Discard workout');
    expect(PAUSE_WORKOUT_COPY.discardConfirmTitle).toBe(
      'Discard this workout?'
    );
    expect(PAUSE_WORKOUT_COPY.discardConfirmAction).toBe('Discard');
    expect(PAUSE_WORKOUT_COPY.discardConfirmKeepLifting).toBe('Keep lifting');
  });

  it('keeps the Unfinished workout Launch card copy free of elapsed counts', () => {
    expect(UNFINISHED_WORKOUT_COPY.title).toBe('Unfinished workout');
    expect(UNFINISHED_WORKOUT_COPY.body).toBe(
      'Pick up where you left off, or start fresh.'
    );
    expect(UNFINISHED_WORKOUT_COPY.resume).toBe('Resume');
    expect(UNFINISHED_WORKOUT_COPY.discard).toBe('Discard');
  });

  it('never embeds exact elapsed day counts or shame/status language', () => {
    const allCopy = allRecoveryCopy().join(' | ');

    expect(RECOVERY_COPY_POLICY.exactDayCountPattern.test(allCopy)).toBe(false);
    expect(RECOVERY_COPY_POLICY.exactDayCountPattern.test('1 day')).toBe(true);
    expect(RECOVERY_COPY_POLICY.exactDayCountPattern.test('24 hours')).toBe(
      false
    );
    expect(RECOVERY_COPY_POLICY.exactDayCountPattern.test('14 days')).toBe(
      true
    );

    const bannedTonePattern = new RegExp(
      `\\b(?:${RECOVERY_COPY_POLICY.bannedToneTerms.join('|')})\\b`,
      'i'
    );
    expect(bannedTonePattern.test(allCopy)).toBe(false);
    for (const label of RECOVERY_COPY_POLICY.bannedStatusLabels) {
      expect(allCopy).not.toContain(label);
    }
  });
});
