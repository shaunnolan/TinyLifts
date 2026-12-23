import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { HERO_SUMMARY_COPY } from '../../copy/ledgerCopy';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { formatWeightKg } from '../../copy/weight';
import type { TopLiftSummary } from '../../ledger/ledgerMath';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies } from '../../theme/tokens';
import { AppText } from '../ui';

export interface TopLiftMedallionProps {
  topLift: TopLiftSummary | null;
}

const TOKEN_COLORS = {
  light: {
    rim: '#B58D3D',
    background: '#ECFDF5',
    centerBackground: '#FFFFFF',
    ink: '#047857',
    accent: '#059669',
  },
  dark: {
    rim: '#C9A24E',
    background: '#0D2820',
    centerBackground: '#171D24',
    ink: '#34D399',
    accent: '#10B981',
  },
} as const;

// Numerals are horizontally centered and sit slightly above the r=19 collar
// center (cy=40) using Figtree cap heights (~12/10/9 units at 18/15/13px).
// The unit baseline sits 10.5 units lower so the numeral-to-unit ink gap stays
// consistent (~4.5 units).
const TOKEN_NUMERAL_BASELINES = {
  18: 44,
  15: 43,
  13: 42.5,
} as const;
const TOKEN_UNIT_BASELINE_OFFSET = 10.5;

/**
 * Commemorative top-lift token and status pill rendered as one vertically
 * centered stack: a responsive 76px/72px circular weight-plate medallion with
 * the session's winning token weight and a detached pill beneath it
 * ("NEW PR", "TOP LIFT", or "WARM-UP"). Returns null when there is no top lift.
 */
export function TopLiftMedallion({ topLift }: TopLiftMedallionProps) {
  const { mode } = useTheme();
  const { width } = useWindowDimensions();

  if (!topLift) {
    return null;
  }

  const tokenColors = TOKEN_COLORS[mode];
  const tokenSize = width <= 360 ? 72 : 76;
  const weightLabel = formatWeightKg(topLift.weightKg);
  const isDecimal = weightLabel.includes('.');
  const weightFontSize = isDecimal || weightLabel.length > 3
    ? 13
    : weightLabel.length === 3
      ? 15
      : 18;
  const weightY = TOKEN_NUMERAL_BASELINES[weightFontSize];
  const unitY = weightY + TOKEN_UNIT_BASELINE_OFFSET;
  const weightUnitLabel = HERO_SUMMARY_COPY.weightUnit.toUpperCase();
  const pillLabel =
    topLift.kind === 'personal-record'
      ? SESSION_COMPLETE_COPY.newPrLabel
      : topLift.kind === 'top-lift'
        ? SESSION_COMPLETE_COPY.topLiftLabel
        : SESSION_COMPLETE_COPY.warmupLabel;

  return (
    <View testID="top-lift-stack" style={styles.stack}>
      <Svg
        testID="top-lift-medallion"
        width={tokenSize}
        height={tokenSize}
        viewBox="0 0 80 80"
        fill="none"
      >
        <Circle
          testID="top-lift-medallion-rim"
          cx={40}
          cy={40}
          r={38}
          stroke={tokenColors.rim}
          strokeWidth={3}
          fill={tokenColors.background}
        />
        <Circle
          testID="top-lift-medallion-notches"
          cx={40}
          cy={40}
          r={34.5}
          stroke={tokenColors.accent}
          strokeWidth={1.5}
          strokeDasharray="2.5 3.5"
          opacity={0.35}
        />
        <Path
          testID="top-lift-medallion-laurel-left"
          d="M 28.5 65.8 A 28.2 28.2 0 0 1 21.1 19.0"
          stroke={tokenColors.accent}
          strokeWidth={1.3}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          testID="top-lift-medallion-laurel-right"
          d="M 51.5 65.8 A 28.2 28.2 0 0 0 58.9 19.0"
          stroke={tokenColors.accent}
          strokeWidth={1.3}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          testID="top-lift-medallion-leaves-left"
          d="M 25.9 64.4 Q 22.4 63.9 20.8 67.5 Q 24.8 67.8 25.9 64.4 Z M 18.4 58.1 Q 21.5 56.4 20.6 52.5 Q 17.2 54.8 18.4 58.1 Z M 13.5 49.6 Q 11.2 47.0 7.6 48.7 Q 10.5 51.5 13.5 49.6 Z M 11.8 40.0 Q 15.3 40.7 17.1 37.1 Q 13.1 36.7 11.8 40.0 Z M 13.5 30.4 Q 13.5 26.8 9.5 25.8 Q 10.0 29.8 13.5 30.4 Z M 18.4 21.9 Q 20.6 24.7 24.3 23.0 Q 21.5 20.1 18.4 21.9 Z"
          fill={tokenColors.accent}
        />
        <Path
          testID="top-lift-medallion-leaves-right"
          d="M 54.1 64.4 Q 57.6 63.9 59.2 67.5 Q 55.2 67.8 54.1 64.4 Z M 61.6 58.1 Q 58.5 56.4 59.4 52.5 Q 62.8 54.8 61.6 58.1 Z M 66.5 49.6 Q 68.8 47.0 72.4 48.7 Q 69.5 51.5 66.5 49.6 Z M 68.2 40.0 Q 64.7 40.7 62.9 37.1 Q 66.9 36.7 68.2 40.0 Z M 66.5 30.4 Q 66.5 26.8 70.5 25.8 Q 70.0 29.8 66.5 30.4 Z M 61.6 21.9 Q 59.4 24.7 55.7 23.0 Q 58.5 20.1 61.6 21.9 Z"
          fill={tokenColors.accent}
        />
        <Circle
          testID="top-lift-medallion-anchor"
          cx={40}
          cy={66.2}
          r={1.5}
          fill={tokenColors.accent}
        />
        <Circle
          testID="top-lift-medallion-collar"
          cx={40}
          cy={40}
          r={19}
          stroke={tokenColors.rim}
          strokeWidth={1.2}
          fill={tokenColors.centerBackground}
        />
        <SvgText
          testID="top-lift-medallion-weight"
          x={40}
          y={weightY}
          textAnchor="middle"
          fontFamily={fontFamilies.extrabold}
          fontSize={weightFontSize}
          fontWeight="800"
          fill={tokenColors.ink}
          letterSpacing={-0.3}
        >
          {weightLabel}
        </SvgText>
        <SvgText
          testID="top-lift-medallion-unit"
          x={40}
          y={unitY}
          textAnchor="middle"
          fontFamily={fontFamilies.bold}
          fontSize={7.5}
          fontWeight="700"
          fill={tokenColors.ink}
          letterSpacing={0.4}
        >
          {weightUnitLabel}
        </SvgText>
      </Svg>

      <View
        testID="top-lift-pill"
        style={[
          styles.pill,
          { backgroundColor: mode === 'light' ? '#059669' : '#047857' },
        ]}
      >
        <AppText
          testID="top-lift-pill-text"
          numberOfLines={1}
          style={styles.pillText}
        >
          {pillLabel}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    alignItems: 'center',
    gap: 6,
  },
  pill: {
    height: 18,
    minWidth: 42,
    borderRadius: 9999,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontFamily: fontFamilies.bold,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.5,
    color: '#FFFFFF',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
