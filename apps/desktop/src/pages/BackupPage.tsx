import React, { useRef, useState } from 'react';
import Stack from '../components/LayoutStack';
import { Alert, Box, Button, Card, CardContent, Typography } from '@mui/material';
import BackupOutlined from '@mui/icons-material/BackupOutlined';
import RestoreOutlined from '@mui/icons-material/RestoreOutlined';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';

const BackupPage: React.FC = () => {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const downloadBackup = async () => {
    setBusy(true);
    try {
      const { data } = await api.get<Blob>('/admin/backup', { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `hrsys-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(t('backupDownloaded'));
    } catch { toast.error(t('backupFailed')); }
    finally { setBusy(false); }
  };

  const restoreBackup = async (file?: File) => {
    if (!file) return;
    if (!window.confirm(t('restoreConfirm'))) { if (input.current) input.current.value = ''; return; }
    setBusy(true);
    try {
      const { data } = await api.post<{ restored: boolean; safetyBackup: string }>('/admin/backup/restore', file, {
        headers: { 'Content-Type': 'application/octet-stream' },
      });
      toast.success(t('restoreComplete', { file: data.safetyBackup }));
      window.setTimeout(() => window.location.reload(), 1200);
    } catch { toast.error(t('restoreFailed')); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };

  return <Stack spacing={3}>
    <PageHeader title={t('backupRestore')} subtitle={t('backupSubtitle')} />
    <Alert severity="info">{t('automaticBackupInfo')}</Alert>
    <Card><CardContent><Stack spacing={2} alignItems="flex-start">
      <Typography variant="h6">{t('manualBackup')}</Typography>
      <Typography color="text.secondary">{t('manualBackupHint')}</Typography>
      <Button variant="contained" startIcon={<BackupOutlined />} disabled={busy} onClick={() => void downloadBackup()}>{t('downloadBackup')}</Button>
    </Stack></CardContent></Card>
    <Card><CardContent><Stack spacing={2} alignItems="flex-start">
      <Typography variant="h6">{t('restoreBackup')}</Typography>
      <Typography color="text.secondary">{t('restoreBackupHint')}</Typography>
      <input ref={input} hidden type="file" accept=".dump,.backup,application/octet-stream" onChange={(event) => void restoreBackup(event.target.files?.[0])} />
      <Button variant="outlined" color="warning" startIcon={<RestoreOutlined />} disabled={busy} onClick={() => input.current?.click()}>{t('chooseBackup')}</Button>
    </Stack></CardContent></Card>
    <Box aria-live="polite" />
  </Stack>;
};

export default BackupPage;
