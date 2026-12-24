import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SETTINGS_BACK_ACCESSIBILITY_LABEL } from '../../copy/settingsCopy';
import { useTheme } from '../../theme/ThemeProvider';
import { touchTargets } from '../../theme/tokens';
import { AppText } from '../ui';
import { SettingsChevron } from './SettingsChevron';

export interface SettingsTopBarProps {
  title: string;
  onBack?: () => void;
  backTestID?: string;
}

export function SettingsTopBar({
  title,
  onBack,
  backTestID = 'settings-back-button',
}: SettingsTopBarProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <Pressable
        testID={backTestID}
        accessibilityRole="button"
        accessibilityLabel={SETTINGS_BACK_ACCESSIBILITY_LABEL}
        onPress={onBack}
        style={({ pressed }) => [
          styles.backButton,
          { opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <SettingsChevron direction="left" color={colors.accentPrimary} />
      </Pressable>
      <AppText variant="h1" style={styles.title}>
        {title}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 2,
  },
  backButton: {
    alignSelf: 'flex-start',
    minWidth: touchTargets.min,
    minHeight: touchTargets.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    alignSelf: 'stretch',
  },
});
