import React from 'react';
import Svg, { Rect } from 'react-native-svg';

export interface RightSleeveGeometry {
  viewBoxWidth: number;
  viewBoxHeight: number;
  centerY: number;
  shaftX: number;
  shaftWidth: number;
  shaftHeight: number;
  flangeWidth: number;
  flangeHeight: number;
  sleeveWidth: number;
  sleeveHeight: number;
}

/**
 * Screen 1: right half of an empty Olympic barbell anchored on the left, with
 * the shoulder flange stepping up to the open loadable sleeve on the right.
 */
export const EMPTY_BAR_SLEEVE_GEOMETRY: RightSleeveGeometry = {
  viewBoxWidth: 280,
  viewBoxHeight: 44,
  centerY: 22,
  shaftX: 8,
  shaftWidth: 190,
  shaftHeight: 10,
  flangeWidth: 14,
  flangeHeight: 26,
  sleeveWidth: 60,
  sleeveHeight: 18,
};

/**
 * Screen 2: same right-sleeve silhouette, with a longer sleeve so the LIFO
 * plate stack has room while keeping the inner shaft on the left.
 */
export const PLATE_SLEEVE_GEOMETRY: RightSleeveGeometry = {
  viewBoxWidth: 360,
  viewBoxHeight: 84,
  centerY: 42,
  shaftX: 8,
  shaftWidth: 52,
  shaftHeight: 10,
  flangeWidth: 10,
  flangeHeight: 26,
  sleeveWidth: 278,
  sleeveHeight: 18,
};

export interface RightSleeveColors {
  shaft: string;
  flange: string;
  sleeve: string;
  outline: string;
}

export const RIGHT_SLEEVE_COLORS: Record<'light' | 'dark', RightSleeveColors> =
  {
    light: {
      shaft: '#94A3B8',
      // The shoulder flange is part of the bar steel, not a collar lock.
      flange: '#94A3B8',
      sleeve: '#CBD5E1',
      outline: '#12161A',
    },
    dark: {
      shaft: '#475569',
      flange: '#475569',
      sleeve: '#334155',
      outline: '#F8FAFC',
    },
  };

export interface RightSleeveBaseProps {
  geometry: RightSleeveGeometry;
  colors?: RightSleeveColors;
  strokeWidth?: number;
  width?: number | string;
  height?: number | string;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}

/**
 * Shared right-sleeve barbell silhouette: thinner inner shaft on the left,
 * shoulder flange in the middle, thicker open loadable sleeve on the right.
 * The flange shares the bar steel color so it does not read as a second collar;
 * Screen 2 layers plates and the single end collar lock inside as children.
 */
export function RightSleeveBase({
  geometry,
  colors = RIGHT_SLEEVE_COLORS.light,
  strokeWidth = 1.2,
  width = '100%',
  height,
  accessibilityLabel,
  children,
}: RightSleeveBaseProps) {
  const flangeX = geometry.shaftX + geometry.shaftWidth;
  const sleeveX = flangeX + geometry.flangeWidth;

  return (
    <Svg
      width={width}
      height={height ?? geometry.viewBoxHeight}
      viewBox={`0 0 ${geometry.viewBoxWidth} ${geometry.viewBoxHeight}`}
      accessibilityLabel={accessibilityLabel}
    >
      <Rect
        testID="barbell-shaft"
        x={geometry.shaftX}
        y={geometry.centerY - geometry.shaftHeight / 2}
        width={geometry.shaftWidth}
        height={geometry.shaftHeight}
        rx={3}
        fill={colors.shaft}
        stroke={colors.outline}
        strokeWidth={strokeWidth}
      />
      <Rect
        testID="barbell-flange"
        x={flangeX}
        y={geometry.centerY - geometry.flangeHeight / 2}
        width={geometry.flangeWidth}
        height={geometry.flangeHeight}
        rx={3}
        fill={colors.flange}
        stroke={colors.outline}
        strokeWidth={strokeWidth}
      />
      <Rect
        testID="barbell-sleeve"
        x={sleeveX}
        y={geometry.centerY - geometry.sleeveHeight / 2}
        width={geometry.sleeveWidth}
        height={geometry.sleeveHeight}
        rx={3}
        fill={colors.sleeve}
        stroke={colors.outline}
        strokeWidth={strokeWidth}
      />
      {children}
    </Svg>
  );
}
