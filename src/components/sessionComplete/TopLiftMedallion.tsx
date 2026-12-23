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
          d="M 22.6 62.2 Q 22.8 57.2 19.2 53.7 Q 16.8 59.6 22.6 62.2 Z M 22.6 62.2 Q 18.7 57.2 13.5 60.9 Q 17.8 63.6 22.6 62.2 Z M 16.6 55.8 Q 18.3 51.0 16.0 46.6 Q 11.9 51.5 16.6 55.8 Z M 16.6 55.8 Q 14.4 49.8 8.4 51.7 Q 11.6 55.6 16.6 55.8 Z M 12.9 47.8 Q 15.9 43.8 15.1 38.8 Q 9.7 42.2 12.9 47.8 Z M 12.9 47.8 Q 12.6 41.4 6.3 41.4 Q 8.2 46.0 12.9 47.8 Z M 11.8 39.0 Q 16.0 36.2 16.7 31.2 Q 10.5 32.8 11.8 39.0 Z M 11.8 39.0 Q 13.5 32.9 7.5 30.9 Q 7.9 35.9 11.8 39.0 Z M 13.5 30.4 Q 18.3 28.9 20.5 24.4 Q 14.2 24.0 13.5 30.4 Z M 13.5 30.4 Q 17.0 25.1 11.9 21.3 Q 10.7 26.2 13.5 30.4 Z M 17.8 22.6 Q 22.8 22.8 26.3 19.2 Q 20.4 16.8 17.8 22.6 Z M 17.8 22.6 Q 22.8 18.7 19.1 13.5 Q 16.4 17.8 17.8 22.6 Z"
          fill={tokenColors.accent}
        />
        <Path
          testID="top-lift-medallion-leaves-right"
          d="M 57.4 62.2 Q 57.2 57.2 60.8 53.7 Q 63.2 59.6 57.4 62.2 Z M 57.4 62.2 Q 61.3 57.2 66.5 60.9 Q 62.2 63.6 57.4 62.2 Z M 63.4 55.8 Q 61.7 51.0 64.0 46.6 Q 68.1 51.5 63.4 55.8 Z M 63.4 55.8 Q 65.6 49.8 71.6 51.7 Q 68.4 55.6 63.4 55.8 Z M 67.1 47.8 Q 64.1 43.8 64.9 38.8 Q 70.3 42.2 67.1 47.8 Z M 67.1 47.8 Q 67.4 41.4 73.7 41.4 Q 71.8 46.0 67.1 47.8 Z M 68.2 39.0 Q 64.0 36.2 63.3 31.2 Q 69.5 32.8 68.2 39.0 Z M 68.2 39.0 Q 66.5 32.9 72.5 30.9 Q 72.1 35.9 68.2 39.0 Z M 66.5 30.4 Q 61.7 28.9 59.5 24.4 Q 65.8 24.0 66.5 30.4 Z M 66.5 30.4 Q 63.0 25.1 68.1 21.3 Q 69.3 26.2 66.5 30.4 Z M 62.2 22.6 Q 57.2 22.8 53.7 19.2 Q 59.6 16.8 62.2 22.6 Z M 62.2 22.6 Q 57.2 18.7 60.9 13.5 Q 63.6 17.8 62.2 22.6 Z"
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
