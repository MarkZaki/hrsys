import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip, Stack, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import ArchiveDialog from '../components/ArchiveDialog';
import DeviceForm from '../components/DeviceForm';
import PageHeader from '../components/PageHeader';
import RecordTable, { Column } from '../components/RecordTable';
import RecordToolbar from '../components/RecordToolbar';
import { multiBranchEnabled } from '../config';

interface Device { id: string; serialNumber: string; model?: string; firmware?: string; protocol: string; status: string; lastSeenAt?: string; branch?: { id: string; name: string } }

const DeviceList: React.FC = () => {
  const { t } = useTranslation();
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Device | null>(null);
  const [archiving, setArchiving] = useState<Device | null>(null);
  const [query, setQuery] = useState('');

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
    { key: 'serial', label: t('serialNumber'), render: (device) => <Stack><Typography fontWeight={700} sx={{ fontFamily: 'monospace' }}>{device.serialNumber}</Typography><Typography variant="caption" color="text.secondary">{device.model || t('model')}</Typography></Stack>, searchValue: (device) => `${device.serialNumber} ${device.model || ''} ${device.firmware || ''}` },
    ...(multiBranchEnabled ? [{ key: 'branch', label: t('branch'), render: (device: Device) => <Typography variant="body2">{device.branch?.name || t('noBranch')}</Typography>, searchValue: (device: Device) => device.branch?.name || '' }] : []),
    { key: 'protocol', label: t('protocol'), render: (device) => <Chip size="small" label={device.protocol.toUpperCase()} variant="outlined" />, searchValue: (device) => device.protocol },
    { key: 'status', label: t('status'), render: (device) => {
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
