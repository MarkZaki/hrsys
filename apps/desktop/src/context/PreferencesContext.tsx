import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from '@mui/stylis-plugin-rtl';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import i18n from '../i18n';
import { designTokens, layoutTokens } from '../design-tokens';

export type Language = 'en' | 'ar' | 'fr';
export type ThemeMode = 'light' | 'dark';

interface Preferences {
  language: Language;
  mode: ThemeMode;
  direction: 'ltr' | 'rtl';
  setLanguage: (language: Language) => void;
  toggleMode: () => void;
}

const PreferencesContext = createContext<Preferences | undefined>(undefined);

const spacingOnFourPixelGrid = (factor: number) => `${Math.round(factor * 2) * 4}px`;

export const PreferencesProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(
    (localStorage.getItem('hr-language') as Language) || 'en',
  );
  const [mode, setMode] = useState<ThemeMode>(
    (localStorage.getItem('hr-theme') as ThemeMode) || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );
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
    document.documentElement.dataset.theme = mode;
    const root = document.documentElement.style;
    const palette = designTokens[mode];
    Object.entries({ ...palette, ...layoutTokens }).forEach(([key, value]) => root.setProperty(`--tickin-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`, value));
  }, [mode]);

  const cache = useMemo(() => createCache({
    key: direction === 'rtl' ? 'mui-rtl' : 'mui',
    stylisPlugins: direction === 'rtl' ? [prefixer, rtlPlugin] : undefined,
  }), [direction]);

  const theme = useMemo(() => {
    const tokens = designTokens[mode];
    return createTheme({
    direction,
    spacing: spacingOnFourPixelGrid,
    palette: {
      mode,
      primary: { main: tokens.primary, contrastText: tokens.primaryContrast },
      secondary: { main: tokens.teal },
      success: { main: tokens.success }, warning: { main: tokens.warning }, error: { main: tokens.danger }, info: { main: tokens.info },
      background: { default: tokens.page, paper: tokens.surface },
      divider: tokens.border,
      text: { primary: tokens.text, secondary: tokens.muted },
    },
    shape: { borderRadius: Number.parseInt(layoutTokens.radiusLg, 10) },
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
          '::selection': { backgroundColor: `color-mix(in srgb, ${tokens.primary} 28%, transparent)` },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: { styleOverrides: { root: { border: `1px solid ${tokens.border}`, borderRadius: layoutTokens.radiusLg, boxShadow: tokens.shadow } } },
      MuiButton: { styleOverrides: {
        root: { borderRadius: layoutTokens.radiusMd, minHeight: layoutTokens.controlHeight, whiteSpace: 'nowrap', flexShrink: 0 },
        sizeSmall: { minHeight: layoutTokens.compactActionHeight, paddingInline: '12px' },
      } },
      MuiIconButton: { styleOverrides: {
        root: { minWidth: layoutTokens.controlHeight, minHeight: layoutTokens.controlHeight },
        sizeSmall: { minWidth: layoutTokens.compactActionHeight, minHeight: layoutTokens.compactActionHeight },
      } },
      MuiChip: { styleOverrides: { root: { borderRadius: layoutTokens.radiusPill, fontWeight: 600 } } },
      MuiTable: { styleOverrides: { root: { minWidth: '960px' } } },
      MuiTableCell: { styleOverrides: {
        head: { color: tokens.muted, fontWeight: 700, fontSize: 12, padding: '10px 16px' },
        body: { padding: '8px 16px' },
        root: { borderColor: tokens.border },
      } },
      MuiTableRow: { styleOverrides: { root: {
        height: layoutTokens.tableRowHeight,
        '&:hover': { backgroundColor: `color-mix(in srgb, ${tokens.primary} 5%, transparent)` },
        '&.MuiTableRow-head': { height: layoutTokens.tableHeadHeight },
      } } },
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
      MuiOutlinedInput: { styleOverrides: {
        root: { borderRadius: layoutTokens.radiusSm, minHeight: layoutTokens.controlHeight },
        input: { padding: '10px 12px', lineHeight: '20px' },
        multiline: { minHeight: 'auto' },
      } },
      MuiDialog: { styleOverrides: { paper: { maxHeight: 'calc(100dvh - 32px)', display: 'flex', flexDirection: 'column' } } },
      MuiDialogTitle: { styleOverrides: { root: { padding: '24px 24px 16px', flexShrink: 0 } } },
      MuiDialogContent: { styleOverrides: { root: { padding: '0 24px 20px', overflowY: 'auto', flex: '1 1 auto' } } },
      MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px 24px', gap: '12px', flexWrap: 'wrap', flexShrink: 0, '& > :not(style) ~ :not(style)': { marginLeft: 0 } } } },
    },
  });
  }, [direction, mode]);

  const value = useMemo<Preferences>(() => ({
    language,
    mode,
    direction,
    setLanguage: (next) => setLanguageState(next),
    toggleMode: () => setMode((current) => current === 'light' ? 'dark' : 'light'),
  }), [direction, language, mode]);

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
