import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';

import { darkPalette, lightPalette, type Palette } from '@/constants/palette';

export type ThemeName = 'light' | 'dark';

const STORAGE_KEY = 'baatein-theme';

type ThemeContextValue = {
  theme: ThemeName;
  isDark: boolean;
  colors: Palette;
  setTheme: (theme: ThemeName) => void;
  /** false until the saved choice has been read from storage */
  isThemeReady: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>('light');
  const [isThemeReady, setIsThemeReady] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (active && (saved === 'light' || saved === 'dark')) {
          setThemeState(saved);
        }
      } catch {
        // storage unavailable: stay on light
      } finally {
        if (active) setIsThemeReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Keep native UI (keyboard, system dialogs) in step with the chosen theme.
  useEffect(() => {
    if (isThemeReady) {
      Appearance.setColorScheme(theme);
    }
  }, [theme, isThemeReady]);

  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      colors: theme === 'dark' ? darkPalette : lightPalette,
      setTheme,
      isThemeReady,
    }),
    [theme, setTheme, isThemeReady],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useAppTheme must be used inside ThemeProvider');
  }
  return context;
}
