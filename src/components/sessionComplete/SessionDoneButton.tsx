import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  touchTargets,
} from '../../theme/tokens';
import { AppText } from '../ui';

const PRESSED_BACKGROUND_BY_MODE = {
  light: '#059669',
  dark: '#047857',
} as const;

const LABEL_COLOR = '#FFFFFF';

export interface SessionDoneButtonProps {
  label: string;
  onPress: () => void;
  testID?: string;
}

export function SessionDoneButton({
  label,
  onPress,
  testID,
}: SessionDoneButtonProps) {
  const { colors, mode } = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      cancelable={false}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed
            ? PRESSED_BACKGROUND_BY_MODE[mode]
            : colors.accentPrimary,
        },
      ]}
    >
      <AppText variant="body-lg" color="onAccent" style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    height: touchTargets.primaryButton,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  label: {
    fontFamily: fontFamilies.extrabold,
    fontSize: 16,
    lineHeight: 22,
    color: LABEL_COLOR,
  },
});
