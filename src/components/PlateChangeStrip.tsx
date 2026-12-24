import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import { formatPlateChangeAccessibilityLabel } from '../copy/format';
import {
  formatWeightKg,
  getPlateChange,
  roundPlateWeight,
} from '../solver/plateSolver';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamilies } from '../theme/tokens';
import { AppText } from './ui';

export const PLATE_CHANGE_COLORS = {
  light: {
    removeStrip: '#FEF3C7',
    removeLabel: '#92400E',
    removeChipFill: '#FFFFFF',
    removeChipBorder: '#F59E0B',
    removeChipText: '#92400E',
    clearBarStrip: '#FEF3C7',
    clearBarLabel: '#92400E',
    addStrip: '#ECFDF5',
    addLabel: '#047857',
    addChipFill: '#FFFFFF',
    addChipBorder: '#10B981',
    addChipText: '#047857',
  },
  dark: {
    removeStrip: '#2D2212',
    removeLabel: '#FCD34D',
    removeChipFill: '#1C160C',
    removeChipBorder: '#D97706',
    removeChipText: '#FCD34D',
    clearBarStrip: '#2D2212',
    clearBarLabel: '#FCD34D',
    addStrip: '#0D2820',
    addLabel: '#34D399',
    addChipFill: '#0B1F19',
    addChipBorder: '#10B981',
    addChipText: '#34D399',
  },
} as const;

export interface PlateChangeStripProps {
  previousPlatesPerSide: readonly number[];
  nextPlatesPerSide: readonly number[];
  testID?: string;
}

function isDecimalPlate(plateKg: number): boolean {
  const rounded = roundPlateWeight(plateKg);
  return Math.abs(rounded - Math.round(rounded)) > 1e-9;
}

function PlateClearBarRow() {
  const { mode } = useTheme();
  const palette = PLATE_CHANGE_COLORS[mode];

  return (
    <View
      testID="plate-change-clear-bar"
      style={[styles.strip, { backgroundColor: palette.clearBarStrip }]}
    >
      <AppText style={[styles.clearBarLabel, { color: palette.clearBarLabel }]}>
        {PLATE_CHANGE_COPY.clearBar}
      </AppText>
    </View>
  );
}

function PlateChangeRow({
  kind,
  plates,
}: {
  kind: 'remove' | 'add';
  plates: readonly number[];
}) {
  const { mode } = useTheme();
  const palette = PLATE_CHANGE_COLORS[mode];
  const isRemove = kind === 'remove';
  const stripBackground = isRemove
    ? palette.removeStrip
    : palette.addStrip;
  const labelColor = isRemove ? palette.removeLabel : palette.addLabel;
  const chipFill = isRemove ? palette.removeChipFill : palette.addChipFill;
  const chipBorder = isRemove
    ? palette.removeChipBorder
    : palette.addChipBorder;
  const chipText = isRemove ? palette.removeChipText : palette.addChipText;

  return (
    <View
      testID={`plate-change-${kind}`}
      style={[styles.strip, { backgroundColor: stripBackground }]}
    >
      <AppText style={[styles.stripLabel, { color: labelColor }]}>
        {isRemove ? PLATE_CHANGE_COPY.remove : PLATE_CHANGE_COPY.add}
      </AppText>
      <View testID={`plate-change-${kind}-chips`} style={styles.chipRow}>
        {plates.map((plateKg, index) => (
          <View
            key={`${kind}-${index}-${plateKg}`}
            testID={`plate-change-${kind}-token-${index}`}
            style={[
              styles.chip,
              {
                backgroundColor: chipFill,
                borderColor: chipBorder,
              },
            ]}
          >
            <AppText
              variant="body-sm"
              tabular
              style={[
                styles.chipText,
                isDecimalPlate(plateKg)
                  ? styles.chipTextDecimal
                  : styles.chipTextInteger,
                { color: chipText },
              ]}
            >
              {formatWeightKg(plateKg)}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

export function PlateChangeStrip({
  previousPlatesPerSide,
  nextPlatesPerSide,
  testID = 'plate-change-strip',
}: PlateChangeStripProps) {
  const { colors } = useTheme();
  const change = getPlateChange(
    previousPlatesPerSide,
    nextPlatesPerSide
  );
  const hasRemove = change.remove.length > 0;
  const hasAdd = change.add.length > 0;
  const accessibilityLabel = formatPlateChangeAccessibilityLabel(change);
  const ariaLabelProps = {
    'aria-label': accessibilityLabel,
  } as unknown as ViewProps;

  return (
    <View
      {...ariaLabelProps}
      testID={testID}
      accessible
      accessibilityLabel={accessibilityLabel}
      style={styles.container}
    >
      {change.clearBar ? (
        <>
          <PlateClearBarRow />
          {hasAdd ? (
            <View style={styles.clearBarAddSection}>
              <AppText
                testID="plate-change-each-side"
                variant="body-sm"
                color="secondary"
                style={styles.eachSide}
              >
                {PLATE_CHANGE_COPY.eachSide}
              </AppText>
              <PlateChangeRow kind="add" plates={change.add} />
            </View>
          ) : null}
        </>
      ) : !hasRemove && !hasAdd ? (
        <AppText
          testID="plate-change-none"
          variant="body-sm"
          color="secondary"
          style={[styles.noChange, { color: colors.inkSecondary }]}
        >
          {PLATE_CHANGE_COPY.noChange}
        </AppText>
      ) : (
        <>
          <AppText
            testID="plate-change-each-side"
            variant="body-sm"
            color="secondary"
            style={styles.eachSide}
          >
            {PLATE_CHANGE_COPY.eachSide}
          </AppText>
          <View style={styles.strips}>
            {hasRemove ? (
              <PlateChangeRow kind="remove" plates={change.remove} />
            ) : null}
            {hasAdd ? (
              <PlateChangeRow kind="add" plates={change.add} />
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'flex-start',
  },
  eachSide: {
    marginBottom: 6,
    textAlign: 'left',
  },
  strips: {
    width: '100%',
    gap: 6,
  },
  clearBarAddSection: {
    width: '100%',
    marginTop: 6,
  },
  strip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 8,
    borderRadius: 10,
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  stripLabel: {
    width: 78,
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  clearBarLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'left',
  },
  chipRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  chip: {
    width: 30,
    height: 30,
    borderRadius: 9999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chipText: {
    fontFamily: fontFamilies.bold,
    textAlign: 'center',
  },
  chipTextInteger: {
    fontSize: 12,
    lineHeight: 12,
    letterSpacing: 0,
  },
  chipTextDecimal: {
    fontSize: 10.5,
    lineHeight: 10.5,
    letterSpacing: -0.2,
  },
  noChange: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'left',
  },
});
