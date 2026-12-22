import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  BATTERY_META,
  BATTERY_ORDER,
  BatteryLevel,
} from '../program/programEngine';
import { formatBatteryOptionAccessibilityLabel } from '../copy/format';
import { CHECKMARK } from '../copy/launchCopy';
import { useTheme } from '../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
  touchTargets,
  typography,
} from '../theme/tokens';
import { AppText } from './ui';

function BatteryCellIcon({
  filled,
  color,
  emptyColor,
}: {
  filled: number;
  color: string;
  emptyColor: string;
}) {
  return (
    <View
      style={styles.batteryIcon}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.batteryShell, { borderColor: color }]}>
        {[1, 2, 3, 4].map((segment) => (
          <View
            key={segment}
            style={[
              styles.batterySegment,
              { backgroundColor: segment <= filled ? color : emptyColor },
            ]}
          />
        ))}
      </View>
      <View style={[styles.batteryNub, { backgroundColor: color }]} />
    </View>
  );
}

export function BatterySelector({
  value,
  onChange,
  compact = false,
  showDetail = true,
}: {
  value: BatteryLevel;
  onChange: (level: BatteryLevel) => void;
  compact?: boolean;
  showDetail?: boolean;
}) {
  const { colors } = useTheme();
  const activeMeta = BATTERY_META[value];

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {BATTERY_ORDER.map((level) => {
          const meta = BATTERY_META[level];
          const selected = level === value;
          const iconColor = selected ? colors.selectedBorder : colors.inkMuted;

          return (
            <Pressable
              key={level}
              testID={`battery-option-${level}`}
              accessibilityRole="button"
              accessibilityLabel={formatBatteryOptionAccessibilityLabel(meta)}
              accessibilityState={{ selected }}
              onPress={() => onChange(level)}
              style={({ pressed }) => [
                styles.option,
                compact && styles.optionCompact,
                {
                  backgroundColor: selected
                    ? colors.selectedTint
                    : colors.card,
                  borderColor: selected
                    ? colors.selectedBorder
                    : colors.border,
                  borderWidth: selected ? 1.5 : 1,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={styles.optionTop}>
                <BatteryCellIcon
                  filled={meta.segments}
                  color={iconColor}
                  emptyColor={colors.border}
                />
                {selected ? (
                  <View
                    testID={`battery-check-${level}`}
                    style={[
                      styles.checkBadge,
                      { backgroundColor: colors.selectedBorder },
                    ]}
                  >
                    <AppText variant="caption" color="onAccent">
                      {CHECKMARK}
                    </AppText>
                  </View>
                ) : (
                  <View style={styles.checkSpacer} />
                )}
              </View>

              <AppText
                variant="body-sm"
                color={selected ? 'primary' : 'secondary'}
                style={selected ? styles.selectedLabel : undefined}
                numberOfLines={1}
              >
                {meta.label}
              </AppText>
              <AppText
                variant="caption"
                color={selected ? 'secondary' : 'muted'}
                tabular
                numberOfLines={1}
              >
                {meta.caption}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {showDetail ? (
        <View
          testID="battery-detail-strip"
          style={[
            styles.detailStrip,
            {
              backgroundColor: colors.selectedTint,
              borderColor: colors.selectedBorder,
            },
          ]}
        >
          <AppText variant="body-sm" color="accent" style={styles.detailCheck}>
            {CHECKMARK}
          </AppText>
          <AppText variant="body-sm" color="primary" style={styles.detailText}>
            {activeMeta.detail}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sectionGap,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  option: {
    flex: 1,
    minHeight: touchTargets.min,
    borderRadius: radii.card,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 4,
  },
  optionCompact: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  optionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 16,
    marginBottom: 2,
  },
  batteryIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  batteryShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderWidth: 1.5,
    borderRadius: 3,
    padding: 2,
    height: 16,
  },
  batterySegment: {
    width: 5,
    height: 8,
    borderRadius: 1,
  },
  batteryNub: {
    width: 2,
    height: 6,
    borderTopRightRadius: 1,
    borderBottomRightRadius: 1,
  },
  checkBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSpacer: {
    width: 16,
    height: 16,
  },
  selectedLabel: {
    fontFamily: fontFamilies.bold,
  },
  detailStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: typography['body-sm'].lineHeight + 20,
  },
  detailCheck: {
    fontFamily: fontFamilies.bold,
  },
  detailText: {
    flex: 1,
  },
});
