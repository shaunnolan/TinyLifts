import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  NOTIFICATION_PREFERENCES_COPY,
  formatNotificationPreferencesAccessibilityLabel,
  formatNotificationPreferencesSummary,
} from '../copy/notificationsCopy';
import { TRANSITION_ANCHOR_LIST } from '../notifications/notificationCopy';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies, radii, spacing, touchTargets } from '../theme/tokens';
import { AppText, SurfaceCard } from './ui';

export function NotificationPreferencesCard() {
  const { colors } = useTheme();
  const anchors = useNotificationPreferencesStore((state) => state.anchors);
  const reengagement = useNotificationPreferencesStore(
    (state) => state.reengagement
  );
  const setTransitionAnchorEnabled = useNotificationPreferencesStore(
    (state) => state.setTransitionAnchorEnabled
  );
  const setReengagementEnabled = useNotificationPreferencesStore(
    (state) => state.setReengagementEnabled
  );
  const [expanded, setExpanded] = useState(false);

  const enabledCount =
    TRANSITION_ANCHOR_LIST.filter((anchor) => anchors[anchor.id]).length +
    (reengagement ? 1 : 0);
  const summary = formatNotificationPreferencesSummary(enabledCount);

  const chipStyle = (selected: boolean) => [
    styles.option,
    {
      backgroundColor: selected ? colors.selectionFill : colors.surfaceTint,
      borderColor: selected ? colors.selectionBorder : colors.border,
      borderWidth: 1,
    },
  ];
  const labelStyle = (selected: boolean) =>
    selected
      ? [styles.selectedLabel, { color: colors.selectionInk }]
      : undefined;

  return (
    <SurfaceCard compact testID="notification-preferences-card">
      <View style={styles.stack}>
        <Pressable
          testID="notification-preferences-toggle"
          accessibilityRole="button"
          accessibilityLabel={formatNotificationPreferencesAccessibilityLabel(
            summary
          )}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          style={({ pressed }) => [
            styles.header,
            {
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={styles.headerCopy}>
            <AppText variant="body-sm" color="secondary">
              {NOTIFICATION_PREFERENCES_COPY.header}
            </AppText>
            <AppText variant="caption" color="muted">
              {summary}
            </AppText>
          </View>
          <AppText variant="body-sm" color="muted">
            {expanded
              ? NOTIFICATION_PREFERENCES_COPY.expandedGlyph
              : NOTIFICATION_PREFERENCES_COPY.collapsedGlyph}
          </AppText>
        </Pressable>

        {expanded ? (
          <View testID="notification-preferences-body" style={styles.body}>
            <AppText variant="caption" color="muted">
              {NOTIFICATION_PREFERENCES_COPY.intro}
            </AppText>

            {TRANSITION_ANCHOR_LIST.map((anchor) => {
              const checked = anchors[anchor.id];
              return (
                <Pressable
                  key={anchor.id}
                  testID={`notification-anchor-${anchor.id}`}
                  accessibilityRole="checkbox"
                  accessibilityLabel={anchor.label}
                  accessibilityState={{ checked }}
                  onPress={() =>
                    void setTransitionAnchorEnabled(anchor.id, !checked)
                  }
                  style={({ pressed }) => [
                    ...chipStyle(checked),
                    { opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <View style={styles.optionCopy}>
                    <AppText
                      variant="body-md"
                      color="primary"
                      style={labelStyle(checked)}
                    >
                      {anchor.label}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {anchor.description}
                    </AppText>
                  </View>
                  {checked ? (
                    <AppText
                      variant="body-sm"
                      color="accent"
                      style={{ color: colors.selectionInk }}
                    >
                      {NOTIFICATION_PREFERENCES_COPY.checkedGlyph}
                    </AppText>
                  ) : null}
                </Pressable>
              );
            })}

            <Pressable
              testID="notification-reengagement-toggle"
              accessibilityRole="checkbox"
              accessibilityLabel={
                NOTIFICATION_PREFERENCES_COPY.reengagementLabel
              }
              accessibilityState={{ checked: reengagement }}
              onPress={() => void setReengagementEnabled(!reengagement)}
              style={({ pressed }) => [
                ...chipStyle(reengagement),
                { opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <View style={styles.optionCopy}>
                <AppText
                  variant="body-md"
                  color="primary"
                  style={labelStyle(reengagement)}
                >
                  {NOTIFICATION_PREFERENCES_COPY.reengagementLabel}
                </AppText>
                <AppText variant="caption" color="secondary">
                  {NOTIFICATION_PREFERENCES_COPY.reengagementDescription}
                </AppText>
              </View>
              {reengagement ? (
                <AppText
                  variant="body-sm"
                  color="accent"
                  style={{ color: colors.selectionInk }}
                >
                  {NOTIFICATION_PREFERENCES_COPY.checkedGlyph}
                </AppText>
              ) : null}
            </Pressable>
          </View>
        ) : null}
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.sectionGap,
  },
  header: {
    minHeight: touchTargets.min,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  body: {
    gap: 8,
  },
  option: {
    minHeight: touchTargets.min,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.cardPaddingCompact,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  optionCopy: {
    flex: 1,
    gap: 2,
  },
  selectedLabel: {
    fontFamily: fontFamilies.bold,
  },
});
