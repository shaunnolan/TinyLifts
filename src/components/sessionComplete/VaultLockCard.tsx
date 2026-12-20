import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useTheme } from '../../theme/ThemeProvider';
import { radii, spacing } from '../../theme/tokens';
import { AppText } from '../ui';

export interface VaultLockCardProps {
  sessionLabel: string;
  details: string;
  setsCount: number;
  repsCount: number;
}

/**
 * "Vault Lock" deposit voucher. Slides/settles into place on mount unless the
 * user prefers reduced motion, then stamps itself into the lifetime ledger.
 */
export function VaultLockCard({
  sessionLabel,
  details,
  setsCount,
  repsCount,
}: VaultLockCardProps) {
  const { colors, mode } = useTheme();
  const reduceMotion = useReducedMotion();
  const deposit = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      deposit.stopAnimation();
      deposit.setValue(1);
      return;
    }
    const animation = Animated.timing(deposit, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [deposit, reduceMotion]);

  const translateY = deposit.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  const latchBackground = mode === 'light' ? '#ECFDF5' : colors.selectedTint;
  const stampColor = mode === 'light' ? '#059669' : colors.selectedBorder;

  return (
    <Animated.View
      testID="vault-lock-card"
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.selectedBorder,
          opacity: deposit.interpolate({
            inputRange: [0, 1],
            outputRange: [0.4, 1],
          }),
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={styles.latchRow}>
        <View
          testID="vault-latch"
          accessible
          accessibilityLabel="Vault lock engaged. Banked."
          style={[
            styles.latch,
            {
              backgroundColor: latchBackground,
              borderColor: colors.selectedBorder,
            },
          ]}
        >
          <View
            style={[
              styles.latchInner,
              {
                borderColor: colors.accentPrimary,
              },
            ]}
          >
            <AppText
              variant="caption"
              color="primary"
              style={styles.latchText}
            >
              VAULT LOCK ENGAGED
            </AppText>
            <AppText variant="caption" color="accent" style={styles.latchText}>
              ✓ BANKED
            </AppText>
          </View>
        </View>

        <View style={styles.latchCopy}>
          <AppText variant="body-sm" color="secondary">
            {`${setsCount} ${setsCount === 1 ? 'set' : 'sets'} • ${repsCount} reps logged`}
          </AppText>
          <AppText variant="caption" color="muted" tabular>
            Deposit voucher
          </AppText>
        </View>
      </View>

      <View style={styles.copyStack}>
        <AppText variant="h2">{sessionLabel}</AppText>
        <AppText variant="body-md" color="secondary" testID="vault-details">
          {details}
        </AppText>
      </View>

      <View
        style={[
          styles.stamp,
          {
            backgroundColor: colors.selectedTint,
            borderColor: colors.selectedBorder,
          },
        ]}
      >
        <AppText
          testID="vault-stamp"
          variant="body-sm"
          style={{ color: stampColor }}
        >
          Deposited into Lifetime Bank Ledger
        </AppText>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1.5,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: spacing.sectionGap,
  },
  latchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardPaddingCompact,
  },
  latch: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  latchInner: {
    flex: 1,
    alignSelf: 'stretch',
    borderRadius: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    gap: 1,
  },
  latchText: {
    textAlign: 'center',
  },
  latchCopy: {
    flex: 1,
    gap: 4,
  },
  copyStack: {
    gap: 6,
  },
  stamp: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
