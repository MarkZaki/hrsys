import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import { useAuth } from '../context/AuthContext';

export default function ChangePasswordDialog({ open, required = false, onClose }: { open: boolean; required?: boolean; onClose: () => void }) {
  const { t } = useTranslation(); const { logout } = useAuth();
  const [current, setCurrent] = useState(''); const [next, setNext] = useState(''); const [confirm, setConfirm] = useState(''); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const strength = useMemo(() => Math.min(100, (next.length >= 8 ? 40 : next.length * 5) + (/[A-Z]/.test(next) ? 20 : 0) + (/\d/.test(next) ? 20 : 0) + (/[^A-Za-z0-9]/.test(next) ? 20 : 0)), [next]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (next.length < 8) return setError(t('passwordTooShort'));
    if (next !== confirm) return setError(t('passwordMismatch'));
    setBusy(true);
    try { await api.post('/auth/change-password', { currentPassword: current, newPassword: next }); toast.success(t('passwordChanged')); logout(); }
    catch (e: any) { const code = e?.response?.data?.code; setError(code ? t(`error_${code}`, t('passwordChangeFailed')) : t('passwordChangeFailed')); }
    finally { setBusy(false); }
  };
  return <Dialog open={open} onClose={required ? undefined : onClose} fullWidth maxWidth="sm">
    <Box component="form" onSubmit={submit}>
      <DialogTitle>{t('changePasswordTitle')}</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        {required && <Alert severity="warning">{t('mustChangePasswordHint')}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        <TextField required autoComplete="current-password" type={show ? 'text' : 'password'} label={t('currentPassword')} value={current} onChange={(e) => setCurrent(e.target.value)} />
        <TextField required autoComplete="new-password" type={show ? 'text' : 'password'} label={t('newPassword')} value={next} onChange={(e) => setNext(e.target.value)} slotProps={{ input: { endAdornment: <InputAdornment position="end"><IconButton aria-label={show ? t('hidePassword') : t('showPassword')} onClick={() => setShow(!show)}>{show ? <VisibilityOff /> : <Visibility />}</IconButton></InputAdornment> } }} />
        <LinearProgress variant="determinate" value={strength} aria-label={t('passwordStrength')} />
        <Typography variant="caption" color="text.secondary">{t('passwordPolicyHint')}</Typography>
        <TextField required autoComplete="new-password" type={show ? 'text' : 'password'} label={t('confirmPassword')} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Stack></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>{!required && <Button onClick={onClose}>{t('cancel')}</Button>}<Button type="submit" variant="contained" disabled={busy}>{busy ? t('saving') : t('changePassword')}</Button></DialogActions>
    </Box>
  </Dialog>;
}
