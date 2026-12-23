import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, CardContent, Chip, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import PaidOutlined from '@mui/icons-material/PaidOutlined';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import { formatDate, formatMoney, formatNumber, formatTime } from '../format';
import { DurationUnit, formatDuration, getDurationUnit, setDurationUnit } from '../duration';
import DurationUnitSelect from '../components/DurationUnitSelect';

type Employee = { employeeId: string; employeeCode: string; fullName: string; currency: string; baseAmount: number; deductions: number; additions: number; netAmount: number; daysPresent: number; absentWithPermission: number; absentWithoutPermission: number; leaves: number; lateDays: number; lateMinutes: number; earlyDepartureDays: number; earlyDepartureMinutes: number; earlyArrivalDays: number; earlyArrivalMinutes: number; overtimeMinutes: number; attendance: Array<{ id: string; date: string; status: string; punchIn: string | null; punchOut: string | null; lateMinutes: number; earlyOutMinutes: number; overtimeMinutes: number }>; days: Array<{ date: string; status: string; punchIn: string | null; punchOut: string | null; shiftStart: string | null; shiftEnd: string | null; lateMinutes: number; earlyMinutes: number; earlyOutMinutes: number; overtimeMinutes: number }> };
type Overall = { from: string; to: string; employeeCount: number; employees: Employee[]; totalsByCurrency: Array<{ currency: string; amount: number }> };
type EmployeeOption = { id: string; fullName: string; employeeCode: string };
const today = new Date(); const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const fromDefault = new Date(today); fromDefault.setDate(today.getDate() - 6);
const formatPunchTime = (value: string | null) => value ? formatTime(value) : 'â€”';

export default function ReportsPage() {
  const { t, i18n } = useTranslation();
  const [durationUnit, setDurationUnitState] = useState<DurationUnit>(() => getDurationUnit('reports'));
  const changeDurationUnit = (unit: DurationUnit) => { setDurationUnit('reports', unit); setDurationUnitState(unit); };
  const [from, setFrom] = useState(dateString(fromDefault)); const [to, setTo] = useState(dateString(today));
  const [employeeId, setEmployeeId] = useState(''); const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [report, setReport] = useState<Overall | null>(null); const [detail, setDetail] = useState<Employee | null>(null);
  const [reportView, setReportView] = useState<'attendance' | 'lateness' | 'absence' | 'payroll'>('attendance');
  const load = async () => { const result = await api.get<Overall>('/reports/overall', { params: { from, to } }); setReport(result.data); };
  useEffect(() => { void Promise.all([api.get<EmployeeOption[]>('/employees').then((r) => setEmployees(r.data)), load()]).catch(() => toast.error(t('reportsLoadError'))); }, [from, to, t]);
  useEffect(() => { if (!employeeId) { setDetail(null); return; } void api.get<Employee>('/reports/employee', { params: { from, to, employeeId } }).then((r) => setDetail(r.data)).catch(() => { setDetail(null); toast.error(t('reportsLoadError')); }); }, [employeeId, from, to, t]);
  const download = async (path: string, name: string) => { try { const result = await api.get(path, { params: { from, to, unit: durationUnit, ...(path.includes('employee') ? { employeeId } : {}), lang: i18n.language }, responseType: 'blob' }); const url = URL.createObjectURL(result.data); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url); } catch { toast.error(t('reportsExportError')); } };
  const totals = report?.employees.reduce((sum, row) => ({ present: sum.present + row.daysPresent, absent: sum.absent + row.absentWithPermission + row.absentWithoutPermission, late: sum.late + row.lateMinutes, overtime: sum.overtime + row.overtimeMinutes }), { present: 0, absent: 0, late: 0, overtime: 0 }) || { present: 0, absent: 0, late: 0, overtime: 0 };
  const chartItems = reportView === 'attendance' ? [{ label: t('daysPresent'), value: totals.present }, { label: t('absent'), value: totals.absent }] : reportView === 'lateness' ? [{ label: t('attendance_late'), value: totals.late }] : reportView === 'absence' ? [{ label: t('absent'), value: totals.absent }, { label: t('leave'), value: report?.employees.reduce((sum, row) => sum + row.leaves, 0) || 0 }] : (report?.totalsByCurrency.flatMap(({ currency }) => [{ label: `${t('reportDeductions')} · ${currency}`, currency, value: report.employees.filter((row) => row.currency === currency).reduce((sum, row) => sum + row.deductions, 0) }, { label: `${t('payrollAdditions')} · ${currency}`, currency, value: report.employees.filter((row) => row.currency === currency).reduce((sum, row) => sum + row.additions, 0) }]) || []);
  const maxChartValue = Math.max(1, ...chartItems.map((item) => item.value));
  return <>
    <PageHeader title={t('reportsTitle')} subtitle={t('reportsSubtitle')} />
    <SectionCard sx={{ mb: 2 }} contentSx={{ p: { xs: 2, sm: 3 } }}>
    <Stack spacing={1.5}>
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
      <TextField type="date" label={t('reportFrom')} value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1, minWidth: 0 }} />
      <TextField type="date" label={t('reportTo')} value={to} onChange={(e) => setTo(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1, minWidth: 0 }} />
      <TextField select label={t('employees')} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} sx={{ flex: 1, minWidth: 0 }}><MenuItem value="">{t('allEmployees')}</MenuItem>{employees.map((e) => <MenuItem key={e.id} value={e.id}>{e.fullName} Â· {e.employeeCode}</MenuItem>)}</TextField>
      <DurationUnitSelect value={durationUnit} onChange={changeDurationUnit} />
    </Stack>
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<DownloadRounded />} variant="outlined" onClick={() => void download('/reports/export.csv', 'hr-report.csv')}>{t('exportCsv')}</Button>
      <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<DownloadRounded />} variant="outlined" onClick={() => void download('/reports/export.xlsx', 'hr-report.xlsx')}>{t('exportXlsx')}</Button>
      <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<DownloadRounded />} variant="outlined" onClick={() => void download('/reports/combined.pdf', 'hr-report.pdf')}>{t('exportCombinedPdf')}</Button>
      <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<DownloadRounded />} variant="outlined" onClick={() => void download('/reports/export.zip', 'hr-reports.zip')}>{t('exportBulkPdf')}</Button>
      {employeeId && <Button sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<DownloadRounded />} variant="contained" onClick={() => void download('/reports/employee.pdf', 'employee-report.pdf')}>{t('exportEmployeePdf')}</Button>}
    </Stack>
    </Stack>
    </SectionCard>
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
      {([
        ['attendance', 'reportHubAttendance', 'reportHubAttendanceHelp', <FactCheckOutlined key="attendance" />],
        ['lateness', 'reportHubLateness', 'reportHubLatenessHelp', <ScheduleOutlined key="lateness" />],
        ['absence', 'reportHubAbsence', 'reportHubAbsenceHelp', <EventBusyOutlined key="absence" />],
        ['payroll', 'reportHubPayroll', 'reportHubPayrollHelp', <PaidOutlined key="payroll" />],
      ] as const).map(([key, title, help, icon]) => <Card key={key} component="button" onClick={() => setReportView(key)} aria-pressed={reportView === key} sx={{ flex: 1, textAlign: 'start', cursor: 'pointer', color: 'text.primary', borderColor: reportView === key ? 'primary.main' : 'divider', p: 2, backgroundColor: reportView === key ? 'action.selected' : 'background.paper' }}><Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>{icon}<Typography fontWeight={700}>{t(title)}</Typography></Stack><Typography variant="caption" color="text.secondary">{t(help)}</Typography></Card>)}
    </Stack>
      <Card sx={{ mb: 2 }}><CardContent><Typography variant="h6" sx={{ mb: 1 }}>{t('reportVisualSummary')}</Typography><Stack spacing={1.25}>{chartItems.map((item) => <Stack key={item.label} spacing={0.5}><Stack direction="row" sx={{ justifyContent: 'space-between' }}><Typography variant="body2">{item.label}</Typography><Typography variant="body2" fontWeight={700}>{reportView === 'payroll' ? formatMoney(item.value, item.currency || 'EGP') : reportView === 'lateness' ? `${formatDuration(item.value, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)}` : `${formatNumber(item.value)} ${t('unitDays')}`}</Typography></Stack><LinearProgress aria-label={item.label} variant="determinate" value={item.value / maxChartValue * 100} sx={{ height: 8, borderRadius: 4 }} /></Stack>)}</Stack></CardContent></Card>
    <Stack direction="row" gap={1.5} sx={{ flexWrap: 'wrap', mb: 2 }}>
      {report?.totalsByCurrency.map((total) => <Card key={total.currency} sx={{ minWidth: 200 }}><CardContent><Typography variant="caption">{t('reportTotalNet')} Â· {total.currency}</Typography><Typography variant="h5" fontWeight={750}>{formatMoney(total.amount, total.currency)}</Typography><Typography variant="caption" color="text.secondary">{t('employeesIncluded', { count: report.employeeCount })}</Typography></CardContent></Card>)}
    </Stack>
    {detail ? <>
      <Typography variant="h6" fontWeight={750} sx={{ mb: 1 }}>{detail.fullName} Â· {detail.employeeCode}</Typography>
      <Stack direction="row" gap={1} sx={{ flexWrap: 'wrap', mb: 2 }}><Chip label={`${t('daysPresent')}: ${detail.daysPresent}`} /><Chip label={`${t('absent')}: ${detail.absentWithPermission + detail.absentWithoutPermission} (${t('withPermission')}: ${detail.absentWithPermission}, ${t('withoutPermission')}: ${detail.absentWithoutPermission})`} /><Chip label={`${t('leave')}: ${detail.leaves}`} /><Chip label={`${t('attendance_late')}: ${detail.lateDays} / ${formatDuration(detail.lateMinutes, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)}`} /><Chip label={`${t('attendance_early_departure')}: ${detail.earlyDepartureDays} / ${formatDuration(detail.earlyDepartureMinutes, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)}`} /><Chip label={`${t('attendance_early_arrival')}: ${detail.earlyArrivalDays} / ${formatDuration(detail.earlyArrivalMinutes, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)}`} /><Chip label={`${t('attendance_overtime')}: ${formatDuration(detail.overtimeMinutes, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)}`} /><Chip label={`${t('reportDeductions')}: ${detail.deductions} ${detail.currency}`} /><Chip color="primary" label={`${t('reportNetPay')}: ${detail.netAmount} ${detail.currency}`} /></Stack>
      <SectionCard contentSx={{ p: 0, '&:last-child': { pb: 0 } }}><TableContainer sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>{t('reportDate')}</TableCell><TableCell>{t('attendanceStatus')}</TableCell><TableCell>{t('shift')}</TableCell><TableCell>{t('checkIn')}</TableCell><TableCell>{t('checkOut')}</TableCell><TableCell>{t('attendanceMinutes')} ({t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)})</TableCell></TableRow></TableHead><TableBody>{detail.days.map((day) => <TableRow key={`${day.date}-${day.status}`}><TableCell>{formatDate(`${day.date}T00:00:00`)}</TableCell><TableCell>{t(`attendance_${day.status}`)}</TableCell><TableCell>{formatPunchTime(day.shiftStart)}â€“{formatPunchTime(day.shiftEnd)}</TableCell><TableCell>{formatPunchTime(day.punchIn)}</TableCell><TableCell>{formatPunchTime(day.punchOut)}</TableCell><TableCell>{t('attendanceLateShort')} {formatDuration(day.lateMinutes, durationUnit)} Â· {t('attendanceEarlyOutShort')} {formatDuration(day.earlyOutMinutes, durationUnit)} Â· {t('attendance_early_arrival')} {formatDuration(day.earlyMinutes, durationUnit)} Â· {t('attendanceOvertimeShort')} {formatDuration(day.overtimeMinutes, durationUnit)}</TableCell></TableRow>)}</TableBody></Table></TableContainer></SectionCard>
    </> : report && <SectionCard contentSx={{ p: 0, '&:last-child': { pb: 0 } }}><TableContainer sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>{t('employees')}</TableCell><TableCell>{t('daysPresent')}</TableCell><TableCell>{t('absent')}</TableCell><TableCell>{t('reportDeductions')}</TableCell><TableCell>{t('reportNetPay')}</TableCell></TableRow></TableHead><TableBody>{report.employees.map((row) => <TableRow hover key={row.employeeId} onClick={() => setEmployeeId(row.employeeId)} sx={{ cursor: 'pointer' }}><TableCell>{row.fullName}<br /><small>{row.employeeCode}</small></TableCell><TableCell>{formatNumber(row.daysPresent)}</TableCell><TableCell>{formatNumber(row.absentWithPermission + row.absentWithoutPermission)}</TableCell><TableCell>{formatMoney(row.deductions, row.currency)}</TableCell><TableCell>{formatMoney(row.netAmount, row.currency)}</TableCell></TableRow>)}</TableBody></Table></TableContainer></SectionCard>}
  </>;
}



