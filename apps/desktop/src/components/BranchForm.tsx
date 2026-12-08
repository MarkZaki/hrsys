import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Stack from './LayoutStack';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import BranchLocationPicker from './BranchLocationPicker';

interface Branch {
  id: string;
  name: string;
  code: string;
  timezone: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
}

interface Props {
  branch?: Branch;
  onClose: () => void;
  onSaved: () => void;
}

const BranchForm: React.FC<Props> = ({ branch, onClose, onSaved }) => {
  const { t } = useTranslation();
  const [name, setName] = useState(branch?.name ?? '');
  const [code, setCode] = useState(branch?.code ?? '');
  const [timezone, setTimezone] = useState(branch?.timezone ?? 'Africa/Cairo');
  const [address, setAddress] = useState(branch?.address ?? '');
  const [latitude, setLatitude] = useState(branch?.latitude?.toString() ?? '');
  const [longitude, setLongitude] = useState(branch?.longitude?.toString() ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if ((latitude === '') !== (longitude === '')) {
      toast.error(t('coordinatePairRequired'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        timezone: timezone.trim(),
        address: address.trim() || undefined,
        latitude: latitude === '' ? null : Number(latitude),
        longitude: longitude === '' ? null : Number(longitude),
      };
      if (branch) await api.put(`/branches/${branch.id}`, payload);
      else await api.post('/branches', payload);
      toast.success(t(branch ? 'branchUpdated' : 'branchCreated'));
      onSaved();
      onClose();
    } catch {
      toast.error(t('saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle sx={{ pb: 0.5 }}>{t(branch ? 'editBranch' : 'createBranch')}</DialogTitle>
      <DialogContent sx={{ pt: '20px !important' }}>
        <Stack component="form" id="branch-form" onSubmit={handleSubmit} spacing={2}>
          <TextField label={t('branchName')} value={name} onChange={(event) => setName(event.target.value)} required autoFocus />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={t('branchCode')} value={code} onChange={(event) => setCode(event.target.value)} required />
            <TextField label={t('timezone')} value={timezone} onChange={(event) => setTimezone(event.target.value)} required />
          </Stack>
          <TextField label={`${t('address')} (${t('optional')})`} value={address} onChange={(event) => setAddress(event.target.value)} />
          <BranchLocationPicker
            latitude={latitude === '' ? null : Number(latitude)}
            longitude={longitude === '' ? null : Number(longitude)}
            onChange={(nextLatitude, nextLongitude) => {
              setLatitude(nextLatitude.toFixed(6));
              setLongitude(nextLongitude.toFixed(6));
            }}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={`${t('latitude')} (${t('optional')})`} type="number" slotProps={{ htmlInput: { step: 'any', min: -90, max: 90 } }} value={latitude} onChange={(event) => setLatitude(event.target.value)} />
            <TextField label={`${t('longitude')} (${t('optional')})`} type="number" slotProps={{ htmlInput: { step: 'any', min: -180, max: 180 } }} value={longitude} onChange={(event) => setLongitude(event.target.value)} />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">{t('cancel')}</Button>
        <Button type="submit" form="branch-form" variant="contained" disabled={saving}>{saving ? t('saving') : t('save')}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default BranchForm;
