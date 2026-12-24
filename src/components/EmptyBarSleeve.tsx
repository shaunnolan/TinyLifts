import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatEmptyBarSleeveAccessibilityLabel } from '../copy/format';
import { useTheme } from '../theme/ThemeProvider';
import {
  computeSleeveSvgHeight,
  EMPTY_BAR_SLEEVE_GEOMETRY,
  RIGHT_SLEEVE_COLORS,
  RightSleeveBase,
} from './RightSleeveBase';

export function EmptyBarSleeve({
  weightKg = 20,
  children,
}: {
  weightKg?: number;
  children?: React.ReactNode;
}) {
  const { mode } = useTheme();
  const [containerWidth, setContainerWidth] = useState(
    EMPTY_BAR_SLEEVE_GEOMETRY.viewBoxWidth
  );
  const svgHeight = computeSleeveSvgHeight(containerWidth);

  return (
    <View style={styles.container}>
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
          geometry={EMPTY_BAR_SLEEVE_GEOMETRY}
          colors={RIGHT_SLEEVE_COLORS[mode]}
          width="100%"
          height={svgHeight}
          accessibilityLabel={formatEmptyBarSleeveAccessibilityLabel(weightKg)}
        />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  svgWrap: {
    width: '100%',
  },
});
