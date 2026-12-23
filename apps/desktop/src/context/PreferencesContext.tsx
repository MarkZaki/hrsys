import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from '@mui/stylis-plugin-rtl';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import i18n from '../i18n';

export type Language = 'en' | 'ar' | 'fr';
export type ThemeMode = 'light' | 'dark';

interface Preferences {
  language: Language;
  mode: ThemeMode;
  direction: 'ltr' | 'rtl';
  digitMode: 'locale' | 'western';
  setDigitMode: (mode: 'locale' | 'western') => void;
  setLanguage: (language: Language) => void;
  toggleMode: () => void;
}

const PreferencesContext = createContext<Preferences | undefined>(undefined);

export const PreferencesProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(
    (localStorage.getItem('hr-language') as Language) || 'en',
  );
  const [mode, setMode] = useState<ThemeMode>(
    (localStorage.getItem('hr-theme') as ThemeMode) || 'light',
  );
  const [digitMode, setDigitModeState] = useState<'locale' | 'western'>((localStorage.getItem('hr-digits') as 'locale' | 'western') || 'locale');
  const direction = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    void i18n.changeLanguage(language);
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.body.dir = direction;
    localStorage.setItem('hr-language', language);
  }, [language, direction]);

  useEffect(() => {
    localStorage.setItem('hr-theme', mode);
  }, [mode]);

  useEffect(() => { localStorage.setItem('hr-digits', digitMode); }, [digitMode]);

  const cache = useMemo(() => createCache({
    key: direction === 'rtl' ? 'mui-rtl' : 'mui',
    stylisPlugins: direction === 'rtl' ? [prefixer, rtlPlugin] : undefined,
  }), [direction]);

  const theme = useMemo(() => createTheme({
    direction,
    digitMode,
    setDigitMode: (next) => { localStorage.setItem('hr-digits', next); setDigitModeState(next); },
    palette: {
      mode,
      primary: { main: mode === 'light' ? '#126b5b' : '#65c5ae', contrastText: '#fff' },
      secondary: { main: mode === 'light' ? '#d38a58' : '#e3a879' },
      background: mode === 'light'
        ? { default: '#f5f7f8', paper: '#ffffff' }
        : { default: '#101718', paper: '#172121' },
      divider: mode === 'light' ? '#e5e9e9' : '#2b3838',
      text: mode === 'light'
        ? { primary: '#172422', secondary: '#687572' }
        : { primary: '#edf4f1', secondary: '#a6b7b2' },
    },
    shape: { borderRadius: 14 },
    typography: {
      fontFamily: 'Inter, "Segoe UI", "Noto Sans Arabic", Tahoma, sans-serif',
      h4: { fontWeight: 750, letterSpacing: '-0.035em' },
      h5: { fontWeight: 700, letterSpacing: '-0.025em' },
      h6: { fontWeight: 700 },
      button: { fontWeight: 650, textTransform: 'none' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: { minWidth: 320, minHeight: '100vh', transition: 'background-color .2s ease' },
          '::selection': { backgroundColor: mode === 'light' ? '#c6e7df' : '#245d50' },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: { styleOverrides: { root: { border: `1px solid ${mode === 'light' ? '#e8edeb' : '#293735'}`, borderRadius: 14, boxShadow: '0 8px 28px rgba(20, 42, 37, .035)' } } },
      MuiTableCell: { styleOverrides: { root: { paddingBlock: 12, paddingInline: 16, verticalAlign: 'middle' }, sizeSmall: { paddingBlock: 8 } } },
      MuiButton: { styleOverrides: { root: { borderRadius: 10, minHeight: 40 } } },
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 10 } } },
    },
  }), [direction, mode]);

  const value = useMemo<Preferences>(() => ({
    language,
    mode,
    direction,
    setLanguage: (next) => setLanguageState(next),
    toggleMode: () => setMode((current) => current === 'light' ? 'dark' : 'light'),
  }), [direction, digitMode, language, mode]);

  return (
    <PreferencesContext.Provider value={value}>
      <CacheProvider value={cache}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </ThemeProvider>
      </CacheProvider>
    </PreferencesContext.Provider>
  );
};

export const usePreferences = (): Preferences => {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('usePreferences must be used inside PreferencesProvider');
  return context;
};
