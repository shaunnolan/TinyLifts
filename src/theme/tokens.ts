export type ThemeMode = 'light' | 'dark';

export interface ColorPalette {
  canvas: string;
  card: string;
  surfaceTint: string;
  border: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accentPrimary: string;
  inkOnAccent: string;
  selectedTint: string;
  selectedBorder: string;
  selectionFill: string;
  selectionBorder: string;
  selectionInk: string;
  warning: string;
  warningTint: string;
  warningBorder: string;
  warningInk: string;
  accentBlue: string;
  destructive: string;
  divider: string;
  switchTrackOn: string;
  switchTrackOff: string;
  switchThumb: string;
}

export const lightPalette: ColorPalette = {
  canvas: '#EEF1F3',
  card: '#FFFFFF',
  surfaceTint: '#F8FAFC',
  border: '#DDE3E8',
  inkPrimary: '#12161A',
  inkSecondary: '#56606B',
  inkMuted: '#7E8B98',
  accentPrimary: '#10B981',
  inkOnAccent: '#FFFFFF',
  selectedTint: '#ECFDF5',
  selectedBorder: '#059669',
  selectionFill: '#ECFDF5',
  selectionBorder: '#10B981',
  selectionInk: '#047857',
  warning: '#F59E0B',
  warningTint: '#FFF8E1',
  warningBorder: '#F2C14E',
  warningInk: '#8A5A00',
  accentBlue: '#2563EB',
  destructive: '#EF4444',
  divider: '#EEF2F5',
  switchTrackOn: '#10B981',
  switchTrackOff: '#CBD5E1',
  switchThumb: '#FFFFFF',
};

export const darkPalette: ColorPalette = {
  canvas: '#0D1115',
  card: '#171D24',
  surfaceTint: '#161C23',
  border: '#26303B',
  inkPrimary: '#F8FAFC',
  inkSecondary: '#94A3B8',
  inkMuted: '#64748B',
  accentPrimary: '#10B981',
  inkOnAccent: '#042F21',
  selectedTint: '#064E3B',
  selectedBorder: '#34D399',
  selectionFill: '#0D2820',
  selectionBorder: '#10B981',
  selectionInk: '#34D399',
  warning: '#F59E0B',
  warningTint: '#2A2113',
  warningBorder: '#B7791F',
  warningInk: '#FDE68A',
  accentBlue: '#3B82F6',
  destructive: '#EF4444',
  divider: '#26303B',
  switchTrackOn: '#10B981',
  switchTrackOff: '#334155',
  switchThumb: '#FFFFFF',
};

export const spacing = {
  outerMargin: 16,
  sectionGap: 12,
  cardPadding: 14,
  cardPaddingCompact: 12,
} as const;

export const radii = {
  card: 12,
  pill: 8,
  button: 8,
  sheet: 16,
} as const;

export const touchTargets = {
  min: 48,
  primaryButton: 52,
} as const;

export type TypographyVariant =
  | 'display-1'
  | 'display-timer'
  | 'h1'
  | 'h2'
  | 'body-lg'
  | 'body-md'
  | 'body-sm'
  | 'caption';

export interface TypographyStyleToken {
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  fontFamily: string;
}

export const fontFamilies = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_800ExtraBold',
} as const;

export const typography: Record<TypographyVariant, TypographyStyleToken> = {
  'display-1': {
    fontSize: 44,
    lineHeight: 56,
    letterSpacing: -0.02 * 44,
    fontFamily: fontFamilies.extrabold,
  },
  'display-timer': {
    fontSize: 44,
    lineHeight: 54,
    letterSpacing: 0,
    fontFamily: fontFamilies.bold,
  },
  h1: {
    fontSize: 28,
    lineHeight: Math.round(28 * 1.2),
    letterSpacing: -0.01 * 28,
    fontFamily: fontFamilies.extrabold,
  },
  h2: {
    fontSize: 20,
    lineHeight: Math.round(20 * 1.3),
    letterSpacing: -0.01 * 20,
    fontFamily: fontFamilies.bold,
  },
  'body-lg': {
    fontSize: 16,
    lineHeight: Math.round(16 * 1.4),
    letterSpacing: 0,
    fontFamily: fontFamilies.semibold,
  },
  'body-md': {
    fontSize: 14,
    lineHeight: Math.round(14 * 1.4),
    letterSpacing: 0,
    fontFamily: fontFamilies.regular,
  },
  'body-sm': {
    fontSize: 12,
    lineHeight: Math.round(12 * 1.4),
    letterSpacing: 0.01 * 12,
    fontFamily: fontFamilies.medium,
  },
  caption: {
    fontSize: 11,
    lineHeight: Math.round(11 * 1.3),
    letterSpacing: 0.02 * 11,
    fontFamily: fontFamilies.medium,
  },
};
