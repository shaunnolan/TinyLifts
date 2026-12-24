import {
  REENTRY_ACK_COPY,
  REENTRY_CARD_COPY,
  REENTRY_COPY_POLICY,
  REENTRY_TIER_COPY,
  formatReentryDropLabel,
  formatReentryEaseCtaLabel,
  formatReentryHeadline,
  formatReentryPreviewLine,
} from '../copy/reentryCopy';

describe('Re-entry copy module and policy', () => {
  it('defines the fixed three-tier headlines, drop labels, and ease CTAs with true minus', () => {
    expect(formatReentryHeadline('couple-of-weeks')).toBe(
      'Been a couple of weeks'
    );
    expect(formatReentryHeadline('little-while')).toBe('Been a little while');
    expect(formatReentryHeadline('fresh-start')).toBe(
      'Welcome back — fresh start'
    );

    expect(formatReentryDropLabel(0.1)).toBe('−10%');
    expect(formatReentryDropLabel(0.2)).toBe('−20%');
    expect(formatReentryDropLabel(0.3)).toBe('−30%');
    expect(formatReentryEaseCtaLabel(0.1)).toBe('Ease back in (−10%)');
    expect(formatReentryEaseCtaLabel(0.2)).toBe('Ease back in (−20%)');
    expect(formatReentryEaseCtaLabel(0.3)).toBe('Ease back in (−30%)');

    for (const dropPct of [0.1, 0.2, 0.3]) {
      const label = formatReentryDropLabel(dropPct);
      expect(label.startsWith('\u2212')).toBe(true);
      expect(label.includes('-')).toBe(false);
      expect(formatReentryEaseCtaLabel(dropPct)).toContain(label);
    }
  });

  it('keeps the exact card body and action copy', () => {
    expect(REENTRY_CARD_COPY.body).toBe(
      'Easing down slightly helps your first session back feel smooth. Adjust all lifts, keep going as-is, or pick your own weights.'
    );
    expect(REENTRY_CARD_COPY.keepCurrentWeights).toBe('Keep current weights');
    expect(REENTRY_CARD_COPY.pickOwnWeight).toBe('Pick my own weight…');
    expect(REENTRY_CARD_COPY.pickOwnWeight.endsWith('\u2026')).toBe(true);
    expect(REENTRY_ACK_COPY.keepMessage).toBe(
      'Got it — keeping your current weights.'
    );
    expect(REENTRY_ACK_COPY.easeMessage).toBe(
      'All lifts eased back — ready when you are.'
    );
    expect(REENTRY_ACK_COPY.saveMessage).toBe(
      'Weights saved — ready when you are.'
    );
    expect(REENTRY_ACK_COPY.undoLabel).toBe('Undo');
  });

  it('formats the opening-lift preview line and omits unchanged weights', () => {
    expect(formatReentryPreviewLine('Squat', 70, 62)).toBe(
      'Squat: 70 kg → 62 kg'
    );
    expect(formatReentryPreviewLine('Squat', 62.5, 52.5)).toBe(
      'Squat: 62.5 kg → 52.5 kg'
    );
    expect(formatReentryPreviewLine('Squat', 70, 70)).toBeNull();
  });

  it('never embeds exact day counts, banned tone terms, or retired legacy copy', () => {
    const allCopy = JSON.stringify({
      REENTRY_TIER_COPY,
      REENTRY_CARD_COPY,
      REENTRY_ACK_COPY,
      dropLabels: [0.1, 0.2, 0.3].map(formatReentryDropLabel),
      easeLabels: [0.1, 0.2, 0.3].map(formatReentryEaseCtaLabel),
      preview: formatReentryPreviewLine('Squat', 70, 60),
    });

    expect(
      REENTRY_COPY_POLICY.exactDayCountPattern.test(allCopy)
    ).toBe(false);
    expect(
      REENTRY_COPY_POLICY.exactDayCountPattern.test('14 days')
    ).toBe(true);
    expect(
      REENTRY_COPY_POLICY.exactDayCountPattern.test('60+ days')
    ).toBe(true);

    const bannedTonePattern = new RegExp(
      REENTRY_COPY_POLICY.bannedToneTerms.join('|'),
      'i'
    );
    expect(bannedTonePattern.test(allCopy)).toBe(false);

    for (const legacyCopy of REENTRY_COPY_POLICY.removedLegacyCopy) {
      expect(allCopy).not.toContain(legacyCopy);
    }
  });
});
