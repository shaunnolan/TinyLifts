import React, { useEffect, useRef } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';
import { formatRunwayPillLabel } from '../copy/format';
import {
  CHECKMARK,
  RUNWAY_CHEVRON_COLLAPSED,
  RUNWAY_CHEVRON_EXPANDED,
} from '../copy/launchCopy';
import { runwaySteps, useSessionStore } from '../store/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, radii, spacing } from '../theme/tokens';
import { AppText } from './ui';

const AUTO_COLLAPSE_DELAY_MS = 300;
const PILL_MIN_HEIGHT = 44;
const CHIP_MIN_HEIGHT = 48;

function animateCollapse() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

export function RunwayChecklist() {
  const { colors } = useTheme();
  const completedRunwaySteps = useSessionStore(
    (state) => state.completedRunwaySteps
  );
  const runwayExpanded = useSessionStore((state) => state.runwayExpanded);
  const toggleRunwayStep = useSessionStore((state) => state.toggleRunwayStep);
  const toggleRunwayExpanded = useSessionStore(
    (state) => state.toggleRunwayExpanded
  );
  const setRunwayExpanded = useSessionStore(
    (state) => state.setRunwayExpanded
  );

  const completedCount = completedRunwaySteps.length;
  const totalCount = runwaySteps.length;
  const isComplete = completedCount === totalCount;
  const autoCollapseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Gentle auto-collapse once every prep item is checked, but only for that
  // completion moment so a finished checklist can still be reopened.
  useEffect(() => {
    return () => {
      if (autoCollapseTimer.current) {
        clearTimeout(autoCollapseTimer.current);
        autoCollapseTimer.current = null;
      }
    };
  }, []);

  const clearAutoCollapse = () => {
    if (autoCollapseTimer.current) {
      clearTimeout(autoCollapseTimer.current);
      autoCollapseTimer.current = null;
    }
  };

  const handleStepPress = (
    stepId: (typeof runwaySteps)[number]['id'],
    checked: boolean
  ) => {
    const willComplete =
      !checked &&
      runwaySteps.every(
        (item) =>
          item.id === stepId || completedRunwaySteps.includes(item.id)
      );

    toggleRunwayStep(stepId);

    if (willComplete) {
      clearAutoCollapse();
      autoCollapseTimer.current = setTimeout(() => {
        autoCollapseTimer.current = null;
        animateCollapse();
        setRunwayExpanded(false);
      }, AUTO_COLLAPSE_DELAY_MS);
    }
  };

  const pillLabel = formatRunwayPillLabel(completedCount, totalCount);

  return (
    <View style={styles.container}>
      <Pressable
        testID="runway-pill"
        accessibilityRole="button"
        accessibilityLabel={pillLabel}
        accessibilityState={{ expanded: runwayExpanded }}
        onPress={() => {
          clearAutoCollapse();
          animateCollapse();
          toggleRunwayExpanded();
        }}
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: colors.surfaceTint,
            borderColor: colors.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <AppText
          variant="body-sm"
          color={isComplete ? 'accent' : 'secondary'}
          style={styles.pillLabel}
        >
          {pillLabel}
        </AppText>
        <AppText variant="body-sm" color="muted">
          {runwayExpanded
            ? RUNWAY_CHEVRON_EXPANDED
            : RUNWAY_CHEVRON_COLLAPSED}
        </AppText>
      </Pressable>

      {runwayExpanded ? (
        <View testID="runway-grid" style={styles.grid}>
          {runwaySteps.map((step) => {
            const checked = completedRunwaySteps.includes(step.id);

            return (
              <Pressable
                key={step.id}
                testID={`runway-step-${step.id}`}
                accessibilityRole="checkbox"
                accessibilityLabel={step.accessibilityLabel}
                accessibilityState={{ checked }}
                onPress={() => handleStepPress(step.id, checked)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: checked
                      ? colors.selectionFill
                      : colors.card,
                    borderColor: checked
                      ? colors.selectionBorder
                      : colors.border,
                    borderWidth: 1,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <AppText
                  variant="body-sm"
                  color={checked ? 'primary' : 'muted'}
                  style={
                    checked
                      ? [styles.checkedChipLabel, { color: colors.selectionInk }]
                      : undefined
                  }
                >
                  {step.label}
                </AppText>
                {checked ? (
                  <AppText
                    variant="body-sm"
                    color="accent"
                    style={{ color: colors.selectionInk }}
                  >
                    {CHECKMARK}
                  </AppText>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  pill: {
    minHeight: PILL_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.cardPaddingCompact,
    gap: 8,
  },
  pillLabel: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  chip: {
    width: '48.5%',
    minHeight: CHIP_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.cardPaddingCompact,
    gap: 6,
  },
  checkedChipLabel: {
    fontFamily: fontFamilies.bold,
  },
});
