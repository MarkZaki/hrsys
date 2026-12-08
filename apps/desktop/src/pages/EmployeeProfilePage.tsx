import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Stack from '../components/LayoutStack';
import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Grid, Typography } from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import SummarizeOutlined from '@mui/icons-material/SummarizeOutlined';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import EmployeeForm from '../components/EmployeeForm';
import PageHeader from '../components/PageHeader';

interface Employee { id: string; employeeCode: string; fullName: string; email?: string | null; phone?: string | null; jobTitle?: string | null; department?: string | null; status: string; hireDate?: string | null; shiftStart?: string | null; shiftEnd?: string | null; rateAmount?: number | null; rateUnit?: string | null; rateCurrency?: string | null; deviceUserId?: number | null; vacationDays?: string[]; }
const EmployeeProfilePage: React.FC = () => {
  const { id = '' } = useParams(); const { t } = useTranslation();
  const [employee, setEmployee] = useState<Employee | null>(null); const [editing, setEditing] = useState(false); const [loading, setLoading] = useState(true);
  const load = async () => { setLoading(true); try { const { data } = await api.get<Employee>(`/employees/${id}`); setEmployee(data); } catch { setEmployee(null); toast.error(t('loadFailed', { item: t('employees').toLowerCase() })); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, [id]);
  const rate = employee?.rateAmount == null ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency: employee.rateCurrency || 'EGP', maximumFractionDigits: 2 }).format(employee.rateAmount);
  const rateUnit = employee?.rateUnit === 'month' ? t('monthly') : employee?.rateUnit === 'day' ? t('daily') : employee?.rateUnit === 'hour' ? t('hourly') : t('weekly');
  const shift = employee?.shiftStart && employee.shiftEnd ? `${employee.shiftStart} – ${employee.shiftEnd}` : '—';
  return <>
    <PageHeader title={employee?.fullName || t('employeeProfile')} subtitle={employee?.jobTitle || t('employeeDetails')} action={employee ? <Button variant="contained" startIcon={<EditOutlined />} onClick={() => setEditing(true)}>{t('edit')}</Button> : undefined} />
    {loading ? <Box sx={{ minHeight: 240, display: 'grid', placeItems: 'center' }}><CircularProgress aria-label={t('loading')} /></Box> : !employee ? <Alert severity="error">{t('employeeProfileUnavailable')}</Alert> : <Stack spacing={2.5}>
      <Card><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2}><Box sx={{ width: 56, height: 56, display: 'grid', placeItems: 'center', borderRadius: '50%', bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 22, fontWeight: 700 }}>{employee.fullName.trim().charAt(0)}</Box><Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="h5" fontWeight={700}>{employee.fullName}</Typography><Typography color="text.secondary" dir="ltr" sx={{ textAlign: 'start', fontFamily: 'monospace' }}>{employee.employeeCode}{employee.jobTitle ? ` · ${employee.jobTitle}` : ''}</Typography></Box><Chip label={t(employee.status === 'on_leave' ? 'onLeave' : employee.status)} color={employee.status === 'active' ? 'success' : employee.status === 'on_leave' ? 'info' : 'default'} /></Stack></CardContent></Card>
      <Grid container spacing={2}><Grid size={{ xs: 12, md: 6 }}><Card sx={{ height: '100%' }}><CardContent><Typography variant="h6" sx={{ mb: 2 }}>{t('employeeContact')}</Typography><Stack spacing={1.5}><Detail label={t('email')} value={employee.email} /><Detail label={t('phone')} value={employee.phone} /><Detail label={t('department')} value={employee.department} /><Detail label={t('hireDate')} value={employee.hireDate ? <bdi dir="ltr">{new Date(employee.hireDate).toLocaleDateString()}</bdi> : null} /></Stack></CardContent></Card></Grid>
        <Grid size={{ xs: 12, md: 6 }}><Card sx={{ height: '100%' }}><CardContent><Typography variant="h6" sx={{ mb: 2 }}>{t('employeeSchedule')}</Typography><Stack spacing={1.5}><Detail label={t('shift')} value={<bdi dir="ltr">{shift}</bdi>} /><Detail label={t('deviceUserId')} value={employee.deviceUserId == null ? null : <bdi dir="ltr">{employee.deviceUserId}</bdi>} /><Detail label={t('rateAmount')} value={<><bdi dir="ltr">{rate}</bdi> / {rateUnit}</>} /><Detail label={t('vacationDays')} value={employee.vacationDays?.map((day) => t(`day_${day.toLowerCase().slice(0, 3)}`)).join(', ') || null} /></Stack></CardContent></Card></Grid></Grid>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}><Button component={Link} to={`/attendance?employeeId=${employee.id}`} variant="outlined" startIcon={<FactCheckOutlined />}>{t('viewAttendance')}</Button><Button component={Link} to={`/reports?employeeId=${employee.id}`} variant="outlined" startIcon={<SummarizeOutlined />}>{t('viewReports')}</Button></Stack>
    </Stack>}
    {editing && employee && <EmployeeForm employee={employee as never} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); void load(); }} />}
  </>;
};
const Detail: React.FC<{label:string;value?:React.ReactNode|null}> = ({label,value}) => <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={3}><Typography color="text.secondary" sx={{ flexShrink: 0 }}>{label}</Typography><Typography sx={{ minWidth: 0, textAlign: 'end', overflowWrap: 'anywhere', '& bdi': { direction: 'ltr', unicodeBidi: 'isolate', display: 'inline-block' } }}>{value || '—'}</Typography></Stack>;
export default EmployeeProfilePage;
