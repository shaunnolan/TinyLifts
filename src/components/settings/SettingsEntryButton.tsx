import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { SETTINGS_OPEN_ACCESSIBILITY_LABEL } from '../../copy/settingsCopy';
import { useTheme } from '../../theme/ThemeProvider';
import { radii, touchTargets } from '../../theme/tokens';
import { AppText } from '../ui';

function openSettingsRoute(): void {
  // Lazy require keeps pure screen renders and existing Launch tests free of
  // expo-router initialization until the button is actually pressed.
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { router } = require('expo-router') as typeof import('expo-router');
    router.push('/settings');
  } catch {
    // Navigation is unavailable in isolated renders; leave the screen inert.
  }
}

export function SettingsEntryButton() {
  const { colors } = useTheme();

  return (
    <Pressable
      testID="settings-entry-button"
      accessibilityRole="button"
      accessibilityLabel={SETTINGS_OPEN_ACCESSIBILITY_LABEL}
      onPress={openSettingsRoute}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <AppText
        variant="body-lg"
        color="secondary"
        accessibilityElementsHidden
        style={styles.glyph}
      >
        ⚙
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTargets.min,
    height: touchTargets.min,
    minWidth: touchTargets.min,
    minHeight: touchTargets.min,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: {
    lineHeight: touchTargets.min - 8,
    textAlign: 'center',
  },
});

export default SettingsEntryButton;
