import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import {
  EMPTY_BAR_SLEEVE_GEOMETRY,
  RIGHT_SLEEVE_COLORS,
  RightSleeveBase,
} from './RightSleeveBase';
import { AppText } from './ui';

export function EmptyBarSleeve({ weightKg = 20 }: { weightKg?: number }) {
  const { mode } = useTheme();
  const [containerWidth, setContainerWidth] = useState(
    EMPTY_BAR_SLEEVE_GEOMETRY.viewBoxWidth
  );
  const uiScale = containerWidth / EMPTY_BAR_SLEEVE_GEOMETRY.viewBoxWidth;
  const svgHeight = EMPTY_BAR_SLEEVE_GEOMETRY.viewBoxHeight * uiScale;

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
          accessibilityLabel={`Empty Olympic barbell sleeve, ${weightKg} kg`}
        />
      </View>
      <AppText variant="caption" color="muted" tabular>
        {`Empty bar (0 plates) • ${weightKg} kg`}
      </AppText>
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
