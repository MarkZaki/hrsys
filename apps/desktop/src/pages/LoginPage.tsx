import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import VisibilityOffRounded from '@mui/icons-material/VisibilityOffRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { Alert, Box, Button, Card, FormControl, IconButton, InputAdornment, MenuItem, Select, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { Language, usePreferences } from '../context/PreferencesContext';
import { useAuth } from '../context/AuthContext';

const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const { login } = useAuth();
  const { language, setLanguage, mode, toggleMode, direction } = usePreferences();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [connectionMode, setConnectionMode] = useState<'host' | 'client'>(['localhost', '127.0.0.1'].includes(window.location.hostname) ? 'host' : 'client');
  const [hostAddress, setHostAddress] = useState(window.location.hostname);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(identifier, password);
    } catch {
      setError(t('loginFailed'));
    } finally {
      setLoading(false);
    }
  };

  const connectToHost = () => {
    const host = hostAddress.trim().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
    if (!host) return;
    const target = new URL(window.location.href);
    target.hostname = host;
    target.port = window.location.port || '5173';
    window.location.assign(target.toString());
  };

  return (
    <Box dir={direction} sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '1fr', placeItems: 'center', bgcolor: 'background.default', position: 'relative' }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ position: 'absolute', insetBlockStart: 24, insetInlineStart: 28 }}>
        <Box sx={{ width: 34, height: 34, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: 'primary.contrastText' }}><CheckRounded /></Box>
        <Typography variant="subtitle1" fontWeight={750}>{t('appName')}</Typography>
      </Stack>
      <Stack sx={{ minHeight: '100vh', width: '100%', alignItems: 'center', px: { xs: 2.5, sm: 5, lg: 7 }, py: 3.2 }}>
        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1.2} sx={{ position: 'absolute', insetBlockStart: 20, insetInlineEnd: 24 }}>
          <FormControl size="small" sx={{ minWidth: 132 }}>
            <Select value={language} onChange={(event) => setLanguage(event.target.value as Language)} inputProps={{ 'aria-label': t('language') }}>
              <MenuItem value="en">{t('languageEnglish')}</MenuItem>
              <MenuItem value="ar">{t('languageArabic')}</MenuItem>
              <MenuItem value="fr">{t('languageFrench')}</MenuItem>
            </Select>
          </FormControl>
          <Tooltip title={mode === 'light' ? t('dark') : t('light')}>
            <IconButton aria-label={mode === 'light' ? t('dark') : t('light')} onClick={toggleMode} sx={{ border: 1, borderColor: 'divider', borderRadius: 2.5 }}>
              {mode === 'light' ? <DarkModeRounded /> : <LightModeRounded />}
            </IconButton>
          </Tooltip>
        </Stack>

        <Stack justifyContent="center" sx={{ flex: 1, width: '100%', maxWidth: 448, mx: 'auto', py: 5 }}>
          <Box sx={{ textAlign: 'center', mb: 2.5 }}>
            <Box sx={{ display: 'inline-grid', placeItems: 'center', width: 48, height: 48, mb: 1.5, borderRadius: '14px', bgcolor: 'primary.main', color: 'primary.contrastText' }}><CheckRounded fontSize="large" /></Box>
            <Typography variant="h5" sx={{ fontSize: 23 }}>{t('signInTitle')}</Typography>
            <Typography color="text.secondary" variant="body2" sx={{ mt: .5 }}>{t('signInHint')}</Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ mb: 2 }}>
            <FormControl size="small" sx={{ minWidth: 190 }}>
              <Select value={connectionMode} onChange={(event) => setConnectionMode(event.target.value as 'host' | 'client')} inputProps={{ 'aria-label': t('connectionMode') }}>
                <MenuItem value="host">{t('hostMode')}</MenuItem>
                <MenuItem value="client">{t('clientMode')}</MenuItem>
              </Select>
            </FormControl>
            {connectionMode === 'client' ? <>
              <TextField size="small" label={t('hostIp')} value={hostAddress} onChange={(event) => setHostAddress(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); connectToHost(); } }} />
              <Button variant="outlined" onClick={connectToHost}>{t('connectToHost')}</Button>
            </> : <Typography variant="caption" color="text.secondary">{t('hostShareHint', { url: import.meta.env.VITE_LAN_URL || window.location.host })}</Typography>}
          </Stack>

          <Card sx={{ p: { xs: 2.2, sm: 3.5 }, borderRadius: 'var(--tickin-radius-lg)' }}>
            <Stack component="form" onSubmit={handleSubmit} spacing={2.2}>
              {error && <Alert severity="error" sx={{ borderRadius: 2 }}>{error}</Alert>}
              {typeof location.state?.notice === 'string' && <Alert severity="success" sx={{ borderRadius: 2 }}>{location.state.notice}</Alert>}
              <TextField label={t('loginIdentifier')} placeholder={t('loginIdentifierPlaceholder')} value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" required autoFocus />
              <TextField
                label={t('password')}
                placeholder={t('passwordPlaceholder')}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
                InputProps={{ endAdornment: <InputAdornment position="end"><IconButton aria-label={showPassword ? t('hidePassword') : t('showPassword')} onClick={() => setShowPassword((visible) => !visible)} edge="end">{showPassword ? <VisibilityOffRounded /> : <VisibilityRounded />}</IconButton></InputAdornment> }}
              />
              <Button type="submit" variant="contained" size="large" disabled={loading} sx={{ mt: 0.8, py: 1.35, borderRadius: 2.5 }}>
                {loading ? t('loading') : t('signIn')}
              </Button>
              <Button component={Link} to="/forgot-password" variant="text" size="small" sx={{ alignSelf: 'center' }}>{t('forgotPassword')}</Button>
            </Stack>
          </Card>
          <Typography variant="caption" color="text.secondary" textAlign="center" sx={{ mt: 3 }}>{t('workspace')} · {t('appName')}</Typography>
        </Stack>
      </Stack>
    </Box>
  );
};

export default LoginPage;
