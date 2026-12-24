import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { sentenceCaseLiftName } from '../copy/format';
import {
  REENTRY_CARD_COPY,
  formatReentryDropLabel,
  formatReentryEaseCtaLabel,
  formatReentryHeadline,
  formatReentryPreviewLine,
} from '../copy/reentryCopy';
import type { WorkingWeightsKg } from '../program/liftWeights';
import { PROGRAMS } from '../program/programEngine';
import { getReentryTier } from '../program/reentry';
import { getReentryProgramSuggestions } from '../program/reentryLifts';
import { useSessionStore } from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, radii, touchTargets } from '../theme/tokens';
import { AppText, PrimaryButton } from './ui';
import { WeightAdjustSheet } from './WeightAdjustSheet';

export const REENTRY_CARD_COLORS = {
  light: {
    pillFill: '#F1F5F9',
    pillText: '#475569',
    secondaryBorder: '#CBD5E1',
  },
  dark: {
    pillFill: '#1E2630',
    pillText: '#CBD5E1',
    secondaryBorder: '#26303B',
  },
} as const;

export interface ReentryCardProps {
  /** Optional clock override for deterministic tier evaluation in tests. */
  now?: number;
}

/**
 * Automatic Shame-Free Re-entry Card for Screen 1. Renders nothing (no
 * wrapper or gap) when hidden; slots directly below the greeting and above
 * Quick prep when a tier applies and at least one program lift eases down.
 */
export function ReentryCard({ now }: ReentryCardProps = {}) {
  const { colors, mode } = useTheme();
  const {
    programId,
    workoutId,
    equipmentConfig,
    liftWeights,
    lastSession,
    sessionsBanked,
    dismissedReentryForSessionId,
    applyWeightAdjustments,
    setReentryDismissal,
  } = useSessionStore();
  const [sheetOpen, setSheetOpen] = useState(false);

  const tier = getReentryTier({
    lastSession,
    sessionsBanked,
    dismissedReentryForSessionId,
    now: now ?? Date.now(),
  });
  const suggestions = tier
    ? getReentryProgramSuggestions(programId, {
        liftWeights,
        equipmentConfig,
        dropPct: tier.dropPct,
      })
    : [];
  const changedSuggestions = suggestions.filter(
    (suggestion) =>
      suggestion.suggestedWeightKg < suggestion.currentWeightKg - 1e-9
  );
  const isVisible = Boolean(
    tier && lastSession && changedSuggestions.length > 0
  );

  useEffect(() => {
    if (!isVisible && sheetOpen) {
      setSheetOpen(false);
    }
  }, [isVisible, sheetOpen]);

  if (!isVisible || !tier || !lastSession) {
    return null;
  }

  const openingLiftId =
    PROGRAMS[programId].workouts[workoutId][0]?.liftId ??
    suggestions[0]?.liftId;
  const openingSuggestion = openingLiftId
    ? suggestions.find((suggestion) => suggestion.liftId === openingLiftId)
    : undefined;
  const previewLine = openingSuggestion
    ? formatReentryPreviewLine(
        sentenceCaseLiftName(openingSuggestion.liftId),
        openingSuggestion.currentWeightKg,
        openingSuggestion.suggestedWeightKg
      )
    : null;
  const palette = REENTRY_CARD_COLORS[mode];

  const handleEaseBackIn = () => {
    const weights: WorkingWeightsKg = {};
    for (const suggestion of suggestions) {
      weights[suggestion.liftId] = suggestion.suggestedWeightKg;
    }
    applyWeightAdjustments(weights, {
      dismissedReentryForSessionId: lastSession.id,
    });
  };

  const handleKeepCurrentWeights = () => {
    setReentryDismissal(lastSession.id);
  };

  const handleSaveWeights = (weights: WorkingWeightsKg) => {
    applyWeightAdjustments(weights, {
      dismissedReentryForSessionId: lastSession.id,
    });
    setSheetOpen(false);
  };

  return (
    <>
      <View
        testID="reentry-card"
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.headerRow}>
          <AppText
            testID="reentry-headline"
            variant="body-lg"
            color="primary"
            style={styles.headline}
          >
            {formatReentryHeadline(tier.id)}
          </AppText>
          <View
            testID="reentry-drop-pill"
            style={[styles.pill, { backgroundColor: palette.pillFill }]}
          >
            <AppText
              testID="reentry-drop-label"
              variant="body-sm"
              tabular
              style={[styles.pillText, { color: palette.pillText }]}
            >
              {formatReentryDropLabel(tier.dropPct)}
            </AppText>
          </View>
        </View>

        <AppText
          testID="reentry-body"
          variant="body-md"
          color="secondary"
          style={styles.body}
        >
          {REENTRY_CARD_COPY.body}
        </AppText>

        {previewLine ? (
          <AppText
            testID="reentry-preview-line"
            tabular
            style={[styles.previewLine, { color: colors.inkPrimary }]}
          >
            {previewLine}
          </AppText>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton
            testID="reentry-ease-button"
            label={formatReentryEaseCtaLabel(tier.dropPct)}
            onPress={handleEaseBackIn}
          />
          <Pressable
            testID="reentry-keep-button"
            accessibilityRole="button"
            cancelable={false}
            onPress={handleKeepCurrentWeights}
            style={({ pressed }) => [
              styles.secondaryButton,
              {
                backgroundColor: colors.card,
                borderColor: palette.secondaryBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <AppText variant="body-lg" color="primary">
              {REENTRY_CARD_COPY.keepCurrentWeights}
            </AppText>
          </Pressable>
          <Pressable
            testID="reentry-pick-own-button"
            accessibilityRole="button"
            cancelable={false}
            onPress={() => setSheetOpen(true)}
            style={({ pressed }) => [
              styles.pickOwnButton,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <AppText
              style={[styles.pickOwnText, { color: colors.inkSecondary }]}
            >
              {REENTRY_CARD_COPY.pickOwnWeight}
            </AppText>
          </Pressable>
        </View>
      </View>

      <WeightAdjustSheet
        visible={sheetOpen}
        mode="multi"
        programId={programId}
        liftWeights={liftWeights}
        equipmentConfig={equipmentConfig}
        dropPct={tier.dropPct}
        onSave={handleSaveWeights}
        onRequestClose={() => setSheetOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headline: {
    flexShrink: 1,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  pill: {
    borderRadius: 9999,
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    fontFamily: fontFamilies.medium,
  },
  body: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamilies.regular,
  },
  previewLine: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamilies.medium,
  },
  actions: {
    gap: 8,
    marginTop: 2,
  },
  secondaryButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pickOwnButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  pickOwnText: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamilies.medium,
    textDecorationLine: 'none',
  },
});
