import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { REST_EXTEND_LABEL, REST_SKIP_LABEL } from '../copy/restCopy';
import { useTheme } from '../theme/ThemeProvider';
import { radii, spacing, touchTargets } from '../theme/tokens';
import { AppText } from './ui';

interface RestControlsProps {
  canExtend: boolean;
  onExtend: () => void;
  onSkip: () => void;
}

/**
 * Quiet secondary controls beneath the rest countdown. Both stay on the
 * neutral card/border/secondary-ink hierarchy and never use emerald.
 */
export function RestControls({
  canExtend,
  onExtend,
  onSkip,
}: RestControlsProps) {
  const { colors } = useTheme();
  const extendDisabled = !canExtend;

  return (
    <View testID="rest-controls-row" style={styles.row}>
      <Pressable
        testID="rest-extend-button"
        accessibilityRole="button"
        accessibilityLabel={REST_EXTEND_LABEL}
        accessibilityState={{ disabled: extendDisabled }}
        disabled={extendDisabled}
        cancelable={false}
        onPress={onExtend}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: colors.card,
            borderColor: extendDisabled ? colors.inkMuted : colors.border,
            opacity: extendDisabled ? 0.55 : pressed ? 0.85 : 1,
          },
        ]}
      >
        <AppText
          variant="body-md"
          color={extendDisabled ? 'muted' : 'secondary'}
          tabular
        >
          {REST_EXTEND_LABEL}
        </AppText>
      </Pressable>

      <Pressable
        testID="rest-skip-button"
        accessibilityRole="button"
        accessibilityLabel={REST_SKIP_LABEL}
        cancelable={false}
        onPress={onSkip}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <AppText variant="body-md" color="secondary">
          {REST_SKIP_LABEL}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    width: '100%',
    gap: spacing.sectionGap,
  },
  button: {
    flex: 1,
    minHeight: touchTargets.min,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
});
