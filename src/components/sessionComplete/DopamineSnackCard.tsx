import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { radii, spacing } from '../../theme/tokens';
import { AppText } from '../ui';

export interface DopamineSnackCardProps {
  snack: string;
}

export function DopamineSnackCard({ snack }: DopamineSnackCardProps) {
  const { colors, mode } = useTheme();
  const backgroundColor = mode === 'light' ? '#F0FDF4' : colors.selectedTint;
  const borderColor = mode === 'light' ? '#BBF7D0' : colors.selectedBorder;
  const quoteColor = mode === 'light' ? '#065F46' : '#D1FAE5';

  return (
    <View
      testID="dopamine-snack-card"
      style={[styles.card, { backgroundColor, borderColor }]}
    >
      <AppText variant="caption" color="secondary">
        💡 Dopamine snack
      </AppText>
      <AppText
        testID="dopamine-snack-text"
        variant="body-md"
        style={{ color: quoteColor }}
      >
        {snack}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: 6,
  },
});
