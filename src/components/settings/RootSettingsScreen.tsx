import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  APPEARANCE_TITLE,
  EQUIPMENT_ROW_TITLE,
  FEEDBACK_OPTIONS,
  FEEDBACK_TITLE,
  SAVED_LOCALLY_CAPTION,
  SETTINGS_TITLE,
  THEME_OPTIONS,
  formatEquipmentSummary,
} from '../../copy/settingsCopy';
import { applyFeedbackPreference } from '../../store/feedbackPreferences';
import { useSettingsStore } from '../../store/settingsStore';
import { isResetLocalDataEnabled } from '../../config/featureFlags';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies, spacing } from '../../theme/tokens';
import { AppText, ScreenContainer, SurfaceCard } from '../ui';
import { GentleRemindersSection } from './GentleRemindersSection';
import { ResetLocalDataSection } from './ResetLocalDataSection';
import { SegmentedControl } from './SegmentedControl';
import { SettingsChevron } from './SettingsChevron';
import { SettingsTopBar } from './SettingsTopBar';

export interface RootSettingsScreenProps {
  onBack?: () => void;
  onOpenEquipment?: () => void;
  /**
   * Optional post-reset hook for testability / route navigation. Called after
   * Reset local data completes and the confirmation sheet closes.
   */
  onResetComplete?: () => void;
}

export function RootSettingsScreen({
  onBack,
  onOpenEquipment,
  onResetComplete,
}: RootSettingsScreenProps) {
  const { colors, preference, setPreference } = useTheme();
  const feedback = useSettingsStore((state) => state.feedback);
  const equipment = useSettingsStore((state) => state.equipment);
  const equipmentSummary = formatEquipmentSummary(equipment);
  const resetLocalDataEnabled = isResetLocalDataEnabled();

  return (
    <ScreenContainer testID="settings-screen">
      <View style={styles.body}>
        <SettingsTopBar title={SETTINGS_TITLE} onBack={onBack} />

        <SurfaceCard testID="settings-appearance-card">
          <View style={styles.cardStack}>
            <AppText variant="body-lg" style={styles.sectionTitle}>
              {APPEARANCE_TITLE}
            </AppText>
            <SegmentedControl
              options={THEME_OPTIONS}
              value={preference}
              onChange={setPreference}
              testIDPrefix="theme-option"
            />
          </View>
        </SurfaceCard>

        <SurfaceCard testID="settings-feedback-card">
          <View style={styles.cardStack}>
            <AppText variant="body-lg" style={styles.sectionTitle}>
              {FEEDBACK_TITLE}
            </AppText>
            <SegmentedControl
              options={FEEDBACK_OPTIONS}
              value={feedback}
              onChange={applyFeedbackPreference}
              testIDPrefix="feedback-option"
            />
          </View>
        </SurfaceCard>

        <SurfaceCard testID="settings-equipment-card">
          <Pressable
            testID="settings-equipment-row"
            accessibilityRole="button"
            onPress={onOpenEquipment}
            style={({ pressed }) => [
              styles.equipmentRow,
              { opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <View style={styles.equipmentCopy}>
              <AppText variant="body-lg" style={styles.sectionTitle}>
                {EQUIPMENT_ROW_TITLE}
              </AppText>
              <AppText
                variant="body-sm"
                color="muted"
                numberOfLines={1}
              >
                {equipmentSummary}
              </AppText>
            </View>
            <SettingsChevron
              direction="right"
              color={colors.inkMuted}
              size={20}
            />
          </Pressable>
        </SurfaceCard>

        <GentleRemindersSection />

        {resetLocalDataEnabled ? (
          <ResetLocalDataSection onResetComplete={onResetComplete} />
        ) : null}

        <View style={styles.spacer} />
        <AppText
          testID="settings-saved-caption"
          variant="caption"
          color="muted"
          style={styles.caption}
        >
          {SAVED_LOCALLY_CAPTION}
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  body: {
    flexGrow: 1,
    gap: spacing.sectionGap,
  },
  cardStack: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: fontFamilies.bold,
  },
  equipmentRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  equipmentCopy: {
    flex: 1,
    gap: 2,
  },
  spacer: {
    flexGrow: 1,
    minHeight: spacing.sectionGap,
  },
  caption: {
    textAlign: 'center',
  },
});

export default RootSettingsScreen;
