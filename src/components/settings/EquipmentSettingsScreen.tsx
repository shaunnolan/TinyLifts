import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
  type TextStyle,
} from 'react-native';
import {
  AVAILABLE_PLATES_HELPER,
  AVAILABLE_PLATES_TITLE,
  BAR_WEIGHT_OPTIONS,
  BAR_WEIGHT_TITLE,
  CUSTOM_WEIGHT_INPUT_ACCESSIBILITY_LABEL,
  CUSTOM_WEIGHT_LABEL,
  CUSTOM_WEIGHT_SUFFIX,
  CUSTOM_WEIGHT_VALIDATION_NOTE,
  ENVIRONMENT_OPTIONS,
  EQUIPMENT_ENVIRONMENT_TITLE,
  EQUIPMENT_TITLE,
  MAX_BAR_LOAD_TITLE,
  PAIRS_TITLE,
  formatMaxBarLoadKg,
  formatPairStepperCountAccessibilityLabel,
  formatPairStepperDecreaseAccessibilityLabel,
  formatPairStepperIncreaseAccessibilityLabel,
  formatPlateTileLabel,
} from '../../copy/settingsCopy';
import {
  MAX_HOME_PLATE_PAIRS,
  PLATE_SIZES_KG,
  computeHomeMaxLoadKg,
  formatCustomBarWeightDraft,
  parseCustomBarWeightKg,
  type BarWeightPreset,
} from '../../settings/settings';
import { useSettingsStore } from '../../store/settingsStore';
import { useTheme } from '../../theme/ThemeProvider';
import { fontFamilies, radii, spacing } from '../../theme/tokens';
import { AppText, ScreenContainer, SurfaceCard } from '../ui';
import { PlateTile } from './PlateTile';
import { SegmentedControl } from './SegmentedControl';
import { SettingsTopBar } from './SettingsTopBar';

const HAIRLINE_COLORS = {
  light: '#E2E8F0',
  dark: '#26303B',
} as const;

const BAR_WEIGHT_COMPACT_BREAKPOINT = 360;

export interface EquipmentSettingsScreenProps {
  onBack?: () => void;
}

export function EquipmentSettingsScreen({
  onBack,
}: EquipmentSettingsScreenProps) {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const equipment = useSettingsStore((state) => state.equipment);
  const setEnvironment = useSettingsStore((state) => state.setEnvironment);
  const setBarWeightPreset = useSettingsStore(
    (state) => state.setBarWeightPreset
  );
  const setCustomBarWeightKg = useSettingsStore(
    (state) => state.setCustomBarWeightKg
  );
  const toggleCommercialPlate = useSettingsStore(
    (state) => state.toggleCommercialPlate
  );
  const setHomePlatePairs = useSettingsStore(
    (state) => state.setHomePlatePairs
  );

  const [draft, setDraft] = useState(() =>
    formatCustomBarWeightDraft(equipment.customBarWeightKg)
  );
  const [errorVisible, setErrorVisible] = useState(false);
  const previousPresetRef = useRef(equipment.barWeightPreset);
  const compactBarWeights = width <= BAR_WEIGHT_COMPACT_BREAKPOINT;
  const dividerColor = HAIRLINE_COLORS[mode];
  const homeMaxLoadKg = computeHomeMaxLoadKg(
    equipment.barWeightKg,
    equipment.homePlatePairs
  );

  useEffect(() => {
    if (
      equipment.barWeightPreset === 'custom' &&
      previousPresetRef.current !== 'custom'
    ) {
      setDraft(formatCustomBarWeightDraft(equipment.customBarWeightKg));
      setErrorVisible(false);
    }
    previousPresetRef.current = equipment.barWeightPreset;
  }, [equipment.barWeightPreset, equipment.customBarWeightKg]);

  const handleSelectPreset = (preset: BarWeightPreset) => {
    if (preset === 'custom') {
      setDraft(formatCustomBarWeightDraft(equipment.customBarWeightKg));
      setErrorVisible(false);
    }
    setBarWeightPreset(preset);
  };

  const handleDraftChange = (text: string) => {
    setDraft(text);
    const parsed = parseCustomBarWeightKg(text);
    if (parsed !== null) {
      setErrorVisible(false);
      setCustomBarWeightKg(parsed);
    }
  };

  const handleDraftBlur = () => {
    setErrorVisible(parseCustomBarWeightKg(draft) === null);
  };

  return (
    <ScreenContainer testID="equipment-screen">
      <View style={styles.body}>
        <SettingsTopBar title={EQUIPMENT_TITLE} onBack={onBack} />

        <SurfaceCard testID="equipment-environment-card">
          <View style={styles.cardStack}>
            <AppText variant="body-lg" style={styles.sectionTitle}>
              {EQUIPMENT_ENVIRONMENT_TITLE}
            </AppText>
            <SegmentedControl
              options={ENVIRONMENT_OPTIONS}
              value={equipment.environment}
              onChange={setEnvironment}
              testIDPrefix="environment-option"
            />
          </View>
        </SurfaceCard>

        <SurfaceCard testID="equipment-bar-weight-card">
          <View style={styles.cardStack}>
            <AppText variant="body-lg" style={styles.sectionTitle}>
              {BAR_WEIGHT_TITLE}
            </AppText>
            <SegmentedControl
              options={BAR_WEIGHT_OPTIONS}
              value={equipment.barWeightPreset}
              onChange={handleSelectPreset}
              testIDPrefix="bar-weight-option"
              compact={compactBarWeights}
            />
            {equipment.barWeightPreset === 'custom' ? (
              <View style={styles.customSection}>
                <View style={styles.customRow}>
                  <AppText variant="body-md" color="muted">
                    {CUSTOM_WEIGHT_LABEL}
                  </AppText>
                  <View
                    style={[
                      styles.customInputWrapper,
                      {
                        backgroundColor: colors.surfaceTint,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <TextInput
                      testID="custom-bar-weight-input"
                      inputMode="decimal"
                      keyboardType="decimal-pad"
                      value={draft}
                      onChangeText={handleDraftChange}
                      onBlur={handleDraftBlur}
                      accessibilityLabel={
                        CUSTOM_WEIGHT_INPUT_ACCESSIBILITY_LABEL
                      }
                      style={[
                        styles.customInput,
                        { color: colors.inkPrimary },
                      ]}
                    />
                    <AppText
                      variant="body-md"
                      color="muted"
                      style={styles.customSuffix}
                    >
                      {CUSTOM_WEIGHT_SUFFIX}
                    </AppText>
                  </View>
                </View>
                {errorVisible ? (
                  <AppText
                    testID="custom-bar-weight-error"
                    variant="caption"
                    color="secondary"
                    style={styles.customError}
                  >
                    {CUSTOM_WEIGHT_VALIDATION_NOTE}
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </View>
        </SurfaceCard>

        <SurfaceCard testID="equipment-plates-card">
          {equipment.environment === 'commercial' ? (
            <View style={styles.cardStack}>
              <View style={styles.titleBlock}>
                <AppText variant="body-lg" style={styles.sectionTitle}>
                  {AVAILABLE_PLATES_TITLE}
                </AppText>
                <AppText variant="body-sm" color="muted">
                  {AVAILABLE_PLATES_HELPER}
                </AppText>
              </View>
              <View style={styles.plateGrid}>
                {PLATE_SIZES_KG.map((size) => (
                  <PlateTile
                    key={size}
                    sizeKg={size}
                    active={equipment.commercialPlates.includes(size)}
                    onPress={() => toggleCommercialPlate(size)}
                  />
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.cardStack}>
              <View style={styles.homeHeaderRow}>
                <AppText variant="body-lg" style={styles.sectionTitle}>
                  {AVAILABLE_PLATES_TITLE}
                </AppText>
                <AppText variant="body-sm" color="muted">
                  {PAIRS_TITLE}
                </AppText>
              </View>
              <View>
                {PLATE_SIZES_KG.map((size) => {
                  const count = equipment.homePlatePairs[size] ?? 0;
                  const minusDisabled = count <= 0;
                  const plusDisabled = count >= MAX_HOME_PLATE_PAIRS;
                  return (
                    <View key={size}>
                      <View style={styles.pairRow}>
                        <AppText variant="body-md" color="primary" tabular>
                          {formatPlateTileLabel(size)}
                        </AppText>
                        <View style={styles.stepper}>
                          <Pressable
                            testID={`home-pair-minus-${size}`}
                            accessibilityRole="button"
                            accessibilityLabel={formatPairStepperDecreaseAccessibilityLabel(
                              size
                            )}
                            accessibilityState={{
                              disabled: minusDisabled,
                            }}
                            disabled={minusDisabled}
                            onPress={() =>
                              setHomePlatePairs(size, count - 1)
                            }
                            style={({ pressed }) => [
                              styles.stepperButton,
                              {
                                backgroundColor: colors.surfaceTint,
                                opacity: minusDisabled
                                  ? 0.35
                                  : pressed
                                    ? 0.6
                                    : 1,
                              },
                            ]}
                          >
                            <AppText
                              variant="body-lg"
                              color={minusDisabled ? 'muted' : 'primary'}
                              style={styles.stepperGlyph}
                            >
                              −
                            </AppText>
                          </Pressable>
                          <AppText
                            testID={`home-pair-count-${size}`}
                            accessibilityLabel={formatPairStepperCountAccessibilityLabel(
                              size,
                              count
                            )}
                            variant="body-md"
                            color="primary"
                            tabular
                            style={styles.stepperCount}
                          >
                            {String(count)}
                          </AppText>
                          <Pressable
                            testID={`home-pair-plus-${size}`}
                            accessibilityRole="button"
                            accessibilityLabel={formatPairStepperIncreaseAccessibilityLabel(
                              size
                            )}
                            accessibilityState={{
                              disabled: plusDisabled,
                            }}
                            disabled={plusDisabled}
                            onPress={() =>
                              setHomePlatePairs(size, count + 1)
                            }
                            style={({ pressed }) => [
                              styles.stepperButton,
                              {
                                backgroundColor: colors.surfaceTint,
                                opacity: plusDisabled
                                  ? 0.35
                                  : pressed
                                    ? 0.6
                                    : 1,
                              },
                            ]}
                          >
                            <AppText
                              variant="body-lg"
                              color={plusDisabled ? 'muted' : 'primary'}
                              style={styles.stepperGlyph}
                            >
                              +
                            </AppText>
                          </Pressable>
                        </View>
                      </View>
                      <View
                        style={[
                          styles.divider,
                          { backgroundColor: dividerColor },
                        ]}
                      />
                    </View>
                  );
                })}
              </View>
              <View
                testID="home-max-load"
                style={[
                  styles.maxLoadStrip,
                  { backgroundColor: colors.selectionFill },
                ]}
              >
                <AppText variant="body-sm" color="secondary">
                  {MAX_BAR_LOAD_TITLE}
                </AppText>
                <AppText
                  testID="home-max-load-value"
                  variant="body-md"
                  tabular
                  style={[
                    styles.maxLoadValue,
                    { color: colors.selectionInk },
                  ]}
                >
                  {formatMaxBarLoadKg(homeMaxLoadKg)}
                </AppText>
              </View>
            </View>
          )}
        </SurfaceCard>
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
    gap: spacing.sectionGap,
  },
  sectionTitle: {
    fontFamily: fontFamilies.bold,
  },
  titleBlock: {
    gap: 2,
  },
  customSection: {
    gap: 6,
  },
  customRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  customInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    height: 40,
  },
  customInput: {
    minWidth: 44,
    paddingVertical: 0,
    paddingHorizontal: 0,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 18,
    textAlign: 'right',
    fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
  },
  customSuffix: {
    marginLeft: 4,
    fontFamily: fontFamilies.medium,
  },
  customError: {
    textAlign: 'right',
  },
  plateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  homeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pairRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepperButton: {
    width: 32,
    height: 32,
    minWidth: 32,
    minHeight: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperGlyph: {
    fontSize: 18,
    lineHeight: 20,
    fontFamily: fontFamilies.semibold,
    textAlign: 'center',
  },
  stepperCount: {
    minWidth: 24,
    textAlign: 'center',
    fontFamily: fontFamilies.bold,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  maxLoadStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  maxLoadValue: {
    fontFamily: fontFamilies.bold,
  },
});

export default EquipmentSettingsScreen;
