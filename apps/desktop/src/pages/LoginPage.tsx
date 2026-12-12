import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import Groups2Outlined from '@mui/icons-material/Groups2Outlined';
import VisibilityOffRounded from '@mui/icons-material/VisibilityOffRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import DevicesOtherOutlined from '@mui/icons-material/DevicesOtherOutlined';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import { Alert, Box, Button, Card, FormControl, IconButton, InputAdornment, MenuItem, Select, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { Language, usePreferences } from '../context/PreferencesContext';
import { useAuth } from '../context/AuthContext';
import { multiBranchEnabled } from '../config';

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
    const value = hostAddress.trim();
    if (!value) return;
    let host: URL;
    try { host = new URL(value.includes('://') ? value : `http://${value}`); }
    catch { return; }
    const target = new URL(window.location.href);
    target.protocol = host.protocol === 'https:' ? 'https:' : 'http:';
    target.hostname = host.hostname;
    target.port = host.port || window.location.port || (import.meta.env.DEV ? '5173' : '43827');
    target.pathname = '/';
    target.search = '';
    target.hash = '';
    window.location.assign(target.toString());
  };

  return (
    <Box dir={direction} sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.05fr .95fr' }, bgcolor: 'background.default' }}>
      <Box sx={{ display: { xs: 'none', lg: 'flex' }, minHeight: '100vh', p: { lg: 6, xl: 9 }, position: 'relative', overflow: 'hidden', color: '#f6fbf8', background: 'radial-gradient(circle at 10% 90%, rgba(89,173,148,.26), transparent 36%), linear-gradient(145deg, #0f302a 0%, #16463c 58%, #1d5a4c 100%)' }}>
        <Box sx={{ position: 'absolute', width: 440, height: 440, border: '1px solid rgba(255,255,255,.09)', borderRadius: '50%', insetInlineEnd: -150, top: '10%' }} />
        <Box sx={{ position: 'absolute', width: 300, height: 300, border: '1px solid rgba(255,255,255,.07)', borderRadius: '50%', insetInlineEnd: -80, top: '20%' }} />
        <Stack sx={{ position: 'relative', zIndex: 1, width: '100%' }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 44, height: 44, borderRadius: 2.5, display: 'grid', placeItems: 'center', bgcolor: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.2)', fontWeight: 800, fontSize: 23 }}>H</Box>
            <Typography variant="h6" fontWeight={800}>{t('appName')}</Typography>
          </Stack>
          <Box sx={{ my: 'auto', maxWidth: 620, py: 8 }}>
            <Typography variant="overline" sx={{ color: '#9ed5c5', fontWeight: 700, letterSpacing: '.16em' }}>{t('loginEyebrow')}</Typography>
            <Typography variant="h2" sx={{ mt: 2, fontSize: { lg: 46, xl: 56 }, lineHeight: 1.12, fontWeight: 750, letterSpacing: '-.045em' }}>{t('loginHeroTitle')}</Typography>
            <Typography variant="h6" sx={{ mt: 2.5, maxWidth: 510, lineHeight: 1.75, color: 'rgba(246,251,248,.74)', fontWeight: 400 }}>{t('loginHeroBody')}</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 5, flexWrap: 'wrap', gap: 1 }}>
              {[
                { label: t('employees'), icon: <Groups2Outlined /> },
                ...(multiBranchEnabled ? [{ label: t('branches'), icon: <ApartmentOutlined /> }] : []),
                { label: t('devices'), icon: <DevicesOtherOutlined /> },
              ].map(({ label, icon }) => (
                <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderRadius: 2, border: '1px solid rgba(255,255,255,.14)', bgcolor: 'rgba(255,255,255,.06)', color: '#e9f4ef' }}>
                  {icon}<Typography variant="body2">{label}</Typography>
                </Box>
              ))}
            </Stack>
          </Box>
          <Typography variant="caption" sx={{ color: 'rgba(246,251,248,.55)' }}>© {new Date().getFullYear()} {t('appName')}</Typography>
        </Stack>
      </Box>

      <Stack sx={{ minHeight: '100vh', px: { xs: 2.5, sm: 5, lg: 7 }, py: 3.2 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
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

        <Stack sx={{ flex: 1, width: '100%', maxWidth: 440, mx: 'auto', py: 5, justifyContent: 'center' }}>
          <Box sx={{ display: { xs: 'block', lg: 'none' }, mb: 4 }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 42, height: 42, borderRadius: 2.3, display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: '#fff', fontWeight: 800, fontSize: 22 }}>H</Box>
              <Typography variant="h6" fontWeight={800}>{t('appName')}</Typography>
            </Stack>
          </Box>
          <Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">{t('secureWorkspace')}</Typography>
          <Typography variant="h4" sx={{ mt: 1, fontSize: { xs: 32, sm: 38 } }}>{t('welcome')}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3.5, lineHeight: 1.7 }}>{t('signInHint')}</Typography>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2, alignItems: { xs: 'stretch', sm: 'center' } }}>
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

          <Card sx={{ p: { xs: 2, sm: 4 } }}>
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
                slotProps={{ input: { endAdornment: <InputAdornment position="end"><IconButton aria-label={showPassword ? t('hidePassword') : t('showPassword')} onClick={() => setShowPassword((visible) => !visible)} edge="end">{showPassword ? <VisibilityOffRounded /> : <VisibilityRounded />}</IconButton></InputAdornment> }}}
              />
              <Button type="submit" variant="contained" size="large" disabled={loading} sx={{ mt: 0.8, py: 1.35, borderRadius: 2.5 }}>
                {loading ? t('loading') : t('signIn')}
              </Button>
              <Button component={Link} to="/forgot-password" variant="text" size="small" sx={{ alignSelf: 'center' }}>{t('forgotPassword')}</Button>
            </Stack>
          </Card>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 3, textAlign: 'center' }}>{t('appTagline')}</Typography>
        </Stack>
      </Stack>
    </Box>
  );
};

export default LoginPage;
