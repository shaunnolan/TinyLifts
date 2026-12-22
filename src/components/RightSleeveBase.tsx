import React from 'react';
import Svg, {
  Defs,
  LinearGradient,
  Mask,
  Rect,
  Stop,
} from 'react-native-svg';

export const SLEEVE_VIEWBOX_WIDTH = 320;
export const SLEEVE_VIEWBOX_HEIGHT = 120;
export const SLEEVE_CENTER_Y = 60;
export const SLEEVE_SHAFT_WIDTH = 86;
export const SLEEVE_SHAFT_HEIGHT = 12;
export const SLEEVE_FLANGE_WIDTH = 9;
export const SLEEVE_FLANGE_HEIGHT = 38;
export const SLEEVE_HEIGHT = 18;
export const SLEEVE_FLANGE_GAP = 1;
export const HARDWARE_STROKE_WIDTH = 0.75;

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
 * Fixed 320x120 viewBox keeps the bar scale identical across all loads.
 */
export const EMPTY_BAR_SLEEVE_GEOMETRY: RightSleeveGeometry = {
  viewBoxWidth: SLEEVE_VIEWBOX_WIDTH,
  viewBoxHeight: SLEEVE_VIEWBOX_HEIGHT,
  centerY: SLEEVE_CENTER_Y,
  shaftX: 48,
  shaftWidth: SLEEVE_SHAFT_WIDTH,
  shaftHeight: SLEEVE_SHAFT_HEIGHT,
  flangeWidth: SLEEVE_FLANGE_WIDTH,
  flangeHeight: SLEEVE_FLANGE_HEIGHT,
  sleeveWidth: 129,
  sleeveHeight: SLEEVE_HEIGHT,
};

/**
 * Screen 2 uses the same right-sleeve hardware and fixed viewBox scale as
 * Screen 1; only the sleeve length changes to sit 20px past the loaded stack.
 */
export const PLATE_SLEEVE_GEOMETRY: RightSleeveGeometry =
  EMPTY_BAR_SLEEVE_GEOMETRY;

export interface RightSleeveColors {
  steelStops: readonly [string, string, string, string];
  stroke: string;
}

export const RIGHT_SLEEVE_COLORS: Record<'light' | 'dark', RightSleeveColors> =
  {
    light: {
      steelStops: ['#64748B', '#E2E8F0', '#94A3B8', '#475569'],
      stroke: '#64748B',
    },
    dark: {
      steelStops: ['#475569', '#CBD5E1', '#64748B', '#334155'],
      stroke: '#475569',
    },
  };

export interface RightSleeveBaseProps {
  geometry: RightSleeveGeometry;
  colors?: RightSleeveColors;
  width?: number | string;
  height?: number | string;
  accessibilityLabel?: string;
  testID?: string;
  children?: React.ReactNode;
}

export function computeSleeveSvgHeight(containerWidth: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) {
    return SLEEVE_VIEWBOX_HEIGHT;
  }
  return Math.min(
    SLEEVE_VIEWBOX_HEIGHT,
    (containerWidth * SLEEVE_VIEWBOX_HEIGHT) / SLEEVE_VIEWBOX_WIDTH
  );
}

/**
 * Shared right-sleeve barbell silhouette: flat faded inner shaft on the left,
 * crisp shoulder flange in the middle, and an open loadable sleeve on the
 * right. No collar/clamp is drawn; plates layer cleanly above the sleeve.
 */
export function RightSleeveBase({
  geometry,
  colors = RIGHT_SLEEVE_COLORS.light,
  width = '100%',
  height,
  accessibilityLabel,
  testID = 'barbell-svg',
  children,
}: RightSleeveBaseProps) {
  const flangeX = geometry.shaftX + geometry.shaftWidth;
  const sleeveX = flangeX + geometry.flangeWidth;

  return (
    <Svg
      testID={testID}
      width={width}
      height={height ?? geometry.viewBoxHeight}
      viewBox={`0 0 ${geometry.viewBoxWidth} ${geometry.viewBoxHeight}`}
      preserveAspectRatio="xMidYMid meet"
      accessibilityLabel={accessibilityLabel}
    >
      <Defs>
        <LinearGradient id="shaftFadeGrad" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="35%" stopColor="#FFFFFF" stopOpacity={1} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={1} />
        </LinearGradient>
        <Mask id="shaftFadeMask">
          <Rect
            x={geometry.shaftX}
            y={52}
            width={geometry.shaftWidth}
            height={16}
            fill="url(#shaftFadeGrad)"
          />
        </Mask>
        <LinearGradient id="steelGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={colors.steelStops[0]} />
          <Stop offset="28%" stopColor={colors.steelStops[1]} />
          <Stop offset="55%" stopColor={colors.steelStops[2]} />
          <Stop offset="100%" stopColor={colors.steelStops[3]} />
        </LinearGradient>
      </Defs>

      {/* Render order: shaft + sleeve first, then the flange in front. */}
      <Rect
        testID="barbell-shaft"
        x={geometry.shaftX}
        y={geometry.centerY - geometry.shaftHeight / 2}
        width={geometry.shaftWidth}
        height={geometry.shaftHeight}
        rx={0}
        fill="url(#steelGrad)"
        mask="url(#shaftFadeMask)"
        stroke="none"
      />
      <Rect
        testID="barbell-sleeve"
        x={sleeveX}
        y={geometry.centerY - geometry.sleeveHeight / 2}
        width={geometry.sleeveWidth}
        height={geometry.sleeveHeight}
        rx={1.5}
        fill="url(#steelGrad)"
        stroke={colors.stroke}
        strokeWidth={HARDWARE_STROKE_WIDTH}
      />
      <Rect
        testID="barbell-flange"
        x={flangeX}
        y={geometry.centerY - geometry.flangeHeight / 2}
        width={geometry.flangeWidth}
        height={geometry.flangeHeight}
        rx={2}
        fill="url(#steelGrad)"
        stroke={colors.stroke}
        strokeWidth={HARDWARE_STROKE_WIDTH}
      />
      {children}
    </Svg>
  );
}
