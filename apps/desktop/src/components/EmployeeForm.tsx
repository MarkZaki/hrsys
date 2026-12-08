import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, InputLabel,
  ListItemText, MenuItem, OutlinedInput, Select, TextField, Typography,
} from '@mui/material';
import Stack from './LayoutStack';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import { multiBranchEnabled } from '../config';

interface Employee {
  id: string;
  employeeCode: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  nationalId?: string | null;
  dateOfBirth?: string | null;
  hireDate?: string;
  homeBranchId?: string | null;
  jobTitle?: string | null;
  department?: string | null;
  address?: string | null;
  employmentType?: string;
  status?: string;
  rateAmount: number;
  rateUnit: string;
  rateCurrency?: string;
  deviceUserId?: number | null;
  shiftStart?: string;
  shiftEnd?: string;
  vacationDays?: string[];
}
interface BranchOption { id: string; name: string; active: boolean }
interface Props { employee?: Employee; onClose: () => void; onSaved: () => void }

const dateValue = (value?: string | null) => value ? new Date(value).toISOString().slice(0, 10) : '';

const EmployeeForm: React.FC<Props> = ({ employee, onClose, onSaved }) => {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState(employee?.fullName ?? '');
  const [email, setEmail] = useState(employee?.email ?? '');
  const [phone, setPhone] = useState(employee?.phone ?? '');
  const [nationalId, setNationalId] = useState(employee?.nationalId ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(dateValue(employee?.dateOfBirth));
  const [hireDate, setHireDate] = useState(dateValue(employee?.hireDate) || new Date().toISOString().slice(0, 10));
  const [homeBranchId, setHomeBranchId] = useState(employee?.homeBranchId ?? '');
  const [jobTitle, setJobTitle] = useState(employee?.jobTitle ?? '');
  const [department, setDepartment] = useState(employee?.department ?? '');
  const [address, setAddress] = useState(employee?.address ?? '');
  const [employmentType, setEmploymentType] = useState(employee?.employmentType ?? 'full_time');
  const [status, setStatus] = useState(employee?.status ?? 'active');
  const [rateAmount, setRateAmount] = useState(String(employee?.rateAmount ?? 0));
  const [rateUnit, setRateUnit] = useState(employee?.rateUnit ?? 'week');
  const [rateCurrency, setRateCurrency] = useState(employee?.rateCurrency ?? 'EGP');
  const [deviceUserId, setDeviceUserId] = useState(String(employee?.deviceUserId ?? ''));
  const [shiftStart, setShiftStart] = useState(employee?.shiftStart ?? '09:00');
  const [shiftEnd, setShiftEnd] = useState(employee?.shiftEnd ?? '17:00');
  const [vacationDays, setVacationDays] = useState<string[]>(employee?.vacationDays ?? []);
  const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!multiBranchEnabled) return;
    api.get<BranchOption[]>('/branches')
      .then((response) => setBranches(response.data))
      .catch(() => toast.error(t('loadFailed', { item: t('branches').toLowerCase() })));
  }, [t]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        nationalId: nationalId.trim() || null,
        dateOfBirth: dateOfBirth ? new Date(`${dateOfBirth}T00:00:00.000Z`).toISOString() : null,
        hireDate: hireDate ? new Date(`${hireDate}T00:00:00.000Z`).toISOString() : undefined,
        ...(multiBranchEnabled ? { homeBranchId: homeBranchId || null } : {}),
        jobTitle: jobTitle.trim() || null,
        department: department.trim() || null,
        address: address.trim() || null,
        employmentType,
        status,
        rateAmount: Number(rateAmount) || 0,
        rateUnit,
        rateCurrency,
        ...(deviceUserId ? { deviceUserId: Number(deviceUserId) } : {}),
        shiftStart,
        shiftEnd,
        vacationDays,
      };
      if (employee) await api.put(`/employees/${employee.id}`, payload);
      else await api.post('/employees', payload);
      toast.success(t(employee ? 'employeeUpdated' : 'employeeCreated'));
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
      <DialogTitle sx={{ pb: 0.5 }}>{t(employee ? 'editEmployee' : 'createEmployee')}</DialogTitle>
      <DialogContent sx={{ pt: '20px !important' }}>
        <Stack component="form" id="employee-form" onSubmit={handleSubmit} spacing={2.2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={t('employeeCode')} value={employee?.employeeCode ?? t('generatedAtSave')} disabled />
            <TextField label={t('fullName')} value={fullName} onChange={(event) => setFullName(event.target.value)} required autoFocus />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={`${t('email')} (${t('optional')})`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            <TextField label={`${t('phone')} (${t('optional')})`} value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={`${t('nationalId')} (${t('optional')})`} value={nationalId} onChange={(event) => setNationalId(event.target.value)} />
            <TextField label={`${t('dateOfBirth')} (${t('optional')})`} type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={t('hireDate')} type="date" value={hireDate} onChange={(event) => setHireDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required />
            {multiBranchEnabled && <FormControl fullWidth size="small">
              <InputLabel>{t('branch')}</InputLabel>
              <Select value={homeBranchId} label={t('branch')} onChange={(event) => setHomeBranchId(event.target.value)}>
                <MenuItem value="">{t('noBranch')}</MenuItem>
                {branches.filter((branch) => branch.active || branch.id === homeBranchId).map((branch) => <MenuItem key={branch.id} value={branch.id}>{branch.name}{!branch.active ? ` — ${t('inactive')}` : ''}</MenuItem>)}
              </Select>
            </FormControl>}
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={`${t('jobTitle')} (${t('optional')})`} value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} />
            <TextField label={`${t('department')} (${t('optional')})`} value={department} onChange={(event) => setDepartment(event.target.value)} />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>{t('employmentType')}</InputLabel>
              <Select value={employmentType} label={t('employmentType')} onChange={(event) => setEmploymentType(event.target.value)}>
                <MenuItem value="full_time">{t('fullTime')}</MenuItem>
                <MenuItem value="part_time">{t('partTime')}</MenuItem>
                <MenuItem value="contract">{t('contract')}</MenuItem>
                <MenuItem value="intern">{t('intern')}</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth size="small">
              <InputLabel>{t('status')}</InputLabel>
              <Select value={status} label={t('status')} onChange={(event) => setStatus(event.target.value)}>
                <MenuItem value="active">{t('active')}</MenuItem>
                <MenuItem value="inactive">{t('inactive')}</MenuItem>
                <MenuItem value="on_leave">{t('onLeave')}</MenuItem>
                <MenuItem value="archived">{t('archived')}</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          <TextField label={`${t('address')} (${t('optional')})`} value={address} onChange={(event) => setAddress(event.target.value)} />
          <Typography variant="subtitle2" fontWeight={750}>{t('employeeSchedule')}</Typography>
          <TextField label={t('deviceUserId')} type="number" value={deviceUserId} onChange={(event) => setDeviceUserId(event.target.value)} helperText={t('deviceUserIdHelp')} inputProps={{ min: 1, step: 1 }} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField fullWidth label={t('shiftStarts')} type="time" value={shiftStart} onChange={(event) => setShiftStart(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required />
            <TextField fullWidth label={t('shiftEnds')} type="time" value={shiftEnd} onChange={(event) => setShiftEnd(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required />
          </Stack>
          <FormControl fullWidth size="small">
            <InputLabel>{t('vacationDays')}</InputLabel>
            <Select
              multiple
              value={vacationDays}
              onChange={(event) => setVacationDays(typeof event.target.value === 'string' ? event.target.value.split(',') : event.target.value)}
              input={<OutlinedInput label={t('vacationDays')} />}
              renderValue={(selected) => <Stack direction="row" gap={0.5} flexWrap="wrap">{selected.map((day) => <Chip key={day} size="small" label={t(`day_${day}`)} />)}</Stack>}
            >
              {weekdays.map((day) => <MenuItem key={day} value={day}><Checkbox checked={vacationDays.includes(day)} /><ListItemText primary={t(`day_${day}`)} /></MenuItem>)}
            </Select>
          </FormControl>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={t('rateAmount')} type="number" slotProps={{ htmlInput: { min: 0, step: 'any' } }} value={rateAmount} onChange={(event) => setRateAmount(event.target.value)} />
            <FormControl fullWidth size="small">
              <InputLabel>{t('currency')}</InputLabel>
              <Select value={rateCurrency} label={t('currency')} onChange={(event) => setRateCurrency(event.target.value)}>
                {['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED'].map((currency) => <MenuItem key={currency} value={currency}>{currency}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl fullWidth size="small">
              <InputLabel>{t('rateUnit')}</InputLabel>
              <Select value={rateUnit} label={t('rateUnit')} onChange={(event) => setRateUnit(event.target.value)}>
                <MenuItem value="week">{t('weekly')}</MenuItem>
                <MenuItem value="hour">{t('hourly')}</MenuItem>
                <MenuItem value="day">{t('daily')}</MenuItem>
                <MenuItem value="month">{t('monthly')}</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          {employee && <Typography variant="caption" color="text.secondary">{t('employeeIdImmutable')}</Typography>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">{t('cancel')}</Button>
        <Button type="submit" form="employee-form" variant="contained" disabled={saving}>{saving ? t('saving') : t('save')}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default EmployeeForm;
