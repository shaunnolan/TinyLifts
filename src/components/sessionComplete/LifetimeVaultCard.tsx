import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import {
  formatLocalizedNumber,
  formatWeightKgLabel,
} from '../../copy/format';
import { SESSION_COMPLETE_COPY } from '../../copy/sessionCompleteCopy';
import { useTheme } from '../../theme/ThemeProvider';
import {
  fontFamilies,
  radii,
  spacing,
} from '../../theme/tokens';
import { AppText } from '../ui';

export interface LifetimeVaultCardProps {
  lifetimeBankKg: number;
  sessionsBanked: number;
  testID?: string;
}

/**
 * Separate "Lifetime vault" card: hollow padlock header above a 50/50 split
 * showing cumulative volume moved and sessions banked.
 */
export function LifetimeVaultCard({
  lifetimeBankKg,
  sessionsBanked,
  testID = 'lifetime-vault-card',
}: LifetimeVaultCardProps) {
  const { mode, colors } = useTheme();
  const dividerColor = mode === 'light' ? '#E2E8F0' : colors.border;
  const sessionsLabel =
    sessionsBanked === 1
      ? SESSION_COMPLETE_COPY.sessionSingular
      : SESSION_COMPLETE_COPY.sessionPlural;

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Svg
          testID="lifetime-vault-icon"
          width={14}
          height={16}
          viewBox="0 0 14 16"
          fill="none"
          stroke={colors.inkSecondary}
          strokeWidth={1.5}
        >
          <Path
            testID="lifetime-vault-icon-shackle"
            d="M 4 7 V 4.5 a 3 3 0 0 1 6 0 V 7"
            fill="none"
            stroke={colors.inkSecondary}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <Rect
            testID="lifetime-vault-icon-body"
            x={1}
            y={7}
            width={12}
            height={8}
            rx={2}
            fill="none"
            stroke={colors.inkSecondary}
            strokeWidth={1.5}
          />
          <Circle
            testID="lifetime-vault-icon-keyhole"
            cx={7}
            cy={11}
            r={1.1}
            fill="none"
            stroke={colors.inkSecondary}
            strokeWidth={1.5}
          />
        </Svg>
        <AppText
          testID="lifetime-vault-title"
          variant="body-md"
          color="primary"
          style={styles.title}
        >
          {SESSION_COMPLETE_COPY.lifetimeVaultTitle}
        </AppText>
      </View>

      <View style={styles.columnsRow}>
        <View testID="hero-lifetime-column" style={styles.column}>
          <AppText
            testID="hero-lifetime-total"
            variant="h2"
            color="primary"
            tabular
            style={styles.statValue}
          >
            {formatWeightKgLabel(lifetimeBankKg)}
          </AppText>
          <AppText
            testID="lifetime-total-label"
            variant="body-sm"
            color="secondary"
            style={styles.statLabel}
          >
            {SESSION_COMPLETE_COPY.totalVolumeLabel}
          </AppText>
        </View>

        <View
          testID="lifetime-vault-divider"
          style={[styles.divider, { backgroundColor: dividerColor }]}
        />

        <View testID="lifetime-sessions-column" style={styles.column}>
          <AppText
            testID="lifetime-sessions-count"
            variant="h2"
            color="primary"
            tabular
            style={styles.statValue}
          >
            {formatLocalizedNumber(sessionsBanked)}
          </AppText>
          <AppText
            testID="lifetime-sessions-label"
            variant="body-sm"
            color="secondary"
            style={styles.statLabel}
          >
            {sessionsLabel}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: spacing.sectionGap,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  columnsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sectionGap,
  },
  column: {
    flex: 1,
    gap: 2,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    alignSelf: 'stretch',
  },
  statValue: {
    fontSize: 24,
    lineHeight: 29,
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
