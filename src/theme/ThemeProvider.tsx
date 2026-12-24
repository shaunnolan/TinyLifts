import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import type { ThemeSetting } from '../settings/settings';
import { useSettingsStore } from '../store/settingsStore';
import { ColorPalette, darkPalette, lightPalette, ThemeMode } from './tokens';

export type ThemePreference = ThemeSetting;

interface ThemeContextValue {
  mode: ThemeMode;
  preference: ThemePreference;
  colors: ColorPalette;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'dark',
  preference: 'system',
  colors: darkPalette,
  setPreference: () => undefined,
});

export function ThemeProvider({
  children,
  initialPreference,
}: {
  children: React.ReactNode;
  initialPreference?: ThemePreference;
}) {
  const systemScheme = useColorScheme();
  const storedPreference = useSettingsStore((state) => state.theme);
  const setStoredPreference = useSettingsStore((state) => state.setTheme);
  const [overridePreference, setOverridePreference] = useState<
    ThemePreference | undefined
  >(initialPreference);
  const hasOverride = initialPreference !== undefined;
  const preference: ThemePreference = hasOverride
    ? overridePreference ?? initialPreference
    : storedPreference;

  const setPreference = useCallback(
    (pref: ThemePreference) => {
      if (hasOverride) {
        setOverridePreference(pref);
      }
      setStoredPreference(pref);
    },
    [hasOverride, setStoredPreference]
  );

  const mode: ThemeMode =
    preference === 'system'
      ? systemScheme === 'light'
        ? 'light'
        : 'dark'
      : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      preference,
      colors: mode === 'light' ? lightPalette : darkPalette,
      setPreference,
    }),
    [mode, preference, setPreference]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
