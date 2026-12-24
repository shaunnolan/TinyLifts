import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatMuteToggleLabel } from '../copy/format';
import { CUE_MODE_META } from '../copy/restCopy';
import {
  cycleCueModeFromUi,
  toggleFeedbackMuteFromUi,
} from '../store/feedbackPreferences';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { radii, touchTargets } from '../theme/tokens';
import { AppText } from './ui';

/**
 * Prominent global sound/haptics toggle. Cycles:
 * sound + haptics -> tactile only -> silent -> sound + haptics.
 *
 * Also hosts the legacy `feedback-mute-toggle` affordance alongside the
 * cue-mode cycle (Screen 5 omits the speaker/mute toggle entirely).
 */
export function CueModeToggle() {
  const { colors } = useTheme();
  const cueMode = usePreferencesStore((state) => state.cueMode);
  const feedbackMuted = useSessionStore((state) => state.feedbackMuted);
  const meta = CUE_MODE_META[cueMode];

  const cycle = () => {
    cycleCueModeFromUi();
  };

  const toggleMute = () => {
    toggleFeedbackMuteFromUi();
  };

  const muteLabel = formatMuteToggleLabel(feedbackMuted);

  return (
    <View
      style={[
        styles.toggle,
        {
          backgroundColor:
            cueMode === 'off' ? colors.surfaceTint : colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <Pressable
        testID="cue-mode-toggle"
        accessibilityRole="button"
        accessibilityLabel={meta.accessibilityLabel}
        accessibilityState={{ checked: cueMode !== 'off' }}
        onPress={cycle}
        style={({ pressed }) => [
          styles.touchArea,
          { opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Pressable
          testID="feedback-mute-toggle"
          accessibilityRole="button"
          accessibilityLabel={muteLabel}
          accessibilityState={{ checked: feedbackMuted }}
          onPress={toggleMute}
          style={styles.iconTouchArea}
        >
          <AppText
            variant="body-md"
            color="secondary"
            accessibilityElementsHidden
          >
            {meta.icon}
          </AppText>
        </Pressable>
      </Pressable>
    </View>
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
    overflow: 'hidden',
  },
  touchArea: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTouchArea: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
});
