import React from 'react';
import { Chip, ChipProps } from '@mui/material';

const chipColor: Record<string, ChipProps['color']> = {
  on_time: 'success', early_arrival: 'secondary', late: 'warning', early_departure: 'warning',
  overtime: 'secondary', absent: 'error', incomplete: 'warning', leave: 'info', day_off: 'default', unassigned: 'default',
};

interface StatusBadgeProps extends Omit<ChipProps, 'color' | 'label'> { status: string; label: React.ReactNode; }
const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, ...props }) => <Chip size="small" color={chipColor[status] || 'default'} label={label} {...props} />;
export default StatusBadge;
