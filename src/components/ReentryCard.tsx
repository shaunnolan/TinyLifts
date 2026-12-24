import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { sentenceCaseLiftName } from '../copy/format';
import {
  REENTRY_ACK_COPY,
  REENTRY_CARD_COPY,
  formatReentryDropLabel,
  formatReentryEaseCtaLabel,
  formatReentryHeadline,
  formatReentryPreviewLine,
} from '../copy/reentryCopy';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { WorkingWeightsKg } from '../program/liftWeights';
import { PROGRAMS } from '../program/programEngine';
import { getReentrySessionKey, getReentryTier } from '../program/reentry';
import { getReentryProgramSuggestions } from '../program/reentryLifts';
import { useSessionStore } from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
  touchTargets,
} from '../theme/tokens';
import { AppText, PrimaryButton } from './ui';
import { WeightAdjustSheet } from './WeightAdjustSheet';

export const REENTRY_ACK_HOLD_MS = 2500;
export const REENTRY_ACK_COLLAPSE_MS = 240;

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

export const REENTRY_ACK_COLORS = {
  light: { undoInk: '#059669' },
  dark: { undoInk: '#34D399' },
} as const;

export interface ReentryCardProps {
  /** Optional clock override for deterministic tier evaluation in tests. */
  now?: number;
}

export type ReentryAckKind = 'kept' | 'eased' | 'custom';

export interface ReentryAckState {
  kind: ReentryAckKind;
  message: string;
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
  const [reentryAck, setReentryAck] = useState<ReentryAckState | null>(null);
  const [ackHeight, setAckHeight] = useState(0);
  const ackCollapse = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReducedMotion();
  const reduceMotionRef = useRef(reduceMotion);

  useEffect(() => {
    reduceMotionRef.current = reduceMotion;
  }, [reduceMotion]);

  const sessionKey = getReentrySessionKey(lastSession);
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
    tier && lastSession && sessionKey && changedSuggestions.length > 0
  );

  useEffect(() => {
    if ((!isVisible || reentryAck !== null) && sheetOpen) {
      setSheetOpen(false);
    }
  }, [isVisible, reentryAck, sheetOpen]);

  useEffect(() => {
    ackCollapse.setValue(1);
    if (!reentryAck) {
      return undefined;
    }
    let collapseFallback: ReturnType<typeof setTimeout> | null = null;
    const holdTimer = setTimeout(() => {
      if (reduceMotionRef.current === true) {
        setReentryAck(null);
        setAckHeight(0);
        return;
      }
      Animated.timing(ackCollapse, {
        toValue: 0,
        duration: REENTRY_ACK_COLLAPSE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) {
          setReentryAck(null);
          setAckHeight(0);
        }
      });
      collapseFallback = setTimeout(() => {
        setReentryAck(null);
        setAckHeight(0);
      }, REENTRY_ACK_COLLAPSE_MS + 60);
    }, REENTRY_ACK_HOLD_MS);
    return () => {
      clearTimeout(holdTimer);
      if (collapseFallback !== null) {
        clearTimeout(collapseFallback);
      }
      ackCollapse.stopAnimation();
    };
  }, [ackCollapse, reentryAck]);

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
  const ackPalette = REENTRY_ACK_COLORS[mode];

  const beginAck = (ack: ReentryAckState) => {
    ackCollapse.stopAnimation();
    ackCollapse.setValue(1);
    setAckHeight(0);
    setReentryAck(ack);
  };

  const handleEaseBackIn = () => {
    if (!sessionKey) {
      return;
    }
    const weights: WorkingWeightsKg = {};
    for (const suggestion of suggestions) {
      weights[suggestion.liftId] = suggestion.suggestedWeightKg;
    }
    applyWeightAdjustments(weights, {
      dismissedReentryForSessionId: sessionKey,
    });
    setSheetOpen(false);
    beginAck({ kind: 'eased', message: REENTRY_ACK_COPY.easeMessage });
  };

  const handleKeepCurrentWeights = () => {
    if (!sessionKey) {
      return;
    }
    setReentryDismissal(sessionKey);
    beginAck({ kind: 'kept', message: REENTRY_ACK_COPY.keepMessage });
  };

  const handleSaveWeights = (weights: WorkingWeightsKg) => {
    if (!sessionKey) {
      return;
    }
    applyWeightAdjustments(weights, {
      dismissedReentryForSessionId: sessionKey,
    });
    setSheetOpen(false);
    beginAck({ kind: 'custom', message: REENTRY_ACK_COPY.saveMessage });
  };

  const handleUndoKeep = () => {
    if (reentryAck?.kind !== 'kept') {
      return;
    }
    ackCollapse.stopAnimation();
    ackCollapse.setValue(1);
    setAckHeight(0);
    setReentryDismissal(null);
    setReentryAck(null);
  };

  const handleAckLayout = (event: {
    nativeEvent: { layout: { height: number } };
  }) => {
    const measuredHeight = event.nativeEvent.layout.height;
    if (ackHeight === 0 && measuredHeight > 0) {
      setAckHeight(measuredHeight);
    }
  };

  if (reentryAck) {
    const ackAnimatedStyle = {
      opacity: ackCollapse,
      marginTop: ackCollapse.interpolate({
        inputRange: [0, 1],
        outputRange: [-spacing.sectionGap / 2, 0],
      }),
      marginBottom: ackCollapse.interpolate({
        inputRange: [0, 1],
        outputRange: [-spacing.sectionGap / 2, 0],
      }),
      ...(ackHeight > 0
        ? {
            height: ackCollapse.interpolate({
              inputRange: [0, 1],
              outputRange: [0, ackHeight],
            }),
          }
        : {}),
    };
    return (
      <Animated.View
        testID="reentry-ack"
        onLayout={handleAckLayout}
        style={[styles.ackAnimation, ackAnimatedStyle]}
      >
        <View
          testID="reentry-ack-card"
          style={[
            styles.ackCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <AppText
            testID="reentry-ack-message"
            variant="body-sm"
            color="primary"
            numberOfLines={1}
            style={styles.ackMessage}
          >
            {reentryAck.message}
          </AppText>
          {reentryAck.kind === 'kept' ? (
            <Pressable
              testID="reentry-ack-undo"
              accessibilityRole="button"
              accessibilityLabel={REENTRY_ACK_COPY.undoLabel}
              cancelable={false}
              hitSlop={{ top: 13, bottom: 13, left: 8, right: 8 }}
              onPress={handleUndoKeep}
              style={({ pressed }) => [
                styles.ackUndoButton,
                { opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <AppText
                style={[
                  styles.ackUndoText,
                  { color: ackPalette.undoInk },
                ]}
              >
                {REENTRY_ACK_COPY.undoLabel}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    );
  }

  if (!isVisible || !tier || !lastSession || !sessionKey) {
    return null;
  }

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
  ackAnimation: {
    width: '100%',
    overflow: 'hidden',
  },
  ackCard: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ackMessage: {
    flexShrink: 1,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  ackUndoButton: {
    minHeight: 0,
    paddingVertical: 0,
    paddingHorizontal: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  ackUndoText: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
    textDecorationLine: 'none',
  },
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
