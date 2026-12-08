import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Stack from '../components/LayoutStack';
import { Button, Chip, FormControlLabel, Switch, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import ArchiveDialog from '../components/ArchiveDialog';
import EmployeeForm from '../components/EmployeeForm';
import PageHeader from '../components/PageHeader';
import RecordTable, { Column } from '../components/RecordTable';
import RecordToolbar from '../components/RecordToolbar';
import { multiBranchEnabled } from '../config';

interface Employee {
  id: string;
  employeeCode: string;
  fullName: string;
  email?: string | null;
  phone?: string;
  jobTitle?: string;
  department?: string;
  shiftStart?: string | null;
  shiftEnd?: string | null;
  rateAmount: number;
  rateUnit: string;
  rateCurrency: string;
  status: string;
  branch?: { id: string; name: string } | null;
}

const EmployeeList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [archiving, setArchiving] = useState<Employee | null>(null);
  const [query, setQuery] = useState('');
  const statusFilter = searchParams.get('status') || '';
  const visibleEmployees = statusFilter ? employees.filter((employee) => employee.status === statusFilter) : employees;

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get<Employee[]>('/employees');
      setEmployees(response.data);
    } catch {
      toast.error(t('loadFailed', { item: t('employees').toLowerCase() }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void fetchEmployees(); }, [fetchEmployees]);

  const handleArchive = async () => {
    if (!archiving) return;
    try {
      await api.delete(`/employees/${archiving.id}`);
      toast.success(t('employeeArchived'));
      setArchiving(null);
      void fetchEmployees();
    } catch {
      toast.error(t('archiveFailed'));
    }
  };

  const handleStatusToggle = useCallback(async (employee: Employee) => {
    try {
      await api.put(`/employees/${employee.id}`, { status: employee.status === 'active' ? 'inactive' : 'active' });
      toast.success(t(employee.status === 'active' ? 'employeeDeactivated' : 'employeeActivated'));
      void fetchEmployees();
    } catch {
      toast.error(t('saveFailed'));
    }
  }, [fetchEmployees, t]);

  const statusLabel = useCallback((status: string) => ({
    active: t('active'),
    inactive: t('inactive'),
    on_leave: t('onLeave'),
    archived: t('archived'),
  }[status] ?? status), [t]);

  const columns = useMemo<Column<Employee>[]>(() => [
    { key: 'employee', label: t('employees'), minWidth: 240, render: (employee) => <Stack spacing={0.5} sx={{ minWidth: 0 }}><Typography component={Link} to={`/employees/${employee.id}`} title={employee.fullName} noWrap fontWeight={700} sx={{ color: 'text.primary', textDecoration: 'none', '&:hover': { color: 'primary.main', textDecoration: 'underline' } }}>{employee.fullName}</Typography><Typography variant="caption" color="text.secondary" title={`${employee.employeeCode}${employee.email ? ` · ${employee.email}` : employee.phone ? ` · ${employee.phone}` : ''}`} noWrap>{employee.employeeCode}{employee.email ? ` · ${employee.email}` : employee.phone ? ` · ${employee.phone}` : ''}</Typography></Stack>, searchValue: (employee) => `${employee.fullName} ${employee.employeeCode} ${employee.email || ''} ${employee.phone || ''}` },
    { key: 'job', label: t('jobTitle'), minWidth: 200, render: (employee) => <Stack spacing={0.5} sx={{ minWidth: 0 }}><Typography variant="body2" title={employee.jobTitle || ''} noWrap>{employee.jobTitle || '—'}</Typography><Typography variant="caption" color="text.secondary" title={employee.department || ''} noWrap>{employee.department || ''}</Typography></Stack>, searchValue: (employee) => `${employee.jobTitle || ''} ${employee.department || ''}` },
    { key: 'shift', label: t('shift'), minWidth: 152, render: (employee) => <Typography variant="body2" dir="ltr" noWrap sx={{ fontFamily: 'monospace' }}>{employee.shiftStart && employee.shiftEnd ? `${employee.shiftStart} ? ${employee.shiftEnd}` : '?'}</Typography>, searchValue: (employee) => `${employee.shiftStart || ''} ${employee.shiftEnd || ''}` },
    ...(multiBranchEnabled ? [{ key: 'branch', label: t('branch'), render: (employee: Employee) => <Typography variant="body2">{employee.branch?.name || t('noBranch')}</Typography>, searchValue: (employee: Employee) => employee.branch?.name || '' }] : []),
    { key: 'rate', label: t('rateAmount'), minWidth: 184, render: (employee) => <Typography variant="body2" dir="ltr" noWrap fontWeight={650}>{new Intl.NumberFormat(undefined, { style: 'currency', currency: employee.rateCurrency || 'EGP', maximumFractionDigits: 2 }).format(employee.rateAmount)} <Typography component="span" variant="caption" color="text.secondary">/{t(employee.rateUnit === 'week' ? 'weekly' : employee.rateUnit === 'hour' ? 'hourly' : employee.rateUnit === 'day' ? 'daily' : 'monthly').toLowerCase()}</Typography></Typography> },
    { key: 'status', label: t('status'), minWidth: 160, render: (employee) => <Stack direction="row" spacing={0.5} alignItems="center"><Chip component={Link} to={`/employees?status=${employee.status}`} clickable size="small" label={statusLabel(employee.status)} color={employee.status === 'active' ? 'success' : employee.status === 'on_leave' ? 'warning' : 'default'} variant="outlined" /><FormControlLabel sx={{ m: 0, ml: 0.5 }} control={<Switch size="small" checked={employee.status === 'active'} onChange={() => { void handleStatusToggle(employee); }} slotProps={{ input: { 'aria-label': t(employee.status === 'active' ? 'deactivateEmployee' : 'activateEmployee') } }} />} label="" /></Stack> },
  ], [handleStatusToggle, statusLabel, t]);

  return (
    <>
      <PageHeader title={t('employees')} subtitle={t('employeesSubtitle')} />
      <RecordToolbar item={t('employees')} createLabel={t('addEmployee')} query={query} onQueryChange={setQuery} onCreate={() => { setEditing(null); setShowForm(true); }} />
      {statusFilter && <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.5 }}><Chip label={statusLabel(statusFilter)} color="primary" onDelete={() => navigate('/employees')} /><Button size="small" onClick={() => navigate('/employees')}>{t('clearFilters')}</Button></Stack>}
      <RecordTable rows={visibleEmployees} columns={columns} loading={loading} query={query} emptyLabel={t('employees')} onEdit={(employee) => { setEditing(employee); setShowForm(true); }} onArchive={setArchiving} />
      {showForm && <EmployeeForm employee={editing ?? undefined} onClose={() => setShowForm(false)} onSaved={() => { void fetchEmployees(); }} />}
      <ArchiveDialog open={Boolean(archiving)} onClose={() => setArchiving(null)} onConfirm={() => { void handleArchive(); }} />
    </>
  );
};

export default EmployeeList;
