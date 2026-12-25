import {
  darkPalette,
  fontFamilies,
  lightPalette,
  radii,
  spacing,
  touchTargets,
  typography,
} from '../theme/tokens';

describe('Design system tokens', () => {
  it('defines Chalk & Steel light palette and Iron & Graphite dark palette', () => {
    expect(lightPalette.canvas).toBe('#EEF1F3');
    expect(lightPalette.card).toBe('#FFFFFF');
    expect(lightPalette.accentPrimary).toBe('#10B981');
    expect(lightPalette.divider).toBe('#EEF2F5');
    expect(lightPalette.switchTrackOn).toBe('#10B981');
    expect(lightPalette.switchTrackOff).toBe('#CBD5E1');
    expect(lightPalette.switchThumb).toBe('#FFFFFF');

    expect(darkPalette.canvas).toBe('#0D1115');
    expect(darkPalette.card).toBe('#171D24');
    expect(darkPalette.accentPrimary).toBe('#10B981');
    expect(darkPalette.divider).toBe('#26303B');
    expect(darkPalette.switchTrackOn).toBe('#10B981');
    expect(darkPalette.switchTrackOff).toBe('#334155');
    expect(darkPalette.switchThumb).toBe('#FFFFFF');
  });

  it('defines layout spacing, radii, and touch target minimums', () => {
    expect(spacing.outerMargin).toBe(16);
    expect(spacing.sectionGap).toBe(12);
    expect(radii.card).toBe(12);
    expect(radii.pill).toBe(8);
    expect(radii.button).toBe(8);
    expect(touchTargets.min).toBe(48);
    expect(touchTargets.primaryButton).toBe(52);
  });

  it('uses Figtree font family across all typography tokens', () => {
    expect(Object.values(fontFamilies).every((f) => f.startsWith('Figtree_'))).toBe(true);
    expect(typography['display-1'].fontSize).toBe(44);
    expect(typography.h1.fontSize).toBe(28);
  });
});
