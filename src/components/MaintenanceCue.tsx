import React from 'react';
import { StyleSheet } from 'react-native';
import {
  getMaintenanceCue,
  type ProgressionBatteryMode,
} from '../copy/progressionCopy';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { AppText } from './ui';

/**
 * Calm, borderless maintenance helper for half/low battery modes. Renders
 * nothing on full battery so the cue never leaks into full-push sessions.
 */
export function MaintenanceCue({
  batteryMode,
  testID = 'maintenance-cue',
}: {
  batteryMode: ProgressionBatteryMode;
  testID?: string;
}) {
  const { colors } = useTheme();
  const cue = getMaintenanceCue(batteryMode);
  if (!cue) {
    return null;
  }

  return (
    <AppText
      testID={testID}
      variant="body-sm"
      color="secondary"
      style={[styles.cue, { color: colors.inkSecondary }]}
    >
      {cue}
    </AppText>
  );
}

const styles = StyleSheet.create({
  cue: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'left',
  },
});
