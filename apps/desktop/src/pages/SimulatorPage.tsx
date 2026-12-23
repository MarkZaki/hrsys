import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/PageHeader';
import { simulatorControlUrl } from '../config';
import api from '../apiWrapper';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatNumber } from '../format';

type SimulatorState = { serial: string; model: string; firmware: string; tcpPort: number; deviceClock: string; failure: string; count: number; users: Array<{ userId: string; name: string }>; logs: Array<{ deviceUserId: string; recordTime: string; punch: number }> };

export default function SimulatorPage() {
  const { t } = useTranslation();
  const { role } = useAuth();
  const [state, setState] = useState<SimulatorState | null>(null);
  const [userId, setUserId] = useState('9001');
  const [scenario, setScenario] = useState('normal-week');
  const [failure, setFailure] = useState('none');
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const call = useCallback(async (path: string, body?: unknown) => {
    const response = await fetch(`${simulatorControlUrl}/api/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!response.ok) throw new Error(`Simulator control returned ${response.status}`);
    return response.json();
  }, []);
  const refresh = useCallback(async () => setState(await call('state')), [call]);
  useEffect(() => { void refresh().catch(() => toast.error(t('simulatorConnectionError'))); }, [refresh, t]);
  const run = async (action: () => Promise<unknown>, success = true) => {
    setBusy(true);
    try { await action(); await refresh(); if (success) toast.success(t('simulatorActionDone')); }
    catch { toast.error(t('simulatorConnectionError')); }
    finally { setBusy(false); }
  };
  return <>
    <PageHeader title={t('simulatorTitle')} subtitle={t('simulatorHelp')} />
    <Stack spacing={2}>
      <Alert severity="warning"><Chip size="small" color="warning" label={t('simulator')} sx={{ me: 1 }} />{t('simulatorSafety')}</Alert>
      <Card><CardContent><Stack spacing={2}>
        <Typography variant="h6">{t('simulatorFirePunch')}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField select label={t('deviceUserId')} value={userId} onChange={(event) => setUserId(event.target.value)} sx={{ flex: '1 1 220px', minWidth: 0 }}>{state?.users.map((user) => <MenuItem key={user.userId} value={user.userId}>{user.userId} · {user.name}</MenuItem>)}<MenuItem value="999999">999999 · {t('simulatorUnknownId')}</MenuItem></TextField>
          <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} variant="contained" disabled={busy} onClick={() => void run(() => call('punch', { deviceUserId: userId, recordTime: new Date().toISOString(), punch: 1 }))}>{t('simulatorFireNow')}</Button>
          <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} disabled={busy} onClick={() => void run(() => call('scenario', { name: scenario }))}>{t('simulatorScenario')}</Button>
          <TextField select label={t('simulatorScenario')} value={scenario} onChange={(event) => setScenario(event.target.value)} sx={{ flex: '1 1 190px', minWidth: 0 }}>{['normal-week', 'boundary-day', 'duplicate-punches', 'single-punch', 'unknown-id', 'chaos-day'].map((name) => <MenuItem key={name} value={name}>{t(`simulatorScenario_${name.replaceAll('-', '_')}`)}</MenuItem>)}</TextField>
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField select label={t('simulatorFailure')} value={failure} onChange={(event) => setFailure(event.target.value)} sx={{ flex: '1 1 220px', minWidth: 0 }}>{['none', 'offline', 'timeout', 'slow', 'truncated', 'corrupt', 'auth'].map((name) => <MenuItem key={name} value={name}>{t(`simulatorFailure_${name}`)}</MenuItem>)}</TextField>
          <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} color="warning" disabled={busy} onClick={() => void run(() => call('failure', { mode: failure }))}>{t('simulatorFailure')}</Button>
          <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} disabled={busy} onClick={() => void run(() => call('reset', {}))}>{t('simulatorReset')}</Button>
          <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} disabled={busy} onClick={() => void run(refresh, false)}>{t('simulatorState')}</Button>
          {role === 'admin' && <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} color="error" disabled={busy} onClick={() => setDeleteOpen(true)}>{t('deleteSimulatorData')}</Button>}
        </Stack>
      </Stack></CardContent></Card>
      <Card><CardContent><Stack spacing={1}><Typography variant="h6">{t('simulatorState')}</Typography><Typography variant="body2">{state ? `${state.serial} · ${state.model} · ${state.firmware} · TCP ${state.tcpPort} · ${formatNumber(state.count)} ${t('simulatorStoredPunches')} · ${t(`simulatorFailure_${state.failure}`, state.failure)}` : t('loading')}</Typography><Typography variant="caption" color="text.secondary">{state?.deviceClock ? formatDateTime(state.deviceClock) : ''}</Typography>{state && <Stack direction="row" gap={2}><Typography variant="caption">{t('simulatorDeviceUsers')}: {formatNumber(state.users.length)}</Typography><Typography variant="caption">{t('simulatorRecentLogs')}: {formatNumber(state.logs.length)}</Typography></Stack>}</Stack></CardContent></Card>
    </Stack>
    <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}><DialogTitle>{t('deleteSimulatorData')}</DialogTitle><DialogContent><Alert severity="warning">{t('deleteSimulatorConfirm')}</Alert></DialogContent><DialogActions><Button onClick={() => setDeleteOpen(false)}>{t('cancel')}</Button><Button color="error" variant="contained" onClick={() => void run(async () => { const result = await api.delete('/attendance/simulator-data'); setDeleteOpen(false); toast.success(t('simulatorDataDeleted', { count: result.data.deleted })); })}>{t('deleteSimulatorData')}</Button></DialogActions></Dialog>
  </>;
}
