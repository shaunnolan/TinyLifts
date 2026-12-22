import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { formatMuteToggleLabel } from '../copy/format';
import { CUE_MODE_META } from '../copy/restCopy';
import { usePreferencesStore } from '../store/preferencesStore';
import { useSessionStore } from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { radii, touchTargets } from '../theme/tokens';
import { AppText } from './ui';

export function FeedbackMuteToggle() {
  const { colors } = useTheme();
  const feedbackMuted = useSessionStore((state) => state.feedbackMuted);
  const setFeedbackMuted = useSessionStore((state) => state.setFeedbackMuted);
  const setCueMode = usePreferencesStore((state) => state.setCueMode);

  const label = formatMuteToggleLabel(feedbackMuted);

  const handlePress = () => {
    const nextMuted = !feedbackMuted;
    setFeedbackMuted(nextMuted);
    setCueMode(nextMuted ? 'off' : 'sound-and-haptics');
  };

  return (
    <Pressable
      testID="feedback-mute-toggle"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ checked: feedbackMuted }}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.toggle,
        {
          backgroundColor: feedbackMuted ? colors.surfaceTint : colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <AppText variant="body-md" color="secondary" accessibilityElementsHidden>
        {CUE_MODE_META[feedbackMuted ? 'off' : 'sound-and-haptics'].icon}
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
