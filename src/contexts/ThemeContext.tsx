import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { BandLevel, NavSide, ThemeMode } from '../types';
import {
  loadBandLevel,
  loadNavSide,
  loadTheme,
  saveBandLevel,
  saveNavSide,
  saveTheme,
} from '../services/storage';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  navSide: NavSide;
  setNavSide: (side: NavSide) => void;
  bandLevel: BandLevel;
  setBandLevel: (band: BandLevel) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => loadTheme());
  const [navSide, setNavSideState] = useState<NavSide>(() => loadNavSide());
  const [bandLevel, setBandLevelState] = useState<BandLevel>(() => loadBandLevel());

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    saveTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next === 'dark' ? 'dark' : 'light');
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setNavSide = useCallback((side: NavSide) => {
    const normalized: NavSide = side === 'left' ? 'left' : 'right';
    setNavSideState(normalized);
    saveNavSide(normalized);
  }, []);

  const setBandLevel = useCallback((band: BandLevel) => {
    const normalized: BandLevel = band === '5.5-6.0' ? '5.5-6.0' : '7.0-7.5';
    setBandLevelState(normalized);
    saveBandLevel(normalized);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
        navSide,
        setNavSide,
        bandLevel,
        setBandLevel,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
