import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Stack from '../components/LayoutStack';
import { Button, Chip, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import ArchiveDialog from '../components/ArchiveDialog';
import DeviceForm from '../components/DeviceForm';
import PageHeader from '../components/PageHeader';
import RecordTable, { Column } from '../components/RecordTable';
import RecordToolbar from '../components/RecordToolbar';
import { multiBranchEnabled } from '../config';
import { parseAttendanceExport } from '../services/attendance-import';

interface Device { id: string; serialNumber: string; model?: string; firmware?: string; protocol: string; status: string; lastSeenAt?: string; ip?: string | null; branch?: { id: string; name: string } }

const DeviceList: React.FC = () => {
  const { t } = useTranslation();
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Device | null>(null);
  const [archiving, setArchiving] = useState<Device | null>(null);
  const [query, setQuery] = useState('');
  const [syncingId, setSyncingId] = useState('');

  const deviceAction = async (device: Device, action: 'test-connection' | 'sync' | 'sync-time') => {
    setSyncingId(device.id);
    try { const response = await api.post(`/devices/${device.id}/${action}`); toast.success(action === 'sync' ? t('deviceSyncResult', response.data) : t('deviceConnectionOk')); await fetchDevices(); }
    catch { toast.error(action === 'sync' ? t('deviceSyncFailed') : t('deviceConnectionFailed')); }
    finally { setSyncingId(''); }
  };

  const fetchDevices = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get<Device[]>('/devices');
      setDevices(response.data);
    } catch {
      toast.error(t('loadFailed', { item: t('devices').toLowerCase() }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const importAttendanceFile = async (device: Device, file: File) => {
    setSyncingId(device.id);
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('File exceeds the 25 MB import limit');
      const rows = parseAttendanceExport(await file.arrayBuffer());
      if (!rows.length) throw new Error('No valid rows');
      const { data } = await api.post(`/devices/${device.id}/import-attendance`, { rows });
      toast.success(t('deviceImportResult', data));
      await fetchDevices();
    } catch {
      toast.error(t('deviceImportError'));
    } finally {
      setSyncingId('');
    }
  };

  useEffect(() => { void fetchDevices(); }, [fetchDevices]);

  const handleArchive = async () => {
    if (!archiving) return;
    try {
      await api.delete(`/devices/${archiving.id}`);
      toast.success(t('deviceArchived'));
      setArchiving(null);
      void fetchDevices();
    } catch {
      toast.error(t('archiveFailed'));
    }
  };

  const columns = useMemo<Column<Device>[]>(() => [
    { key: 'serial', label: t('serialNumber'), minWidth: 240, render: (device) => <Stack spacing={0.5} sx={{ minWidth: 0 }}><Typography dir="ltr" title={device.serialNumber} noWrap fontWeight={700} sx={{ fontFamily: 'monospace' }}>{device.serialNumber}</Typography><Typography variant="caption" color="text.secondary" title={device.model || ''} noWrap>{device.model || t('model')}</Typography></Stack>, searchValue: (device) => `${device.serialNumber} ${device.model || ''} ${device.firmware || ''}` },
    ...(multiBranchEnabled ? [{ key: 'branch', label: t('branch'), render: (device: Device) => <Typography variant="body2">{device.branch?.name || t('noBranch')}</Typography>, searchValue: (device: Device) => device.branch?.name || '' }] : []),
    { key: 'protocol', label: t('protocol'), minWidth: 120, render: (device) => <Chip size="small" label={device.protocol.toUpperCase()} variant="outlined" />, searchValue: (device) => device.protocol },
    { key: 'deviceNetworkActions', label: t('deviceActions'), minWidth: 360, render: (device) => <Stack direction="row" spacing={0.5} flexWrap="wrap">{device.protocol === 'zkteco' && <><Button size="small" disabled={Boolean(syncingId)} onClick={() => void deviceAction(device, 'test-connection')}>{t('deviceTestConnection')}</Button><Button size="small" disabled={Boolean(syncingId)} onClick={() => void deviceAction(device, 'sync')}>{syncingId === device.id ? t('syncing') : t('deviceSyncNow')}</Button><Button size="small" disabled={Boolean(syncingId)} onClick={() => void deviceAction(device, 'sync-time')}>{t('deviceSyncTime')}</Button></>}<Button size="small" component="label" disabled={Boolean(syncingId)}>{t('deviceImportFile')}<input hidden type="file" accept=".csv,.txt,.dat,.xls,.xlsx" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void importAttendanceFile(device, file); }} /></Button></Stack> },
    { key: 'status', label: t('status'), minWidth: 120, render: (device) => {
      const online = device.status === 'online';
      return <Chip size="small" label={online ? t('online') : device.status === 'archived' ? t('archived') : t('offline')} color={online ? 'success' : 'default'} variant={online ? 'filled' : 'outlined'} />;
    }, searchValue: (device) => device.status },
  ], [t]);

  return (
    <>
      <PageHeader title={t('devices')} subtitle={t('devicesSubtitle')} />
      <RecordToolbar item={t('devices')} createLabel={t('addDevice')} query={query} onQueryChange={setQuery} onCreate={() => { setEditing(null); setShowForm(true); }} />
      <RecordTable rows={devices} columns={columns} loading={loading} query={query} emptyLabel={t('devices')} onEdit={(device) => { setEditing(device); setShowForm(true); }} onArchive={setArchiving} />
      {showForm && <DeviceForm device={editing ?? undefined} onClose={() => setShowForm(false)} onSaved={() => { void fetchDevices(); }} />}
      <ArchiveDialog open={Boolean(archiving)} onClose={() => setArchiving(null)} onConfirm={() => { void handleArchive(); }} />
    </>
  );
};

export default DeviceList;
