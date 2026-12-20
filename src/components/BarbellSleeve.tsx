import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Circle, Rect, Text as SvgText } from 'react-native-svg';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  formatWeightKg,
  PlateLoadPlan,
} from '../solver/plateSolver';
import { useTheme } from '../theme/ThemeProvider';
import { typography } from '../theme/tokens';
import {
  EMPTY_BAR_SLEEVE_GEOMETRY,
  RightSleeveBase,
} from './RightSleeveBase';
import { AppText } from './ui';

export const PLATE_SLIDE_DURATION_MS = 320;
export const COLLAR_SETTLE_DURATION_MS = 80;
export const PLATE_SLIDE_EASE_BEZIER = [0.16, 1, 0.3, 1] as const;
export const PLATE_SLIDE_EASING = Easing.bezier(0.16, 1, 0.3, 1);
export const COLLAR_SETTLE_EASING = Easing.out(Easing.back(1.8));
export const PLATE_OUTLINE_WIDTH = 1.25;

const GEOMETRY = EMPTY_BAR_SLEEVE_GEOMETRY;
const VIEWBOX_WIDTH = GEOMETRY.viewBoxWidth;
const VIEWBOX_HEIGHT = GEOMETRY.viewBoxHeight;
const CENTER_Y = GEOMETRY.centerY;
const FLANGE_X = GEOMETRY.shaftX + GEOMETRY.shaftWidth;
const SLEEVE_X = FLANGE_X + GEOMETRY.flangeWidth;
const SLEEVE_END_X = SLEEVE_X + GEOMETRY.sleeveWidth;
// Plates sit on the right-hand loadable sleeve, starting just outside the
// flange, with room reserved for the collar lock at the outer end.
const PLATE_START_X = SLEEVE_X + 2;
const COLLAR_WIDTH = 12;
const COLLAR_GAP = 3;
const MAX_PLATE_AREA_WIDTH =
  SLEEVE_END_X - COLLAR_WIDTH - COLLAR_GAP - PLATE_START_X;
const PLATE_BASE_WIDTH = 20;
const PLATE_WIDTH_PER_KG = 0.9;
const SLIDE_DISTANCE = 20;
const BADGE_RADIUS = 7;
const LABEL_WIDTH = 48;

const SLEEVE_COLORS = {
  light: {
    bar: '#94A3B8',
    sleeve: '#CBD5E1',
    collar: '#64748B',
    existingPlate: '#E2E8F0',
    existingText: '#12161A',
    addPlate: '#10B981',
    addText: '#042F21',
    removePlate: '#EF4444',
    removeText: '#FFFFFF',
    outline: '#12161A',
  },
  dark: {
    bar: '#475569',
    sleeve: '#334155',
    collar: '#94A3B8',
    existingPlate: '#64748B',
    existingText: '#F8FAFC',
    addPlate: '#10B981',
    addText: '#042F21',
    removePlate: '#EF4444',
    removeText: '#FFFFFF',
    outline: '#F8FAFC',
  },
} as const;

/** Affine, strictly increasing width so heavier plates read as thicker. */
export function computePlateWidth(weightKg: number): number {
  return PLATE_BASE_WIDTH + Math.max(0, weightKg) * PLATE_WIDTH_PER_KG;
}

function computePlateHeight(weightKg: number): number {
  return Math.min(52, 19 + Math.max(0, weightKg) * 1.25);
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
  scale: number
): PlateVisual[] {
  let cursor = PLATE_START_X;
  return plates.map((weightKg, indexInStack) => {
    const width = computePlateWidth(weightKg) * scale;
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
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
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
  const { colors, mode } = useTheme();
  const palette = SLEEVE_COLORS[mode];
  const systemReduceMotion = useReducedMotion();
  const effectiveReduceMotion = reduceMotionOverride ?? systemReduceMotion ?? false;
  const motionReady =
    reduceMotionOverride !== undefined || systemReduceMotion !== null;

  const [containerWidth, setContainerWidth] = useState(VIEWBOX_WIDTH);

  const progress = useRef(new Animated.Value(1)).current;

  const scale = useMemo(() => {
    const currentTotal = plan.currentPlatesPerSideKg.reduce(
      (total, plate) => total + computePlateWidth(plate),
      0
    );
    const targetTotal = plan.targetPlatesPerSideKg.reduce(
      (total, plate) => total + computePlateWidth(plate),
      0
    );
    const widest = Math.max(currentTotal, targetTotal);
    return widest > MAX_PLATE_AREA_WIDTH ? MAX_PLATE_AREA_WIDTH / widest : 1;
  }, [plan.currentPlatesPerSideKg, plan.targetPlatesPerSideKg]);

  const currentLayout = useMemo(
    () => layoutStack(plan.currentPlatesPerSideKg, scale),
    [plan.currentPlatesPerSideKg, scale]
  );
  const targetLayout = useMemo(
    () => layoutStack(plan.targetPlatesPerSideKg, scale),
    [plan.targetPlatesPerSideKg, scale]
  );

  const sharedCount = plan.sharedPrefix.length;
  const removedPlates = currentLayout.slice(sharedCount);
  const addedPlates = targetLayout.slice(sharedCount);
  const keptPlates = targetLayout.slice(0, sharedCount);

  const targetEndX =
    targetLayout.length > 0
      ? targetLayout[targetLayout.length - 1].x +
        targetLayout[targetLayout.length - 1].width
      : PLATE_START_X;
  const targetCollarX = targetEndX + COLLAR_GAP;

  const collarX = useRef(new Animated.Value(targetCollarX)).current;
  const previousCollarXRef = useRef(targetCollarX);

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
      collarX.stopAnimation();
      progress.setValue(1);
      collarX.setValue(targetCollarX);
      previousCollarXRef.current = targetCollarX;
      return;
    }
    const animation = Animated.sequence([
      Animated.timing(progress, {
        toValue: 1,
        duration: PLATE_SLIDE_DURATION_MS,
        easing: PLATE_SLIDE_EASING,
        useNativeDriver: false,
      }),
      Animated.timing(collarX, {
        toValue: targetCollarX,
        duration: COLLAR_SETTLE_DURATION_MS,
        easing: COLLAR_SETTLE_EASING,
        useNativeDriver: false,
      }),
    ]);
    progress.setValue(0);
    collarX.setValue(previousCollarXRef.current);
    animation.start();
    previousCollarXRef.current = targetCollarX;
    return () => animation.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey, motionReady, effectiveReduceMotion, targetCollarX]);

  const uiScale = containerWidth / VIEWBOX_WIDTH;
  const svgHeight = VIEWBOX_HEIGHT * uiScale;

  const addedX = (plate: PlateVisual) =>
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [plate.x + SLIDE_DISTANCE, plate.x],
    });
  const removedX = (plate: PlateVisual) =>
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [plate.x, plate.x + SLIDE_DISTANCE],
    });
  const addedOpacity = progress.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0, 0.7, 1],
  });
  const removedOpacity = progress.interpolate({
    inputRange: [0, 0.65, 1],
    outputRange: [1, 0.7, 0],
  });

  const addPerSide = plan.addPerSideKg;
  const removePerSide = plan.removePerSideKg;
  const addBadgeTextColor = mode === 'light' ? '#065F46' : '#A7F3D0';
  const removeBadgeTextColor = mode === 'light' ? '#991B1B' : '#FECACA';

  const renderLabel = (
    kind: 'keep' | 'add' | 'remove',
    plate: PlateVisual,
    labelColor: string
  ) => {
    const centerX = plate.x + plate.width / 2;
    const animatedStyle =
      kind === 'add'
        ? {
            opacity: addedOpacity,
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [SLIDE_DISTANCE * uiScale, 0],
                }),
              },
            ],
          }
        : kind === 'remove'
          ? {
              opacity: removedOpacity,
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, SLIDE_DISTANCE * uiScale],
                  }),
                },
              ],
            }
          : undefined;

    return (
      <Animated.View
        key={`${kind}-label-${plate.indexInStack}`}
        pointerEvents="none"
        style={[
          styles.plateLabel,
          {
            left: centerX * uiScale - LABEL_WIDTH / 2,
            top: CENTER_Y * uiScale - typography.caption.lineHeight / 2,
            width: LABEL_WIDTH,
          },
          animatedStyle,
        ]}
      >
        <AppText
          testID={`plate-label-${kind}-${plate.indexInStack}`}
          variant="caption"
          tabular
          style={{ color: labelColor, textAlign: 'center' }}
        >
          {formatWeightKg(plate.weightKg)}
        </AppText>
      </Animated.View>
    );
  };

  const renderBadge = (
    kind: 'add' | 'remove',
    plate: PlateVisual,
    symbol: '+' | '-'
  ) => {
    const badgeCx = plate.x + plate.width - 3;
    const badgeCy = Math.max(8, plate.y + 1);
    const badgeCxAnimated = progress.interpolate({
      inputRange: [0, 1],
      outputRange:
        kind === 'add'
          ? [badgeCx + SLIDE_DISTANCE, badgeCx]
          : [badgeCx, badgeCx + SLIDE_DISTANCE],
    });
    const opacity = kind === 'add' ? addedOpacity : removedOpacity;
    const badgeFill = kind === 'add' ? palette.addPlate : palette.removePlate;
    const badgeTextFill =
      kind === 'add' ? palette.addText : palette.removeText;

    return (
      <React.Fragment key={`${kind}-badge-${plate.indexInStack}`}>
        <AnimatedCircle
          cx={badgeCxAnimated}
          cy={badgeCy}
          r={BADGE_RADIUS}
          fill={badgeFill}
          stroke={palette.outline}
          strokeWidth={PLATE_OUTLINE_WIDTH}
          opacity={opacity}
        />
        <AnimatedSvgText
          testID={`plate-badge-${kind}-${plate.indexInStack}`}
          x={badgeCxAnimated}
          y={badgeCy + 3.6}
          fontFamily={typography.caption.fontFamily}
          fontSize={10}
          textAnchor="middle"
          fill={badgeTextFill}
          opacity={opacity}
        >
          {symbol}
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
          geometry={GEOMETRY}
          colors={{
            shaft: palette.bar,
            // Match the bar steel; only the end collar lock uses collar color.
            flange: palette.bar,
            sleeve: palette.sleeve,
            outline: palette.outline,
          }}
          strokeWidth={PLATE_OUTLINE_WIDTH}
          width="100%"
          height={svgHeight}
          accessibilityLabel={`Barbell sleeve: ${plan.instruction}. ${formatWeightKg(
            plan.achievedWeightKg
          )} kg loaded.`}
        >
          {/* Plates kept on the bar (shared prefix) */}
          {keptPlates.map((plate) => (
            <Rect
              key={`keep-${plate.indexInStack}`}
              testID={`plate-rect-keep-${plate.indexInStack}`}
              x={plate.x}
              y={plate.y}
              width={plate.width}
              height={plate.height}
              rx={4}
              fill={palette.existingPlate}
              stroke={palette.outline}
              strokeWidth={PLATE_OUTLINE_WIDTH}
            />
          ))}

          {/* Plates sliding off (LIFO, outer -> inner) */}
          {removedPlates.map((plate) => (
            <AnimatedRect
              key={`remove-${plate.indexInStack}`}
              testID={`plate-rect-remove-${plate.indexInStack}`}
              x={removedX(plate)}
              y={plate.y}
              width={plate.width}
              height={plate.height}
              rx={4}
              fill={palette.removePlate}
              stroke={palette.outline}
              strokeWidth={PLATE_OUTLINE_WIDTH}
              opacity={removedOpacity}
            />
          ))}

          {/* Plates sliding on (inside -> outside) */}
          {addedPlates.map((plate) => (
            <AnimatedRect
              key={`add-${plate.indexInStack}`}
              testID={`plate-rect-add-${plate.indexInStack}`}
              x={addedX(plate)}
              y={plate.y}
              width={plate.width}
              height={plate.height}
              rx={4}
              fill={palette.addPlate}
              stroke={palette.outline}
              strokeWidth={PLATE_OUTLINE_WIDTH}
              opacity={addedOpacity}
            />
          ))}

          {/* Redundant + / - indicators attached to changing plates */}
          {removedPlates.map((plate) => renderBadge('remove', plate, '-'))}
          {addedPlates.map((plate) => renderBadge('add', plate, '+'))}

          {/* Collar lock that settles after the plates slide */}
          <AnimatedRect
            testID="barbell-collar"
            x={collarX}
            y={CENTER_Y - 15}
            width={COLLAR_WIDTH}
            height={30}
            rx={3}
            fill={palette.collar}
            stroke={palette.outline}
            strokeWidth={PLATE_OUTLINE_WIDTH}
          />
        </RightSleeveBase>

        {/* Caption weight labels with tabular numerals, aligned over plates */}
        {keptPlates.map((plate) =>
          renderLabel('keep', plate, palette.existingText)
        )}
        {removedPlates.map((plate) =>
          renderLabel('remove', plate, palette.removeText)
        )}
        {addedPlates.map((plate) =>
          renderLabel('add', plate, palette.addText)
        )}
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
                    mode === 'light' ? '#D1FAE5' : colors.selectedTint,
                  borderColor: colors.selectedBorder,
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
                  borderColor: colors.destructive,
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
