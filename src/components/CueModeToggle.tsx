import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { CUE_MODE_META } from '../rest/restCueConfig';
import { usePreferencesStore } from '../store/preferencesStore';
import { useTheme } from '../theme/ThemeProvider';
import { radii, touchTargets } from '../theme/tokens';
import { AppText } from './ui';

/**
 * Prominent global sound/haptics toggle. Cycles:
 * sound + haptics -> tactile only -> silent -> sound + haptics.
 */
export function CueModeToggle() {
  const { colors } = useTheme();
  const cueMode = usePreferencesStore((state) => state.cueMode);
  const cycleCueMode = usePreferencesStore((state) => state.cycleCueMode);
  const meta = CUE_MODE_META[cueMode];

  return (
    <Pressable
      testID="cue-mode-toggle"
      accessibilityRole="button"
      accessibilityLabel={meta.accessibilityLabel}
      accessibilityState={{ checked: cueMode !== 'off' }}
      onPress={cycleCueMode}
      style={({ pressed }) => [
        styles.toggle,
        {
          backgroundColor:
            cueMode === 'off' ? colors.surfaceTint : colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <AppText
        variant="body-md"
        color="secondary"
        accessibilityElementsHidden
      >
        {meta.icon}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: {
    minWidth: touchTargets.min,
    minHeight: touchTargets.min,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
});
