import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
} from '../../theme/tokens';
import { AppText } from '../ui';

export interface ForwardMomentumBridgeCardProps {
  nextUpLabel: string;
}

export function ForwardMomentumBridgeCard({
  nextUpLabel,
}: ForwardMomentumBridgeCardProps) {
  const { colors } = useTheme();

  return (
    <View
      testID="forward-momentum-bridge"
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <View testID="bookmark-icon">
          <Svg width={14} height={18} viewBox="0 0 14 18">
            <Path d="M1 1h12v15l-6-3-6 3z" fill={colors.inkSecondary} />
          </Svg>
        </View>
        <View style={styles.copy}>
          <AppText
            variant="body-md"
            color="primary"
            style={styles.nextUpLabel}
            testID="next-up-label"
          >
            {nextUpLabel}
          </AppText>
          <AppText
            testID="forward-momentum-subtext"
            variant="body-sm"
            color="secondary"
          >
            {SESSION_COMPLETE_COPY.forwardMomentumSubtext}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPaddingCompact,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  nextUpLabel: {
    fontFamily: fontFamilies.semibold,
  },
});
