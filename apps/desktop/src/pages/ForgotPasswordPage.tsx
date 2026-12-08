import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Stack from '../components/LayoutStack';
import { Alert, Box, Button, Card, TextField, Typography } from '@mui/material';
import { api } from '../apiWrapper';
import { usePreferences } from '../context/PreferencesContext';
import TickinLogo from '../components/TickinLogo';

const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const { direction } = usePreferences();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError(false);
    try { await api.post('/auth/forgot-password', { email }); setSent(true); }
    catch { setError(true); }
    finally { setLoading(false); }
  };
  return <Box dir={direction} sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
    <Card sx={{ width: '100%', maxWidth: 440, p: { xs: 2.5, sm: 4 }, borderRadius: 4 }}>
      <Stack direction="row" alignItems="center" spacing={1}><TickinLogo size={32} /><Typography variant="overline" color="primary.main">{t('appName')}</Typography></Stack>
      <Typography variant="h5" sx={{ mt: 1 }}>{t('forgotPassword')}</Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>{t('forgotPasswordHint')}</Typography>
      <Stack component="form" onSubmit={submit} spacing={2}>
        {sent && <Alert severity="success">{t('resetEmailSent')}</Alert>}
        {error && <Alert severity="error">{t('userActionFailed')}</Alert>}
        {!sent && <TextField label={t('email')} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />}
        {!sent && <Button type="submit" variant="contained" disabled={loading}>{loading ? t('loading') : t('sendResetLink')}</Button>}
        <Button component={Link} to="/" variant="text">{t('backToSignIn')}</Button>
      </Stack>
    </Card>
  </Box>;
};
export default ForgotPasswordPage;
