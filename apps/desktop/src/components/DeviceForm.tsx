import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, TextField } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import { multiBranchEnabled, simulatorEnabled } from '../config';

interface Device {
  id: string;
  serialNumber: string;
  model?: string;
  firmware?: string;
  protocol: string;
  ip?: string | null; port?: number; pollSeconds?: number;
  isSimulator?: boolean;
  branch?: { id: string; name: string };
}
interface BranchOption { id: string; name: string }
interface Props { device?: Device; onClose: () => void; onSaved: () => void }

const DeviceForm: React.FC<Props> = ({ device, onClose, onSaved }) => {
  const { t } = useTranslation();
  const [branchId, setBranchId] = useState(device?.branch?.id ?? '');
  const [serialNumber, setSerialNumber] = useState(device?.serialNumber ?? '');
  const [model, setModel] = useState(device?.model ?? '');
  const [firmware, setFirmware] = useState(device?.firmware ?? '');
  const [protocol, setProtocol] = useState(device?.protocol ?? 'adms');
  const [ip, setIp] = useState(device?.ip ?? '192.168.1.201');
  const [port, setPort] = useState(device?.port ?? 4370);
  const [pollSeconds, setPollSeconds] = useState(device?.pollSeconds ?? 120);
  const [isSimulator, setIsSimulator] = useState(device?.isSimulator ?? false);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!multiBranchEnabled) return;
    api.get<BranchOption[]>('/branches').then((response) => setBranches(response.data)).catch(() => toast.error(t('loadFailed', { item: t('branches').toLowerCase() })));
  }, [t]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...(multiBranchEnabled ? { branchId } : {}), serialNumber: serialNumber.trim(), model: model.trim() || undefined, firmware: firmware.trim() || undefined, protocol, ip: ip.trim() || null, port, pollSeconds, isSimulator };
      if (device) await api.put(`/devices/${device.id}`, payload);
      else await api.post('/devices', payload);
      toast.success(t(device ? 'deviceUpdated' : 'deviceCreated'));
      onSaved();
      onClose();
    } catch {
      toast.error(t('saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pb: 0.5 }}>{t(device ? 'editDevice' : 'createDevice')}</DialogTitle>
      <DialogContent sx={{ pt: '20px !important' }}>
        {multiBranchEnabled && branches.length === 0 ? (
          <Stack spacing={2}>
            <TextField label={t('branch')} value="" disabled />
            <Button component={Link} to="/branches" variant="outlined">{t('addBranch')}</Button>
            <span>{t('branchRequired')}</span>
          </Stack>
        ) : (
          <Stack component="form" id="device-form" onSubmit={handleSubmit} spacing={2}>
            {simulatorEnabled && <>
              <FormControlLabel control={<Checkbox checked={isSimulator} onChange={(event) => { const enabled = event.target.checked; setIsSimulator(enabled); if (enabled) { setProtocol('zkteco'); setIp('simulator'); setPort(4370); setSerialNumber(serialNumber || 'SIM-MEETING2-PULL'); } else if (ip === 'simulator') setIp('192.168.1.201'); }} />} label={t('simulatorDevice')} />
              {isSimulator && <Alert severity="warning">{t('simulatorDeviceWarning')}</Alert>}
            </>}
            {multiBranchEnabled && <FormControl fullWidth size="small" required>
              <InputLabel>{t('branch')}</InputLabel>
              <Select value={branchId} label={t('branch')} onChange={(event) => setBranchId(event.target.value)}>
                {branches.map((branch) => <MenuItem key={branch.id} value={branch.id}>{branch.name}</MenuItem>)}
              </Select>
            </FormControl>}
            <TextField label={t('serialNumber')} value={serialNumber} onChange={(event) => setSerialNumber(event.target.value)} required />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label={`${t('model')} (${t('optional')})`} value={model} onChange={(event) => setModel(event.target.value)} />
              <TextField label={`${t('firmware')} (${t('optional')})`} value={firmware} onChange={(event) => setFirmware(event.target.value)} />
            </Stack>
            <FormControl fullWidth size="small">
              <InputLabel>{t('protocol')}</InputLabel>
              <Select value={protocol} label={t('protocol')} onChange={(event) => setProtocol(event.target.value)}>
                <MenuItem value="adms">{t('deviceProtocolAdms')}</MenuItem>
                <MenuItem value="lan_bridge">{t('deviceProtocolLanBridge')}</MenuItem>
                <MenuItem value="zkteco">{t('deviceProtocolZkteco')}</MenuItem>
              </Select>
            </FormControl>
            {protocol === 'zkteco' && <>
              <TextField label={t('deviceIp')} value={ip} onChange={(event) => setIp(event.target.value)} required />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField type="number" label={t('devicePort')} value={port} onChange={(event) => setPort(Number(event.target.value))} inputProps={{ min: 1, max: 65535 }} required />
                <TextField type="number" label={t('devicePollSeconds')} value={pollSeconds} onChange={(event) => setPollSeconds(Number(event.target.value))} inputProps={{ min: 60, max: 7200 }} required />
              </Stack>
            </>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">{t('cancel')}</Button>
        {(!multiBranchEnabled || branches.length > 0) && <Button type="submit" form="device-form" variant="contained" disabled={saving}>{saving ? t('saving') : t('save')}</Button>}
      </DialogActions>
    </Dialog>
  );
};

export default DeviceForm;
