import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GENTLE_REMINDERS_HEADING,
  GENTLE_REMINDERS_SUBTITLE,
  formatGentleReminderToggleAccessibilityLabel,
} from '../../copy/notificationsCopy';
import {
  GENTLE_REMINDER_ROWS,
  type GentleReminderRowDefinition,
} from '../../notifications/notificationCopy';
import { useNotificationPreferencesStore } from '../../store/notificationPreferencesStore';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies, spacing } from '../../theme/tokens';
import { AppText, SurfaceCard } from '../ui';
import { ToggleSwitch } from './ToggleSwitch';

export const GENTLE_REMINDERS_CARD_RADIUS = 16;
export const GENTLE_REMINDERS_SECTION_TEST_ID =
  'settings-gentle-reminders-section';
export const GENTLE_REMINDERS_HEADING_TEST_ID =
  'settings-gentle-reminders-heading';
export const GENTLE_REMINDERS_SUBTITLE_TEST_ID =
  'settings-gentle-reminders-subtitle';
export const GENTLE_REMINDERS_CARD_TEST_ID =
  'settings-gentle-reminders-card';

export function gentleReminderLabelId(switchTestID: string): string {
  return `${switchTestID}-label`;
}

export function gentleReminderDescriptionId(switchTestID: string): string {
  return `${switchTestID}-description`;
}

/**
 * Root Settings Gentle reminders section: a section heading and subtitle
 * above one non-collapsible card with three toggle rows.
 */
export function GentleRemindersSection() {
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

  const isRowEnabled = (row: GentleReminderRowDefinition): boolean =>
    row.id === 'reengagement' ? reengagement : anchors[row.id];

  const handleToggle = (
    row: GentleReminderRowDefinition,
    nextValue: boolean
  ): void => {
    if (row.id === 'reengagement') {
      void setReengagementEnabled(nextValue);
      return;
    }
    void setTransitionAnchorEnabled(row.id, nextValue);
  };

  return (
    <View testID={GENTLE_REMINDERS_SECTION_TEST_ID} style={styles.section}>
      <View style={styles.header}>
        <AppText
          testID={GENTLE_REMINDERS_HEADING_TEST_ID}
          variant="body-lg"
          style={styles.heading}
        >
          {GENTLE_REMINDERS_HEADING}
        </AppText>
        <AppText
          testID={GENTLE_REMINDERS_SUBTITLE_TEST_ID}
          variant="body-md"
          color="secondary"
          style={styles.subtitle}
        >
          {GENTLE_REMINDERS_SUBTITLE}
        </AppText>
      </View>

      <SurfaceCard testID={GENTLE_REMINDERS_CARD_TEST_ID} style={styles.card}>
        {GENTLE_REMINDER_ROWS.map((row, index) => {
          const enabled = isRowEnabled(row);
          const labelId = gentleReminderLabelId(row.testID);
          const descriptionId = gentleReminderDescriptionId(row.testID);
          return (
            <View key={row.id}>
              {index > 0 ? (
                <View
                  testID={`${row.testID}-divider`}
                  style={[
                    styles.divider,
                    { backgroundColor: colors.divider },
                  ]}
                />
              ) : null}
              <View testID={`${row.testID}-row`} style={styles.row}>
                <View testID={`${row.testID}-copy`} style={styles.rowCopy}>
                  <AppText
                    testID={labelId}
                    nativeID={labelId}
                    variant="body-lg"
                    color="primary"
                    style={styles.rowTitle}
                  >
                    {row.label}
                  </AppText>
                  <AppText
                    testID={descriptionId}
                    nativeID={descriptionId}
                    variant="body-md"
                    color="secondary"
                    style={styles.rowDescription}
                  >
                    {row.description}
                  </AppText>
                </View>
                <ToggleSwitch
                  testID={row.testID}
                  value={enabled}
                  onValueChange={(nextValue) => handleToggle(row, nextValue)}
                  accessibilityLabel={formatGentleReminderToggleAccessibilityLabel(
                    row.label
                  )}
                  labelledBy={labelId}
                  describedBy={descriptionId}
                />
              </View>
            </View>
          );
        })}
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  header: {
    gap: 2,
  },
  heading: {
    fontFamily: fontFamilies.bold,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    padding: 0,
    borderRadius: GENTLE_REMINDERS_CARD_RADIUS,
    overflow: 'hidden',
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sectionGap,
    paddingHorizontal: spacing.cardPadding,
    paddingVertical: 12,
  },
  rowCopy: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    gap: 2,
  },
  rowTitle: {
    fontFamily: fontFamilies.bold,
  },
  rowDescription: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamilies.regular,
  },
  divider: {
    height: 1,
    width: '100%',
  },
});

export default GentleRemindersSection;
