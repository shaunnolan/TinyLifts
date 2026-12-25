import {
  ADJUST_TRIGGER_COPY,
  WEIGHT_ADJUST_COPY,
  WEIGHT_ADJUST_POLICY,
  formatDecreaseWeightAccessibilityLabel,
  formatEachSideCaption,
  formatIncreaseWeightAccessibilityLabel,
  formatResetAccessibilityLabel,
  formatWasWeightLabel,
  formatWeightValueKg,
  formatWorkoutEyebrow,
} from '../copy/weightAdjustCopy';

describe('Weight-adjust copy module and policy', () => {
  it('owns the trigger and sheet static copy', () => {
    expect(ADJUST_TRIGGER_COPY.label).toBe('Adjust');
    expect(ADJUST_TRIGGER_COPY.accessibilityLabel).toBe(
      'Adjust working weight'
    );
    expect(WEIGHT_ADJUST_COPY.multiTitle).toBe('Pick your weights');
    expect(WEIGHT_ADJUST_COPY.multiSubtitle).toBe(
      'Steps match your available plates.'
    );
    expect(WEIGHT_ADJUST_COPY.singleSubtitle).toBe('Adjust working weight');
    expect(WEIGHT_ADJUST_COPY.saveWeights).toBe('Save weights');
    expect(WEIGHT_ADJUST_COPY.applyWeight).toBe('Apply weight');
    expect(WEIGHT_ADJUST_COPY.cancel).toBe('Cancel');
    expect(WEIGHT_ADJUST_COPY.reset).toBe('Reset');
    expect(WEIGHT_ADJUST_COPY.emptyBar).toBe('Empty bar');
    expect(WEIGHT_ADJUST_COPY.note).toBe(
      'Updates this set and remaining sets today.'
    );
    expect(WEIGHT_ADJUST_COPY.decrementGlyph).toBe('\u2212');
    expect(WEIGHT_ADJUST_COPY.incrementGlyph).toBe('+');
  });

  it('formats workout eyebrows, weight values, Was lines, captions, and labels', () => {
    expect(formatWorkoutEyebrow('A')).toBe('Workout A');
    expect(formatWorkoutEyebrow('B')).toBe('Workout B');
    expect(formatWeightValueKg(62.5)).toBe('62.5 kg');
    expect(formatWeightValueKg(70)).toBe('70 kg');
    expect(formatWasWeightLabel(70)).toBe('Was 70 kg');
    expect(formatWasWeightLabel(62.5)).toBe('Was 62.5 kg');
    expect(formatEachSideCaption([])).toBe('Empty bar');
    expect(formatEachSideCaption([10, 5])).toBe('Each side: 10 + 5 kg');
    expect(formatEachSideCaption([1.25])).toBe('Each side: 1.25 kg');
    expect(formatResetAccessibilityLabel(70)).toBe('Reset to 70 kg');
    expect(formatDecreaseWeightAccessibilityLabel()).toBe('Decrease weight');
    expect(formatIncreaseWeightAccessibilityLabel()).toBe('Increase weight');
    expect(formatDecreaseWeightAccessibilityLabel('Squat')).toBe(
      'Decrease Squat weight'
    );
    expect(formatIncreaseWeightAccessibilityLabel('Bench press')).toBe(
      'Increase Bench press weight'
    );
  });

  it('keeps retired helper lines and preview delta glyphs out of sheet copy', () => {
    const allCopy = JSON.stringify({
      ADJUST_TRIGGER_COPY,
      WEIGHT_ADJUST_COPY,
      captions: [
        formatEachSideCaption([]),
        formatEachSideCaption([10, 5]),
      ],
      labels: [
        formatWasWeightLabel(70),
        formatResetAccessibilityLabel(70),
        formatDecreaseWeightAccessibilityLabel('Squat'),
        formatIncreaseWeightAccessibilityLabel('Squat'),
      ],
    });

    expect(
      WEIGHT_ADJUST_POLICY.removedHelperLinePattern.test(allCopy)
    ).toBe(false);
    expect(
      WEIGHT_ADJUST_POLICY.removedHelperLinePattern.test(
        'Keep the 10 kg on the bar'
      )
    ).toBe(true);
    expect(allCopy).not.toContain(
      WEIGHT_ADJUST_POLICY.removedLoadingArrowGlyph
    );
    expect(WEIGHT_ADJUST_POLICY.previewShowsDeltaBracket).toBe(false);
  });
});
