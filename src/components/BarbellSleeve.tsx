import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import {
  Defs,
  FeDropShadow,
  Filter,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { formatWeightKg, PlateLoadPlan } from '../solver/plateSolver';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import {
  computeSleeveSvgHeight,
  EMPTY_BAR_SLEEVE_GEOMETRY,
  HARDWARE_STROKE_WIDTH,
  RIGHT_SLEEVE_COLORS,
  RightSleeveBase,
  SLEEVE_CENTER_Y,
  SLEEVE_FLANGE_GAP,
} from './RightSleeveBase';
import { AppText } from './ui';

export const PLATE_SLIDE_DURATION_MS = 320;
export const PLATE_SETTLE_DURATION_MS = 80;
export const PLATE_SLIDE_EASE_BEZIER = [0.16, 1, 0.3, 1] as const;
export const PLATE_SLIDE_EASING = Easing.bezier(0.16, 1, 0.3, 1);
export const PLATE_SETTLE_EASING = Easing.out(Easing.back(1.8));
export const PLATE_OUTLINE_WIDTH = 1;
export const HARDWARE_OUTLINE_WIDTH = HARDWARE_STROKE_WIDTH;

export const BUMPER_PLATE_HEIGHT = 92;
export const COMPACT_PLATE_HEIGHT = 56;
export const BUMPER_PLATE_WIDTH = 24;
export const COMPACT_PLATE_WIDTH = 24;
export const PLATE_CORNER_RADIUS = 3;
export const COMPACT_PLATE_CORNER_RADIUS = 2.5;
export const PLATE_GAP = 1.5;
export const OPEN_SLEEVE_PROTRUSION = 20;
/** Added plates seat flush against the previous plate (no permanent offset). */
export const ADD_PLATE_OFFSET = 0;
export const ADD_PLATE_SLIDE_DISTANCE = 32;
export const PLATE_SETTLE_OVERSHOOT = 2;
export const REMOVE_PLATE_OFFSET = 8;
export const DELTA_ARROW_STROKE_WIDTH = 2.8;
export const DELTA_ARROW_Y = 40;
export const DELTA_ARROW_ADD_COLOR = '#10B981';
export const DELTA_ARROW_REMOVE_COLOR = '#EF4444';

const REMOVE_OUTLINE_COLOR = DELTA_ARROW_REMOVE_COLOR;
const REMOVE_PLATE_OPACITY = 0.55;
const DELTA_OUTLINE_PADDING = 3;
const BADGE_HEIGHT = 11;
const BADGE_FONT_SIZE = 9.5;
const FALLBACK_LABEL_FONT_SIZE = 13.5;

const GEOMETRY = EMPTY_BAR_SLEEVE_GEOMETRY;
const VIEWBOX_WIDTH = GEOMETRY.viewBoxWidth;
const CENTER_Y = SLEEVE_CENTER_Y;

export type PlateTier = 'bumper' | 'compact';

export interface PlateIdentity {
  fill: string;
  text: string;
  lightStroke: string;
  lightStrokeWidth: number;
  darkStroke: string;
  darkStrokeWidth: number;
  tier: PlateTier;
}

export const PLATE_IDENTITIES: Record<string, PlateIdentity> = {
  '25': {
    fill: '#C53B3B',
    text: '#FFFFFF',
    lightStroke: '#7F1D1D',
    lightStrokeWidth: 1,
    darkStroke: '#E06C6C',
    darkStrokeWidth: 1,
    tier: 'bumper',
  },
  '20': {
    fill: '#2563EB',
    text: '#FFFFFF',
    lightStroke: '#1E40AF',
    lightStrokeWidth: 1,
    darkStroke: '#93C5FD',
    darkStrokeWidth: 1,
    tier: 'bumper',
  },
  '15': {
    fill: '#EAB308',
    text: '#12161A',
    lightStroke: '#A16207',
    lightStrokeWidth: 1,
    darkStroke: '#FDE047',
    darkStrokeWidth: 1,
    tier: 'bumper',
  },
  '10': {
    fill: '#2E7D5A',
    text: '#FFFFFF',
    lightStroke: '#1B5139',
    lightStrokeWidth: 1,
    darkStroke: '#52A681',
    darkStrokeWidth: 1,
    tier: 'bumper',
  },
  '5': {
    fill: '#F4F6F8',
    text: '#12161A',
    lightStroke: '#94A3B8',
    lightStrokeWidth: 1,
    darkStroke: '#CBD5E1',
    darkStrokeWidth: 1,
    tier: 'compact',
  },
  '2.5': {
    fill: '#334155',
    text: '#F8FAFC',
    lightStroke: '#1E293B',
    lightStrokeWidth: 1,
    darkStroke: '#94A3B8',
    darkStrokeWidth: 1,
    tier: 'compact',
  },
  '1.25': {
    fill: '#CBD5E1',
    text: '#12161A',
    lightStroke: '#64748B',
    lightStrokeWidth: 1,
    darkStroke: '#94A3B8',
    darkStrokeWidth: 1,
    tier: 'compact',
  },
};

const FALLBACK_PLATE_IDENTITY: PlateIdentity = {
  fill: '#64748B',
  text: '#FFFFFF',
  lightStroke: '#334155',
  lightStrokeWidth: 1,
  darkStroke: '#CBD5E1',
  darkStrokeWidth: 1,
  tier: 'compact',
};

export function getPlateIdentity(weightKg: number): PlateIdentity {
  return PLATE_IDENTITIES[formatWeightKg(weightKg)] ?? FALLBACK_PLATE_IDENTITY;
}

export function isBumperPlate(weightKg: number): boolean {
  return weightKg >= 10;
}

/** Two-tier plate geometry: uniform 24-unit width, 92 / 56 unit heights. */
export function computePlateWidth(weightKg: number): number {
  return isBumperPlate(weightKg) ? BUMPER_PLATE_WIDTH : COMPACT_PLATE_WIDTH;
}

export function computePlateHeight(weightKg: number): number {
  return isBumperPlate(weightKg)
    ? BUMPER_PLATE_HEIGHT
    : COMPACT_PLATE_HEIGHT;
}

export function getPlateCornerRadius(weightKg: number): number {
  return isBumperPlate(weightKg)
    ? PLATE_CORNER_RADIUS
    : COMPACT_PLATE_CORNER_RADIUS;
}

export function getPlateLabelFontSize(weightKg: number): number {
  switch (formatWeightKg(weightKg)) {
    case '2.5':
      return 10.5;
    case '1.25':
      return 9;
    case '25':
    case '20':
    case '15':
    case '10':
    case '5':
      return 13.5;
    default:
      return FALLBACK_LABEL_FONT_SIZE;
  }
}

/**
 * Quiet secondary instruction beneath the delta pill. Only returns copy when
 * it adds new information beyond the per-side pill (kept plates or LIFO
 * unload order); returns null for simple adds and empty unchanged bars.
 */
export function buildDeltaSubline(plan: PlateLoadPlan): string | null {
  const parts: string[] = [];
  if (plan.sharedPrefix.length > 0) {
    const kept = plan.sharedPrefix.map(formatWeightKg).join(' + ');
    parts.push(`Keep the ${kept} kg on the bar`);
  }
  if (plan.toRemove.length > 0) {
    const unloadOrder = plan.toRemove
      .map((weightKg) => `${formatWeightKg(weightKg)} kg`)
      .join(', then ');
    parts.push(`Slide off ${unloadOrder} (outermost first)`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

interface PlateVisual {
  weightKg: number;
  indexInStack: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

function layoutStack(
  plates: readonly number[],
  startX: number
): PlateVisual[] {
  let cursor = startX;
  return plates.map((weightKg, indexInStack) => {
    const width = computePlateWidth(weightKg);
    const height = computePlateHeight(weightKg);
    const visual: PlateVisual = {
      weightKg,
      indexInStack,
      x: cursor,
      y: CENTER_Y - height / 2,
      width,
      height,
    };
    cursor += width + PLATE_GAP;
    return visual;
  });
}

function relativeStack(plates: readonly number[]): PlateVisual[] {
  return layoutStack(plates, SLEEVE_FLANGE_GAP);
}

const AnimatedG = Animated.createAnimatedComponent(G);

export interface BarbellSleeveProps {
  plan: PlateLoadPlan;
  testID?: string;
  /** Optional override for tests or explicit user preference. */
  reduceMotion?: boolean;
}

export function BarbellSleeve({
  plan,
  testID,
  reduceMotion: reduceMotionOverride,
}: BarbellSleeveProps) {
  const { mode } = useTheme();
  const systemReduceMotion = useReducedMotion();
  const effectiveReduceMotion = reduceMotionOverride ?? systemReduceMotion ?? false;
  const motionReady =
    reduceMotionOverride !== undefined || systemReduceMotion !== null;

  const [containerWidth, setContainerWidth] = useState(VIEWBOX_WIDTH);

  const progress = useRef(new Animated.Value(1)).current;
  const settle = useRef(new Animated.Value(1)).current;

  const sharedCount = plan.sharedPrefix.length;

  const loadedGeometry = useMemo(() => {
    const targetRelative = relativeStack(plan.targetPlatesPerSideKg);
    const currentRelative = relativeStack(plan.currentPlatesPerSideKg);
    const targetFurthest = targetRelative.reduce(
      (max, plate) => Math.max(max, plate.x + plate.width),
      0
    );
    const currentFurthest = currentRelative.reduce((max, plate) => {
      const offset =
        plate.indexInStack >= sharedCount ? REMOVE_PLATE_OFFSET : 0;
      return Math.max(max, plate.x + plate.width + offset);
    }, 0);
    const furthestEnd = Math.max(targetFurthest, currentFurthest);
    const sleeveWidth =
      furthestEnd > 0
        ? furthestEnd + OPEN_SLEEVE_PROTRUSION
        : GEOMETRY.sleeveWidth;
    const totalWidth =
      GEOMETRY.shaftWidth + GEOMETRY.flangeWidth + sleeveWidth;
    const shaftX = (VIEWBOX_WIDTH - totalWidth) / 2;
    return {
      ...GEOMETRY,
      shaftX,
      sleeveWidth,
    };
  }, [
    plan.currentPlatesPerSideKg,
    plan.targetPlatesPerSideKg,
    sharedCount,
  ]);

  const plateStartX =
    loadedGeometry.shaftX +
    loadedGeometry.shaftWidth +
    loadedGeometry.flangeWidth +
    SLEEVE_FLANGE_GAP;

  const currentLayout = useMemo(
    () => layoutStack(plan.currentPlatesPerSideKg, plateStartX),
    [plan.currentPlatesPerSideKg, plateStartX]
  );
  const targetLayout = useMemo(
    () => layoutStack(plan.targetPlatesPerSideKg, plateStartX),
    [plan.targetPlatesPerSideKg, plateStartX]
  );

  const removedPlates = currentLayout.slice(sharedCount);
  const addedPlates = targetLayout.slice(sharedCount);
  const keptPlates = targetLayout.slice(0, sharedCount);
  const hasPlateChanges =
    addedPlates.length > 0 || removedPlates.length > 0;

  const svgHeight = computeSleeveSvgHeight(containerWidth);

  const transitionKey = useMemo(
    () =>
      JSON.stringify({
        current: plan.currentPlatesPerSideKg,
        target: plan.targetPlatesPerSideKg,
      }),
    [plan.currentPlatesPerSideKg, plan.targetPlatesPerSideKg]
  );

  useEffect(() => {
    if (!motionReady) {
      return;
    }
    if (effectiveReduceMotion || !hasPlateChanges) {
      progress.stopAnimation();
      settle.stopAnimation();
      progress.setValue(1);
      settle.setValue(1);
      return;
    }
    progress.setValue(0);
    settle.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(progress, {
        toValue: 1,
        duration: PLATE_SLIDE_DURATION_MS,
        easing: PLATE_SLIDE_EASING,
        useNativeDriver: false,
      }),
      Animated.timing(settle, {
        toValue: 1,
        duration: PLATE_SETTLE_DURATION_MS,
        easing: PLATE_SETTLE_EASING,
        useNativeDriver: false,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [
    transitionKey,
    motionReady,
    effectiveReduceMotion,
    hasPlateChanges,
    progress,
    settle,
  ]);

  const addedTranslateX = Animated.add(
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [ADD_PLATE_SLIDE_DISTANCE, 0],
    }),
    settle.interpolate({
      inputRange: [0, 1],
      outputRange: [PLATE_SETTLE_OVERSHOOT, 0],
    })
  );
  const removedTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, REMOVE_PLATE_OFFSET],
  });
  const addCueOpacity = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const addPerSide = plan.addPerSideKg;
  const removePerSide = plan.removePerSideKg;
  const addBadgeTextColor = mode === 'light' ? '#065F46' : '#A7F3D0';
  const removeBadgeTextColor = mode === 'light' ? '#991B1B' : '#FECACA';

  const renderPlateGroup = (
    kind: 'keep' | 'add' | 'remove',
    plate: PlateVisual
  ) => {
    const identity = getPlateIdentity(plate.weightKg);
    const stroke =
      mode === 'light' ? identity.lightStroke : identity.darkStroke;
    const rx = getPlateCornerRadius(plate.weightKg);
    const fontSize = getPlateLabelFontSize(plate.weightKg);
    const visualOpacity = kind === 'remove' ? REMOVE_PLATE_OPACITY : 1;
    const key = `${transitionKey}-${kind}-${plate.indexInStack}`;
    const testID = `plate-group-${kind}-${plate.indexInStack}`;

    const content = (
      <>
        <Rect
          testID={`plate-rect-${kind}-${plate.indexInStack}`}
          x={plate.x}
          y={plate.y}
          width={plate.width}
          height={plate.height}
          rx={rx}
          fill={identity.fill}
          stroke={stroke}
          strokeWidth={PLATE_OUTLINE_WIDTH}
          opacity={visualOpacity}
        />
        <Rect
          testID={`plate-sheen-${kind}-${plate.indexInStack}`}
          x={plate.x}
          y={plate.y}
          width={plate.width}
          height={plate.height}
          rx={rx}
          fill="url(#plateSheen)"
          stroke="none"
          opacity={visualOpacity}
        />
        <Line
          testID={`plate-highlight-top-${kind}-${plate.indexInStack}`}
          x1={plate.x + 1}
          x2={plate.x + plate.width - 1}
          y1={plate.y + 1}
          y2={plate.y + 1}
          stroke="#FFFFFF"
          strokeOpacity={0.2}
          strokeWidth={0.75}
          opacity={visualOpacity}
        />
        <Line
          testID={`plate-highlight-left-${kind}-${plate.indexInStack}`}
          x1={plate.x + 1}
          x2={plate.x + 1}
          y1={plate.y + 1}
          y2={plate.y + plate.height - 1}
          stroke="#FFFFFF"
          strokeOpacity={0.2}
          strokeWidth={0.75}
          opacity={visualOpacity}
        />
        <SvgText
          testID={`plate-label-${kind}-${plate.indexInStack}`}
          x={plate.x + plate.width / 2}
          y={CENTER_Y}
          fontFamily={fontFamilies.bold}
          fontWeight="700"
          fontSize={fontSize}
          fontFeatureSettings="'tnum' 1"
          fill={identity.text}
          textAnchor="middle"
          alignmentBaseline="central"
          opacity={1}
        >
          {formatWeightKg(plate.weightKg)}
        </SvgText>
      </>
    );

    if (kind === 'add') {
      return (
        <AnimatedG
          key={key}
          testID={testID}
          translateX={addedTranslateX}
        >
          {content}
        </AnimatedG>
      );
    }
    if (kind === 'remove') {
      return (
        <AnimatedG
          key={key}
          testID={testID}
          translateX={removedTranslateX}
        >
          {content}
        </AnimatedG>
      );
    }
    return (
      <G key={key} testID={testID}>
        {content}
      </G>
    );
  };

  const renderRemovalOutline = (plate: PlateVisual) => {
    const outlinePad = DELTA_OUTLINE_PADDING;
    const rx = getPlateCornerRadius(plate.weightKg) + 2;
    return (
      <AnimatedG
        key={`${transitionKey}-remove-outline-${plate.indexInStack}`}
        translateX={removedTranslateX}
      >
        <Rect
          testID={`plate-outline-remove-${plate.indexInStack}`}
          x={plate.x - outlinePad}
          y={plate.y - outlinePad}
          width={plate.width + outlinePad * 2}
          height={plate.height + outlinePad * 2}
          rx={rx}
          fill="none"
          stroke={REMOVE_OUTLINE_COLOR}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      </AnimatedG>
    );
  };

  const renderRemovalBadge = (plate: PlateVisual) => {
    const badgeLabel = `− ${formatWeightKg(plate.weightKg)}`;
    const badgeWidth = Math.max(22, 10 + badgeLabel.length * 5.4);
    const badgeY = plate.y + plate.height + 2;
    const centerX = plate.x + plate.width / 2;
    const badgeX = centerX - badgeWidth / 2;

    return (
      <AnimatedG
        key={`${transitionKey}-remove-badge-${plate.indexInStack}`}
        translateX={removedTranslateX}
      >
        <Rect
          testID={`plate-badge-bg-remove-${plate.indexInStack}`}
          x={badgeX}
          y={badgeY}
          width={badgeWidth}
          height={BADGE_HEIGHT}
          rx={BADGE_HEIGHT / 2}
          fill={REMOVE_OUTLINE_COLOR}
          opacity={1}
        />
        <SvgText
          testID={`plate-badge-remove-${plate.indexInStack}`}
          x={centerX}
          y={badgeY + BADGE_HEIGHT - 2.4}
          fontFamily={fontFamilies.bold}
          fontSize={BADGE_FONT_SIZE}
          fontWeight="700"
          textAnchor="middle"
          fill="#FFFFFF"
          opacity={1}
        >
          {badgeLabel}
        </SvgText>
      </AnimatedG>
    );
  };

  const targetOuterRightX =
    targetLayout.length > 0
      ? targetLayout[targetLayout.length - 1].x +
        targetLayout[targetLayout.length - 1].width
      : 0;
  const removedOuterRightX =
    removedPlates.length > 0
      ? removedPlates[removedPlates.length - 1].x +
        removedPlates[removedPlates.length - 1].width +
        REMOVE_PLATE_OFFSET
      : 0;
  const hasAddedPlates = addedPlates.length > 0;
  const hasRemovedPlates = removedPlates.length > 0;
  const showDeltaArrow = hasAddedPlates || hasRemovedPlates;
  const arrowKind: 'add' | 'remove' =
    hasAddedPlates &&
    (!hasRemovedPlates || targetOuterRightX >= removedOuterRightX)
      ? 'add'
      : 'remove';
  const arrowOuterRightX =
    arrowKind === 'add' ? targetOuterRightX : removedOuterRightX;
  const arrowShaftPath =
    arrowKind === 'add'
      ? `M ${arrowOuterRightX + 17} ${DELTA_ARROW_Y} H ${arrowOuterRightX + 3}`
      : `M ${arrowOuterRightX + 3} ${DELTA_ARROW_Y} H ${arrowOuterRightX + 17}`;
  const arrowHeadPath =
    arrowKind === 'add'
      ? `M ${arrowOuterRightX + 8.5} 34.5 L ${arrowOuterRightX + 3} ${
          DELTA_ARROW_Y
        } L ${arrowOuterRightX + 8.5} 45.5`
      : `M ${arrowOuterRightX + 11.5} 34.5 L ${arrowOuterRightX + 17} ${
          DELTA_ARROW_Y
        } L ${arrowOuterRightX + 11.5} 45.5`;
  const arrowColor =
    arrowKind === 'add'
      ? DELTA_ARROW_ADD_COLOR
      : DELTA_ARROW_REMOVE_COLOR;
  const deltaSubline = buildDeltaSubline(plan);

  return (
    <View style={styles.container} testID={testID}>
      <View
        style={[styles.svgWrap, { height: svgHeight }]}
        onLayout={(event) => {
          const nextWidth = event.nativeEvent.layout.width;
          if (nextWidth > 0 && Math.abs(nextWidth - containerWidth) > 0.5) {
            setContainerWidth(nextWidth);
          }
        }}
      >
        <RightSleeveBase
          geometry={loadedGeometry}
          colors={RIGHT_SLEEVE_COLORS[mode]}
          width="100%"
          height={svgHeight}
          accessibilityLabel={`Barbell sleeve: ${plan.instruction}. ${formatWeightKg(
            plan.achievedWeightKg
          )} kg loaded.`}
        >
          <Defs>
            <LinearGradient id="plateSheen" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.22} />
              <Stop offset="22%" stopColor="#FFFFFF" stopOpacity={0.12} />
              <Stop offset="52%" stopColor="#000000" stopOpacity={0} />
              <Stop offset="82%" stopColor="#000000" stopOpacity={0.09} />
              <Stop offset="100%" stopColor="#000000" stopOpacity={0.22} />
            </LinearGradient>
            <Filter id="plateShadow" x="-10%" y="-10%" width="120%" height="130%">
              <FeDropShadow
                dx={0}
                dy={2}
                stdDeviation={1.5}
                floodColor="#0F172A"
                floodOpacity={mode === 'dark' ? 0.4 : 0.16}
              />
            </Filter>
          </Defs>

          <G testID="plate-group" filter="url(#plateShadow)">
            {keptPlates.map((plate) => renderPlateGroup('keep', plate))}
            {removedPlates.map((plate) => renderPlateGroup('remove', plate))}
            {addedPlates.map((plate) => renderPlateGroup('add', plate))}
          </G>

          {removedPlates.map((plate) =>
            renderRemovalOutline(plate)
          )}
          {removedPlates.map((plate) =>
            renderRemovalBadge(plate)
          )}

          {showDeltaArrow ? (
            arrowKind === 'add' ? (
              <AnimatedG testID="delta-add-cue" opacity={addCueOpacity}>
                <G
                  testID="delta-add-arrow"
                  fill="none"
                  stroke={arrowColor}
                  strokeWidth={DELTA_ARROW_STROKE_WIDTH}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <Path
                    testID="delta-add-arrow-shaft"
                    d={arrowShaftPath}
                    fill="none"
                    stroke={arrowColor}
                    strokeWidth={DELTA_ARROW_STROKE_WIDTH}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    testID="delta-add-arrow-head"
                    d={arrowHeadPath}
                    fill="none"
                    stroke={arrowColor}
                    strokeWidth={DELTA_ARROW_STROKE_WIDTH}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </G>
              </AnimatedG>
            ) : (
              <G
                testID="delta-remove-arrow"
                fill="none"
                stroke={arrowColor}
                strokeWidth={DELTA_ARROW_STROKE_WIDTH}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <Path
                  testID="delta-remove-arrow-shaft"
                  d={arrowShaftPath}
                  fill="none"
                  stroke={arrowColor}
                  strokeWidth={DELTA_ARROW_STROKE_WIDTH}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Path
                  testID="delta-remove-arrow-head"
                  d={arrowHeadPath}
                  fill="none"
                  stroke={arrowColor}
                  strokeWidth={DELTA_ARROW_STROKE_WIDTH}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </G>
            )
          ) : null}
        </RightSleeveBase>
      </View>

      {(addPerSide > 0 || removePerSide > 0) && (
        <View style={styles.deltaBadges}>
          {addPerSide > 0 && (
            <View
              testID="delta-badge-add"
              style={[
                styles.deltaBadge,
                {
                  backgroundColor:
                    mode === 'light' ? '#D1FAE5' : '#064E3B',
                  borderColor: mode === 'light' ? '#059669' : '#34D399',
                },
              ]}
            >
              <AppText
                variant="caption"
                tabular
                style={{ color: addBadgeTextColor }}
              >
                {`+ ${formatWeightKg(addPerSide)} kg per side`}
              </AppText>
            </View>
          )}
          {removePerSide > 0 && (
            <View
              testID="delta-badge-remove"
              style={[
                styles.deltaBadge,
                {
                  backgroundColor: mode === 'light' ? '#FEE2E2' : '#450A0A',
                  borderColor: '#EF4444',
                },
              ]}
            >
              <AppText
                variant="caption"
                tabular
                style={{ color: removeBadgeTextColor }}
              >
                {`- ${formatWeightKg(removePerSide)} kg per side`}
              </AppText>
            </View>
          )}
        </View>
      )}

      {deltaSubline ? (
        <AppText
          testID="sleeve-instruction"
          variant="body-sm"
          color="secondary"
          tabular
          style={styles.instruction}
        >
          {deltaSubline}
        </AppText>
      ) : null}

      {plan.note ? (
        <AppText
          testID="sleeve-note"
          variant="caption"
          color="secondary"
          tabular
        >
          {plan.note}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 6,
  },
  svgWrap: {
    width: '100%',
    position: 'relative',
  },
  deltaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  deltaBadge: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  instruction: {
    fontWeight: '400',
  },
});
