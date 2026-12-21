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
 * a narrow machined shoulder flange stepping up to the open loadable sleeve.
 * The sleeve is long enough for four full-size plates plus a bare open-ended
 * stub, and the viewBox scales smoothly across 360-390px viewports.
 */
export const EMPTY_BAR_SLEEVE_GEOMETRY: RightSleeveGeometry = {
  viewBoxWidth: 280,
  viewBoxHeight: 88,
  centerY: 44,
  shaftX: 0,
  shaftWidth: 143,
  shaftHeight: 11,
  flangeWidth: 9,
  flangeHeight: 26,
  sleeveWidth: 124,
  sleeveHeight: 20,
};

/**
 * Screen 2 uses the same right-sleeve hardware and proportions as Screen 1;
 * plates stack on the right-hand loadable sleeve. Longer stacks widen only the
 * sleeve/viewBox so the whole diagram scales proportionally without clipping.
 */
export const PLATE_SLEEVE_GEOMETRY: RightSleeveGeometry =
  EMPTY_BAR_SLEEVE_GEOMETRY;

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
 * Shared right-sleeve barbell silhouette: flat-ended inner shaft on the left,
 * crisp shoulder flange in the middle, and an open loadable sleeve on the
 * right. No collar/clamp is drawn; plates layer cleanly above the sleeve.
 */
export function RightSleeveBase({
  geometry,
  colors = RIGHT_SLEEVE_COLORS.light,
  strokeWidth = 1,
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
        rx={0}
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
        rx={1.5}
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
        rx={1}
        fill={colors.sleeve}
        stroke={colors.outline}
        strokeWidth={strokeWidth}
      />
      {children}
    </Svg>
  );
}
