import React from 'react';
import { StyleSheet, View } from 'react-native';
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

/**
 * Commemorative top-lift token and status pill rendered as one vertically
 * centered stack: a 52px circular weight-plate medallion with the session's
 * heaviest working weight/lift, plus a detached pill beneath it ("NEW PR" or
 * "TOP LIFT"). Returns null when the session has no top lift to celebrate.
 */
export function TopLiftMedallion({ topLift }: TopLiftMedallionProps) {
  const { mode } = useTheme();

  if (!topLift) {
    return null;
  }

  const weightLabel = formatWeightKg(topLift.weightKg);
  const weightUnitLabel = HERO_SUMMARY_COPY.weightUnit.toUpperCase();
  const liftLabel = topLift.liftName.toUpperCase();
  const pillLabel = topLift.isPersonalRecord
    ? SESSION_COMPLETE_COPY.newPrLabel
    : SESSION_COMPLETE_COPY.topLiftLabel;

  return (
    <View testID="top-lift-stack" style={styles.stack}>
      <Svg
        testID="top-lift-medallion"
        width={52}
        height={52}
        viewBox="0 0 52 52"
        fill="none"
      >
        <Circle
          testID="top-lift-medallion-rim"
          cx={26}
          cy={26}
          r={24.5}
          stroke="#B58D3D"
          strokeWidth={2.5}
          fill="#ECFDF5"
        />
        <Circle
          testID="top-lift-medallion-notches"
          cx={26}
          cy={26}
          r={22.5}
          stroke="#059669"
          strokeWidth={1.2}
          strokeDasharray="2, 3"
          opacity={0.35}
        />
        <Circle
          testID="top-lift-medallion-ring"
          cx={26}
          cy={26}
          r={19}
          stroke="#059669"
          strokeWidth={1.8}
          fill="none"
        />
        <Path
          testID="top-lift-medallion-laurel-left"
          d="M 12 28 C 11 23, 13 18, 16 14"
          stroke="#059669"
          strokeWidth={1}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          testID="top-lift-medallion-laurel-right"
          d="M 40 28 C 41 23, 39 18, 36 14"
          stroke="#059669"
          strokeWidth={1}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          testID="top-lift-medallion-leaves-left"
          d="M 12 24 L 10 22 M 12.5 20 L 10.5 18 M 13.5 16 L 12 14"
          stroke="#059669"
          strokeWidth={1}
          strokeLinecap="round"
        />
        <Path
          testID="top-lift-medallion-leaves-right"
          d="M 40 24 L 42 22 M 39.5 20 L 41.5 18 M 38.5 16 L 40 14"
          stroke="#059669"
          strokeWidth={1}
          strokeLinecap="round"
        />
        <Circle
          testID="top-lift-medallion-collar"
          cx={26}
          cy={26}
          r={10.5}
          stroke="#B58D3D"
          strokeWidth={1}
          fill="#FFFFFF"
        />
        <SvgText
          testID="top-lift-medallion-weight"
          x={26}
          y={24.5}
          textAnchor="middle"
          fontFamily={fontFamilies.extrabold}
          fontSize={12}
          fontWeight="800"
          fill="#047857"
          letterSpacing={-0.2}
        >
          {weightLabel}
        </SvgText>
        <SvgText
          testID="top-lift-medallion-unit"
          x={26}
          y={32.5}
          textAnchor="middle"
          fontFamily={fontFamilies.bold}
          fontSize={6.5}
          fontWeight="700"
          fill="#047857"
        >
          {weightUnitLabel}
        </SvgText>
        <SvgText
          testID="top-lift-medallion-lift"
          x={26}
          y={41.5}
          textAnchor="middle"
          fontFamily={fontFamilies.bold}
          fontSize={5.5}
          fontWeight="700"
          fill="#059669"
          letterSpacing={0.4}
        >
          {liftLabel}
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
    height: 15,
    minWidth: 42,
    borderRadius: 9999,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontFamily: fontFamilies.bold,
    fontSize: 9,
    lineHeight: 11,
    letterSpacing: 0.5,
    color: '#FFFFFF',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
