import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
} from 'react-native';
import {
  PLATE_TILE_UNIT,
  formatPlateTileAccessibilityHint,
  formatPlateTileAccessibilityLabel,
} from '../../copy/settingsCopy';
import { fmtKg } from '../../copy/weight';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies } from '../../theme/tokens';
import { AppText } from '../ui';

const PLATE_TILE_LOCAL_COLORS = {
  light: {
    innerRing: '#A7F3D0',
    inactiveFill: '#F4F7F9',
    inactiveBorder: '#94A3B8',
    inactiveInk: '#64748B',
  },
  dark: {
    innerRing: '#065F46',
    inactiveFill: '#11161C',
    inactiveBorder: '#475569',
    inactiveInk: '#64748B',
  },
} as const;

export interface PlateTileProps {
  sizeKg: number;
  active: boolean;
  onPress: () => void;
}

export function PlateTile({ sizeKg, active, onPress }: PlateTileProps) {
  const { mode, colors } = useTheme();
  const local = PLATE_TILE_LOCAL_COLORS[mode];
  const numeral = fmtKg(sizeKg);
  const ink = active ? colors.selectionInk : local.inactiveInk;
  const numeralSize = numeral.length > 3 ? 15 : 18;
  // RN 0.88's generated types omit aria-pressed, though it is a valid alias
  // alongside accessibilityState on Pressable at runtime.
  const ariaPressedProps = {
    'aria-pressed': active,
  } as unknown as PressableProps;

  return (
    <Pressable
      {...ariaPressedProps}
      testID={`plate-tile-${sizeKg}`}
      accessibilityRole="button"
      accessibilityLabel={formatPlateTileAccessibilityLabel(sizeKg)}
      accessibilityHint={formatPlateTileAccessibilityHint(active)}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: active
            ? colors.selectionFill
            : local.inactiveFill,
          borderColor: active
            ? colors.selectionBorder
            : local.inactiveBorder,
          borderWidth: active ? 2.5 : 1.5,
          borderStyle: active ? 'solid' : 'dashed',
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      {active ? (
        <View
          testID={`plate-tile-inner-${sizeKg}`}
          pointerEvents="none"
          style={[styles.innerRing, { borderColor: local.innerRing }]}
        />
      ) : null}
      <AppText
        variant="body-lg"
        tabular
        style={[
          styles.numeral,
          {
            color: ink,
            fontSize: numeralSize,
            lineHeight: numeralSize + 2,
            fontFamily: active ? fontFamilies.bold : fontFamilies.medium,
          },
        ]}
      >
        {numeral}
      </AppText>
      <AppText variant="caption" style={[styles.unit, { color: ink }]}>
        {PLATE_TILE_UNIT}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '22.5%',
    aspectRatio: 1,
    alignSelf: 'flex-start',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  innerRing: {
    position: 'absolute',
    top: 3,
    right: 3,
    bottom: 3,
    left: 3,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  numeral: {
    textAlign: 'center',
  },
  unit: {
    textAlign: 'center',
    fontFamily: fontFamilies.medium,
    fontSize: 10,
    lineHeight: 12,
    marginTop: -1,
  },
});
