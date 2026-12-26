import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import {
  radii,
  spacing,
  touchTargets,
  typography,
  TypographyVariant,
} from '../theme/tokens';

export function ScreenContainer({
  children,
  footer,
  testID,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  testID?: string;
}) {
  const { colors } = useTheme();

  return (
    <SafeAreaView
      testID={testID}
      style={[styles.safeArea, { backgroundColor: colors.canvas }]}
    >
      <ScrollView
        testID={testID ? `${testID}-scroll` : undefined}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export type TextColorRole = 'primary' | 'secondary' | 'muted' | 'accent' | 'onAccent';

interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: TextColorRole;
  tabular?: boolean;
}

export function AppText({
  variant = 'body-md',
  color = 'primary',
  tabular = false,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  const token = typography[variant];

  const colorMap: Record<TextColorRole, string> = {
    primary: colors.inkPrimary,
    secondary: colors.inkSecondary,
    muted: colors.inkMuted,
    accent: colors.accentPrimary,
    onAccent: colors.inkOnAccent,
  };

  const textStyle: TextStyle = {
    fontFamily: token.fontFamily,
    fontSize: token.fontSize,
    lineHeight: token.lineHeight,
    letterSpacing: token.letterSpacing,
    color: colorMap[color],
    // React Native's processFontVariant assumes a string/array and crashes on
    // null or undefined, so only add the key when tabular numerals are needed.
    ...(tabular
      ? { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] }
      : {}),
  };

  return (
    <Text style={[textStyle, style]} {...rest}>
      {children}
    </Text>
  );
}

export function SurfaceCard({
  children,
  selected = false,
  compact = false,
  style,
  testID,
}: {
  children: React.ReactNode;
  selected?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors } = useTheme();

  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: selected ? colors.selectedTint : colors.card,
          borderColor: selected ? colors.selectedBorder : colors.border,
          borderWidth: selected ? 1.5 : 1,
          borderRadius: radii.card,
          padding: compact ? spacing.cardPaddingCompact : spacing.cardPadding,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  testID,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      cancelable={false}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        {
          backgroundColor: colors.accentPrimary,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <AppText variant="body-lg" color="onAccent">
        {label}
      </AppText>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  testID,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      cancelable={false}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <AppText variant="body-lg" color="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

export function QuietButton({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      cancelable={false}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quietButton,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <AppText variant="body-md" color="secondary">
        {label}
      </AppText>
    </Pressable>
  );
}

export const STATUS_PILL_COLORS = {
  light: {
    passive: { backgroundColor: '#F1F5F9', color: '#475569' },
    work: { backgroundColor: '#ECFDF5', color: '#047857' },
  },
  dark: {
    passive: { backgroundColor: '#1E2630', color: '#CBD5E1' },
    work: { backgroundColor: '#0D2820', color: '#34D399' },
  },
} as const;

export type StatusPillTone = 'neutral' | 'warmup' | 'work';

export function StatusPill({
  label,
  accent = false,
  tone,
  testID,
}: {
  label: string;
  accent?: boolean;
  tone?: StatusPillTone;
  testID?: string;
}) {
  const { mode } = useTheme();
  const resolvedTone = tone ?? (accent ? 'work' : 'neutral');
  const pillColors =
    resolvedTone === 'work'
      ? STATUS_PILL_COLORS[mode].work
      : STATUS_PILL_COLORS[mode].passive;

  return (
    <View
      testID={testID}
      style={[
        styles.statusPill,
        {
          backgroundColor: pillColors.backgroundColor,
        },
      ]}
    >
      <AppText
        variant="body-sm"
        tabular
        style={{ color: pillColors.color }}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: spacing.outerMargin,
    gap: spacing.sectionGap,
  },
  footer: {
    paddingHorizontal: spacing.outerMargin,
    paddingTop: spacing.sectionGap,
    paddingBottom: spacing.outerMargin,
  },
  primaryButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButton: {
    width: '100%',
    minHeight: touchTargets.primaryButton,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  quietButton: {
    minHeight: touchTargets.primaryButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  statusPill: {
    alignSelf: 'flex-start',
    borderRadius: 9999,
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
});
