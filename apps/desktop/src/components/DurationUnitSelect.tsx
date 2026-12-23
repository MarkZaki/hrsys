import React from 'react';
import { MenuItem, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { DURATION_UNITS, DurationUnit } from '../duration';

export default function DurationUnitSelect({ value, onChange, size = 'small' }: { value: DurationUnit; onChange: (unit: DurationUnit) => void; size?: 'small' | 'medium' }) {
  const { t } = useTranslation();
  return <TextField select size={size} label={t('durationDisplayUnit')} value={value} onChange={(event) => onChange(event.target.value as DurationUnit)} sx={{ minWidth: 128 }}>
    {DURATION_UNITS.map((unit) => <MenuItem key={unit} value={unit}>{t(unit === 'clock' ? 'unitClock' : `unit${unit[0].toUpperCase()}${unit.slice(1)}`)}</MenuItem>)}
  </TextField>;
}
