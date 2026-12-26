import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { UNFINISHED_WORKOUT_COPY } from '../copy/recoveryCopy';
import {
  selectUnfinishedWorkoutSession,
  useSessionStore,
} from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
  touchTargets,
} from '../theme/tokens';
import { AppText, PrimaryButton } from './ui';

export const UNFINISHED_WORKOUT_CARD_MIN_TOUCH_HEIGHT = 44;

/**
 * Quiet neutral Launch card for a stale (>= 24h) persisted active session (and
 * after Save & leave). Renders nothing (zero wrapper/gap) when no unfinished
 * session exists. Never shows elapsed day counts, dates, or timestamps.
 */
export function UnfinishedWorkoutCard() {
  const { colors } = useTheme();
  const unfinishedSession = useSessionStore(selectUnfinishedWorkoutSession);
  const resumeSavedSession = useSessionStore(
    (state) => state.resumeSavedSession
  );
  const discardActiveSession = useSessionStore(
    (state) => state.discardActiveSession
  );

  if (!unfinishedSession) {
    return null;
  }

  return (
    <View
      testID="unfinished-workout-card"
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <AppText
        testID="unfinished-workout-title"
        variant="h2"
        color="primary"
        style={styles.title}
      >
        {UNFINISHED_WORKOUT_COPY.title}
      </AppText>
      <AppText
        testID="unfinished-workout-body"
        variant="body-md"
        color="secondary"
        style={styles.body}
      >
        {UNFINISHED_WORKOUT_COPY.body}
      </AppText>
      <View style={styles.actions}>
        <PrimaryButton
          testID="unfinished-workout-resume-button"
          label={UNFINISHED_WORKOUT_COPY.resume}
          accessibilityLabel={UNFINISHED_WORKOUT_COPY.resume}
          onPress={() => {
            resumeSavedSession();
          }}
        />
        <Pressable
          testID="unfinished-workout-discard-button"
          accessibilityRole="button"
          accessibilityLabel={UNFINISHED_WORKOUT_COPY.discard}
          cancelable={false}
          onPress={() => {
            discardActiveSession();
          }}
          style={({ pressed }) => [
            styles.discardButton,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <AppText
            variant="body-md"
            style={[styles.discardText, { color: colors.inkSecondary }]}
          >
            {UNFINISHED_WORKOUT_COPY.discard}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: 8,
  },
  title: {
    fontFamily: fontFamilies.bold,
  },
  body: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamilies.regular,
  },
  actions: {
    gap: 4,
    marginTop: 2,
  },
  discardButton: {
    minHeight: UNFINISHED_WORKOUT_CARD_MIN_TOUCH_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  discardText: {
    fontFamily: fontFamilies.medium,
    textDecorationLine: 'none',
  },
});
