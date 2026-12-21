import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Rect, Text as SvgText } from 'react-native-svg';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { formatWeightKg, PlateLoadPlan } from '../solver/plateSolver';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, typography } from '../theme/tokens';
import {
  EMPTY_BAR_SLEEVE_GEOMETRY,
  RIGHT_SLEEVE_COLORS,
  RightSleeveBase,
} from './RightSleeveBase';
import { AppText } from './ui';

export const PLATE_SLIDE_DURATION_MS = 320;
export const PLATE_SETTLE_DURATION_MS = 80;
export const PLATE_SLIDE_EASE_BEZIER = [0.16, 1, 0.3, 1] as const;
export const PLATE_SLIDE_EASING = Easing.bezier(0.16, 1, 0.3, 1);
export const PLATE_SETTLE_EASING = Easing.out(Easing.back(1.8));
export const PLATE_OUTLINE_WIDTH = 1;

export const BUMPER_PLATE_HEIGHT = 58;
export const COMPACT_PLATE_HEIGHT = 37;
export const BUMPER_PLATE_WIDTH = 27;
export const PLATE_CORNER_RADIUS = 2.5;
export const OPEN_SLEEVE_PROTRUSION = 16;
export const ADD_PLATE_OFFSET = 8;
export const REMOVE_PLATE_OFFSET = 10;

const ADD_HALO_COLOR = '#10B981';
const REMOVE_OUTLINE_COLOR = '#EF4444';
const SLIDE_DISTANCE = 24;
const SETTLE_DISTANCE = 2;
const DELTA_OUTLINE_PADDING = 3;
const BADGE_HEIGHT = 12;
const ARROW_FONT_SIZE = 13;
const BADGE_FONT_SIZE = 9.5;

const GEOMETRY = EMPTY_BAR_SLEEVE_GEOMETRY;
const CENTER_Y = GEOMETRY.centerY;
const FLANGE_X = GEOMETRY.shaftX + GEOMETRY.shaftWidth;
const SLEEVE_X = FLANGE_X + GEOMETRY.flangeWidth;
// Plates seat flush against the flange with a zero-width seam so no sleeve
// color can peek through between the flange and the inner plate.
const PLATE_START_X = SLEEVE_X;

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
    darkStrokeWidth: 1.5,
    tier: 'bumper',
  },
  '20': {
    fill: '#2563EB',
    text: '#FFFFFF',
    lightStroke: '#1E40AF',
    lightStrokeWidth: 1,
    darkStroke: '#93C5FD',
    darkStrokeWidth: 1.5,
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
    darkStrokeWidth: 1.5,
    tier: 'bumper',
  },
  '5': {
    fill: '#F4F6F8',
    text: '#12161A',
    lightStroke: '#64748B',
    lightStrokeWidth: 1.5,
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
    darkStrokeWidth: 1.5,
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

/** Two-tier plate thickness: uniform bumper and compact silhouettes. */
export function computePlateWidth(weightKg: number): number {
  if (isBumperPlate(weightKg)) {
    return BUMPER_PLATE_WIDTH;
  }
  const label = formatWeightKg(Math.max(0, weightKg));
  // Compact plates need enough width for "2.5" and especially "1.25".
  return label.length >= 4 ? 28 : 26;
}

export function computePlateHeight(weightKg: number): number {
  return isBumperPlate(weightKg) ? BUMPER_PLATE_HEIGHT : COMPACT_PLATE_HEIGHT;
}

interface PlateVisual {
  weightKg: number;
  indexInStack: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

function layoutStack(plates: readonly number[]): PlateVisual[] {
  let cursor = PLATE_START_X;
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
    cursor += width;
    return visual;
  });
}

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedSvgText = Animated.createAnimatedComponent(SvgText);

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

  const [containerWidth, setContainerWidth] = useState(GEOMETRY.viewBoxWidth);

  const progress = useRef(new Animated.Value(1)).current;
  const settle = useRef(new Animated.Value(1)).current;

  const currentLayout = useMemo(
    () => layoutStack(plan.currentPlatesPerSideKg),
    [plan.currentPlatesPerSideKg]
  );
  const targetLayout = useMemo(
    () => layoutStack(plan.targetPlatesPerSideKg),
    [plan.targetPlatesPerSideKg]
  );

  const sharedCount = plan.sharedPrefix.length;
  const removedPlates = currentLayout.slice(sharedCount);
  const addedPlates = targetLayout.slice(sharedCount);
  const keptPlates = targetLayout.slice(0, sharedCount);

  const loadedGeometry = useMemo(() => {
    const lastTarget =
      targetLayout.length > 0
        ? targetLayout[targetLayout.length - 1]
        : null;
    const targetRenderedEnd = lastTarget
      ? lastTarget.x +
        lastTarget.width +
        (addedPlates.length > 0 ? ADD_PLATE_OFFSET : 0)
      : SLEEVE_X;
    // The open sleeve ends a constant 12-18px past the outermost loaded
    // (target) plate. Removed plates are ghosted off the open end, so include
    // them in the viewBox without lengthening the sleeve itself.
    const sleeveWidth =
      targetLayout.length > 0
        ? targetRenderedEnd - SLEEVE_X + OPEN_SLEEVE_PROTRUSION
        : GEOMETRY.sleeveWidth;
    const removedEnd =
      removedPlates.length > 0
        ? removedPlates[removedPlates.length - 1].x +
          removedPlates[removedPlates.length - 1].width +
          REMOVE_PLATE_OFFSET
        : SLEEVE_X;
    const furthestEnd = Math.max(targetRenderedEnd, removedEnd);
    const viewBoxWidth = Math.max(
      GEOMETRY.viewBoxWidth,
      SLEEVE_X + sleeveWidth + 4,
      furthestEnd + 4
    );
    return {
      ...GEOMETRY,
      sleeveWidth,
      viewBoxWidth,
    };
  }, [
    targetLayout,
    removedPlates,
    addedPlates.length,
    GEOMETRY,
  ]);

  const viewBoxWidth = loadedGeometry.viewBoxWidth;
  const uiScale = containerWidth / viewBoxWidth;
  const svgHeight = loadedGeometry.viewBoxHeight * uiScale;

  const planKey = useMemo(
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
    if (effectiveReduceMotion) {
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
  }, [planKey, motionReady, effectiveReduceMotion, progress, settle]);

  const addedX = (plate: PlateVisual) => {
    const finalX = plate.x + ADD_PLATE_OFFSET;
    const slideX = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [finalX + SLIDE_DISTANCE, finalX],
    });
    const settleX = settle.interpolate({
      inputRange: [0, 1],
      outputRange: [SETTLE_DISTANCE, 0],
    });
    return Animated.add(slideX, settleX);
  };

  const removedX = (plate: PlateVisual) =>
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [plate.x, plate.x + REMOVE_PLATE_OFFSET],
    });

  const addedOpacity = progress.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0, 0.75, 1],
  });
  const removedOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.55],
  });

  const addPerSide = plan.addPerSideKg;
  const removePerSide = plan.removePerSideKg;
  const addBadgeTextColor = mode === 'light' ? '#065F46' : '#A7F3D0';
  const removeBadgeTextColor = mode === 'light' ? '#991B1B' : '#FECACA';

  const animatedPlateX = (kind: 'add' | 'remove', plate: PlateVisual) =>
    kind === 'add' ? addedX(plate) : removedX(plate);

  const renderLabel = (kind: 'keep' | 'add' | 'remove', plate: PlateVisual) => {
    const identity = getPlateIdentity(plate.weightKg);
    const finalX =
      kind === 'add'
        ? plate.x + ADD_PLATE_OFFSET
        : kind === 'remove'
          ? plate.x + REMOVE_PLATE_OFFSET
          : plate.x;
    const labelFontSize =
      identity.tier === 'bumper' ? typography.caption.fontSize : 10;
    const labelLineHeight = Math.round(labelFontSize * 1.25);
    const labelWidth = plate.width * uiScale;

    let animatedStyle: Record<string, unknown> | undefined;
    if (kind === 'add') {
      animatedStyle = {
        opacity: addedOpacity,
        transform: [
          {
            translateX: Animated.multiply(
              Animated.subtract(addedX(plate), finalX),
              uiScale
            ),
          },
        ],
      };
    } else if (kind === 'remove') {
      animatedStyle = {
        opacity: removedOpacity,
        transform: [
          {
            translateX: Animated.multiply(
              Animated.subtract(removedX(plate), finalX),
              uiScale
            ),
          },
        ],
      };
    }

    return (
      <Animated.View
        key={`${kind}-label-${plate.indexInStack}`}
        pointerEvents="none"
        style={[
          styles.plateLabel,
          {
            left: finalX * uiScale,
            top: CENTER_Y * uiScale - labelLineHeight / 2,
            width: labelWidth,
            height: labelLineHeight,
          },
          animatedStyle,
        ]}
      >
        <AppText
          testID={`plate-label-${kind}-${plate.indexInStack}`}
          variant="caption"
          tabular
          numberOfLines={1}
          style={{
            color: identity.text,
            textAlign: 'center',
            fontFamily: fontFamilies.bold,
            fontWeight: '700',
            fontSize: labelFontSize,
            lineHeight: labelLineHeight,
            includeFontPadding: false,
          }}
        >
          {formatWeightKg(plate.weightKg)}
        </AppText>
      </Animated.View>
    );
  };

  const renderDeltaIndicators = (
    kind: 'add' | 'remove',
    plate: PlateVisual
  ) => {
    const x = animatedPlateX(kind, plate);
    const symbol = kind === 'add' ? '+' : '−';
    const arrow = kind === 'add' ? '←' : '→';
    const deltaColor = kind === 'add' ? ADD_HALO_COLOR : REMOVE_OUTLINE_COLOR;
    const opacity = kind === 'add' ? addedOpacity : 1;
    const badgeLabel = `${symbol} ${formatWeightKg(plate.weightKg)}`;
    const badgeWidth = Math.max(22, 10 + badgeLabel.length * 5.4);
    const badgeY = plate.y + plate.height + 2;
    const centerX = Animated.add(x, plate.width / 2);
    const badgeX = Animated.add(centerX, -badgeWidth / 2);
    const outlinePad = DELTA_OUTLINE_PADDING;
    const outlineX = Animated.add(x, -outlinePad);
    const outlineY = plate.y - outlinePad;
    const outlineWidth = plate.width + outlinePad * 2;
    const outlineHeight = plate.height + outlinePad * 2;

    return (
      <React.Fragment key={`${kind}-indicators-${plate.indexInStack}`}>
        {kind === 'add' ? (
          <AnimatedRect
            testID={`plate-halo-add-${plate.indexInStack}`}
            x={outlineX}
            y={outlineY}
            width={outlineWidth}
            height={outlineHeight}
            rx={PLATE_CORNER_RADIUS + 2}
            fill="none"
            stroke={ADD_HALO_COLOR}
            strokeWidth={2}
            opacity={opacity}
          />
        ) : (
          <AnimatedRect
            testID={`plate-outline-remove-${plate.indexInStack}`}
            x={outlineX}
            y={outlineY}
            width={outlineWidth}
            height={outlineHeight}
            rx={PLATE_CORNER_RADIUS + 2}
            fill="none"
            stroke={REMOVE_OUTLINE_COLOR}
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}

        <AnimatedSvgText
          testID={`plate-arrow-${kind}-${plate.indexInStack}`}
          x={centerX}
          y={plate.y - 4}
          fontFamily={fontFamilies.bold}
          fontSize={ARROW_FONT_SIZE}
          fontWeight="700"
          textAnchor="middle"
          fill={deltaColor}
          opacity={opacity}
        >
          {arrow}
        </AnimatedSvgText>

        <AnimatedRect
          testID={`plate-badge-bg-${kind}-${plate.indexInStack}`}
          x={badgeX}
          y={badgeY}
          width={badgeWidth}
          height={BADGE_HEIGHT}
          rx={BADGE_HEIGHT / 2}
          fill={deltaColor}
          opacity={opacity}
        />
        <AnimatedSvgText
          testID={`plate-badge-${kind}-${plate.indexInStack}`}
          x={centerX}
          y={badgeY + BADGE_HEIGHT - 2.8}
          fontFamily={fontFamilies.bold}
          fontSize={BADGE_FONT_SIZE}
          fontWeight="700"
          textAnchor="middle"
          fill={kind === 'add' ? '#052E16' : '#FFFFFF'}
          opacity={opacity}
        >
          {badgeLabel}
        </AnimatedSvgText>

      </React.Fragment>
    );
  };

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
          strokeWidth={1}
          width="100%"
          height={svgHeight}
          accessibilityLabel={`Barbell sleeve: ${plan.instruction}. ${formatWeightKg(
            plan.achievedWeightKg
          )} kg loaded.`}
        >
          {/* Plates kept on the bar (shared prefix) */}
          {keptPlates.map((plate) => {
            const identity = getPlateIdentity(plate.weightKg);
            const stroke =
              mode === 'light' ? identity.lightStroke : identity.darkStroke;
            const strokeWidth =
              mode === 'light'
                ? identity.lightStrokeWidth
                : identity.darkStrokeWidth;
            return (
              <Rect
                key={`keep-${plate.indexInStack}`}
                testID={`plate-rect-keep-${plate.indexInStack}`}
                x={plate.x}
                y={plate.y}
                width={plate.width}
                height={plate.height}
                rx={PLATE_CORNER_RADIUS}
                fill={identity.fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                opacity={1}
              />
            );
          })}

          {/* Plates sliding off (LIFO, outer -> inner) */}
          {removedPlates.map((plate) => {
            const identity = getPlateIdentity(plate.weightKg);
            const stroke =
              mode === 'light' ? identity.lightStroke : identity.darkStroke;
            const strokeWidth =
              mode === 'light'
                ? identity.lightStrokeWidth
                : identity.darkStrokeWidth;
            return (
              <AnimatedRect
                key={`remove-${plate.indexInStack}`}
                testID={`plate-rect-remove-${plate.indexInStack}`}
                x={removedX(plate)}
                y={plate.y}
                width={plate.width}
                height={plate.height}
                rx={PLATE_CORNER_RADIUS}
                fill={identity.fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                opacity={removedOpacity}
              />
            );
          })}

          {/* Plates sliding on (inside -> outside) */}
          {addedPlates.map((plate) => {
            const identity = getPlateIdentity(plate.weightKg);
            const stroke =
              mode === 'light' ? identity.lightStroke : identity.darkStroke;
            const strokeWidth =
              mode === 'light'
                ? identity.lightStrokeWidth
                : identity.darkStrokeWidth;
            return (
              <AnimatedRect
                key={`add-${plate.indexInStack}`}
                testID={`plate-rect-add-${plate.indexInStack}`}
                x={addedX(plate)}
                y={plate.y}
                width={plate.width}
                height={plate.height}
                rx={PLATE_CORNER_RADIUS}
                fill={identity.fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                opacity={addedOpacity}
              />
            );
          })}

          {/* Delta outlines, arrows, and per-plate weight badges */}
          {removedPlates.map((plate) =>
            renderDeltaIndicators('remove', plate)
          )}
          {addedPlates.map((plate) => renderDeltaIndicators('add', plate))}
        </RightSleeveBase>

        {/* Caption weight labels with bold tabular numerals, aligned over plates */}
        {keptPlates.map((plate) => renderLabel('keep', plate))}
        {removedPlates.map((plate) => renderLabel('remove', plate))}
        {addedPlates.map((plate) => renderLabel('add', plate))}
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

      <AppText
        testID="sleeve-instruction"
        variant="body-md"
        color="primary"
        style={styles.instruction}
      >
        {plan.instruction}
      </AppText>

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
  plateLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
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
