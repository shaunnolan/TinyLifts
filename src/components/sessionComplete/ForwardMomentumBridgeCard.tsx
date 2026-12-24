import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
} from '../../theme/tokens';
import { AppText } from '../ui';

const BRIDGE_BACKGROUND_BY_MODE = {
  light: '#F8FAFC',
  dark: '#1B232C',
} as const;

export interface ForwardMomentumBridgeCardProps {
  nextUpLabel: string;
  nextUpWeightLabel?: string;
}

export function ForwardMomentumBridgeCard({
  nextUpLabel,
  nextUpWeightLabel,
}: ForwardMomentumBridgeCardProps) {
  const { colors, mode } = useTheme();
  const weightIndex = nextUpWeightLabel
    ? nextUpLabel.lastIndexOf(nextUpWeightLabel)
    : -1;

  return (
    <View
      testID="forward-momentum-bridge"
      style={[
        styles.card,
        {
          backgroundColor: BRIDGE_BACKGROUND_BY_MODE[mode],
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <View testID="bookmark-icon" style={styles.bookmarkIcon}>
          <Svg width={12} height={15} viewBox="0 0 14 18">
            <Path d="M1 1h12v15l-6-3-6 3z" fill={colors.inkMuted} />
          </Svg>
        </View>
        <View style={styles.copy}>
          <AppText
            variant="body-md"
            color="primary"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={styles.nextUpLabel}
            testID="next-up-label"
          >
            {nextUpWeightLabel && weightIndex >= 0 ? (
              <>
                {nextUpLabel.slice(0, weightIndex)}
                <Text
                  testID="next-up-weight"
                  numberOfLines={1}
                  style={styles.nextUpWeight}
                >
                  {nextUpWeightLabel}
                </Text>
              </>
            ) : (
              nextUpLabel
            )}
          </AppText>
          <AppText
            testID="forward-momentum-subtext"
            variant="caption"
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
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: spacing.cardPaddingCompact,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bookmarkIcon: {
    width: 12,
    // Match the 18px Next up line box so the icon centers on the first line.
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  nextUpLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  nextUpWeight: {
    flexShrink: 0,
  },
});
