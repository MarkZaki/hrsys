import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Stack from '../components/LayoutStack';
import { Alert, Box, Button, Card, CircularProgress, TextField, Typography } from '@mui/material';
import { api } from '../apiWrapper';
import { usePreferences } from '../context/PreferencesContext';
import TickinLogo from '../components/TickinLogo';

type Validation = { valid: boolean; kind?: 'invite' | 'password_reset'; user?: { fullName: string; email: string } };
const SetPasswordPage: React.FC = () => {
  const { t } = useTranslation(); const { direction } = usePreferences(); const navigate = useNavigate();
  const [params] = useSearchParams(); const token = params.get('token') || '';
  const [account, setAccount] = useState<Validation['user']>(); const [kind, setKind] = useState<Validation['kind']>();
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    if (!token) { navigate('/', { replace: true }); return; }
    api.post<Validation>('/auth/validate-action-token', { token }).then(({ data }) => {
      if (!alive) return;
      if (!data.valid || !data.user) { navigate('/', { replace: true }); return; }
      setAccount(data.user); setKind(data.kind);
    }).catch(() => { if (alive) navigate('/', { replace: true }); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token, navigate]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (password.length < 12) { setError(t('passwordRequirements')); return; }
    if (password !== confirm) { setError(t('passwordsDontMatch')); return; }
    setLoading(true);
    try { await api.post('/auth/set-password', { token, password }); navigate('/', { replace: true, state: { notice: t('passwordSetSuccess') } }); }
    catch { setError(t('invalidLink')); setLoading(false); }
  };
  if (loading && !account) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;
  return <Box dir={direction} sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
    <Card sx={{ width: '100%', maxWidth: 440, p: { xs: 2.5, sm: 4 }, borderRadius: 4 }}>
      <Stack direction="row" alignItems="center" spacing={1}><TickinLogo size={32} /><Typography variant="overline" color="primary.main">{t('appName')}</Typography></Stack>
      <Typography variant="h5" sx={{ mt: 1 }}>{t('setPasswordTitle')}</Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>{kind === 'invite' ? t('setPasswordInviteHint') : t('setPasswordResetHint')}</Typography>
      {account && <Typography sx={{ mb: 2 }} fontWeight={600}>{account.fullName || account.email} · {account.email}</Typography>}
      <Stack component="form" onSubmit={submit} spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField label={t('newPassword')} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required inputProps={{ minLength: 12 }} />
        <TextField label={t('confirmPassword')} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
        <Typography variant="caption" color="text.secondary">{t('passwordRequirements')}</Typography>
        <Button type="submit" variant="contained" disabled={loading}>{loading ? t('settingPassword') : t('setPasswordTitle')}</Button>
        <Button component={Link} to="/" variant="text">{t('backToSignIn')}</Button>
      </Stack>
    </Card>
  </Box>;
};
export default SetPasswordPage;
