import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import Stack from '../components/LayoutStack';
import { Button, Card, CardContent, Chip, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';

type Employee = { employeeId: string; employeeCode: string; fullName: string; currency: string; baseAmount: number; deductions: number; additions: number; netAmount: number; daysPresent: number; absentWithPermission: number; absentWithoutPermission: number; leaves: number; lateDays: number; lateMinutes: number; earlyDepartureDays: number; earlyDepartureMinutes: number; earlyArrivalDays: number; earlyArrivalMinutes: number; overtimeMinutes: number; attendance: Array<{ id: string; date: string; status: string; punchIn: string | null; punchOut: string | null; lateMinutes: number; earlyOutMinutes: number; overtimeMinutes: number }>; days: Array<{ date: string; status: string; punchIn: string | null; punchOut: string | null; shiftStart: string | null; shiftEnd: string | null; lateMinutes: number; earlyMinutes: number; earlyOutMinutes: number; overtimeMinutes: number }> };
type Overall = { from: string; to: string; employeeCount: number; employees: Employee[]; totalsByCurrency: Array<{ currency: string; amount: number }> };
type EmployeeOption = { id: string; fullName: string; employeeCode: string };
const today = new Date(); const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const fromDefault = new Date(today); fromDefault.setDate(today.getDate() - 6);
const formatTime = (value: string | null) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

export default function ReportsPage() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const [from, setFrom] = useState(dateString(fromDefault)); const [to, setTo] = useState(dateString(today));
  const [employeeId, setEmployeeId] = useState(searchParams.get('employeeId') || ''); const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [report, setReport] = useState<Overall | null>(null); const [detail, setDetail] = useState<Employee | null>(null);
  const load = async () => { const result = await api.get<Overall>('/reports/overall', { params: { from, to } }); setReport(result.data); };
  useEffect(() => { void Promise.all([api.get<EmployeeOption[]>('/employees').then((r) => setEmployees(r.data)), load()]).catch(() => toast.error(t('reportsLoadError'))); }, [from, to, t]);
  useEffect(() => { if (!employeeId) { setDetail(null); return; } void api.get<Employee>('/reports/employee', { params: { from, to, employeeId } }).then((r) => setDetail(r.data)).catch(() => { setDetail(null); toast.error(t('reportsLoadError')); }); }, [employeeId, from, to, t]);
  const download = async (path: string, name: string) => { try { const result = await api.get(path, { params: { from, to, ...(path.includes('employee') ? { employeeId } : {}), lang: i18n.language }, responseType: 'blob' }); const url = URL.createObjectURL(result.data); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url); } catch { toast.error(t('reportsExportError')); } };
  return <>
    <PageHeader title={t('reportsTitle')} subtitle={t('reportsSubtitle')} />
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ mb: 2 }}>
      <TextField type="date" label={t('reportFrom')} value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: '1 1 168px', minWidth: 168, maxWidth: 220 }} />
      <TextField type="date" label={t('reportTo')} value={to} onChange={(e) => setTo(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: '1 1 168px', minWidth: 168, maxWidth: 220 }} />
      <TextField select label={t('employees')} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} sx={{ flex: '1 1 230px', minWidth: 230 }}><MenuItem value="">{t('allEmployees')}</MenuItem>{employees.map((e) => <MenuItem key={e.id} value={e.id}>{e.fullName} · {e.employeeCode}</MenuItem>)}</TextField>
      <Button sx={{ minWidth: 108, flexShrink: 0 }} startIcon={<DownloadOutlined />} variant="outlined" onClick={() => void download('/reports/export.csv', 'hr-report.csv')}>{t('exportCsv')}</Button>
      <Button sx={{ minWidth: 116, flexShrink: 0 }} startIcon={<DownloadOutlined />} variant="outlined" onClick={() => void download('/reports/export.xlsx', 'hr-report.xlsx')}>{t('exportXlsx')}</Button>
      <Button sx={{ minWidth: 132, flexShrink: 0 }} startIcon={<DownloadOutlined />} variant="outlined" onClick={() => void download('/reports/combined.pdf', 'hr-report.pdf')}>{t('exportCombinedPdf')}</Button>
      <Button sx={{ minWidth: 132, flexShrink: 0 }} startIcon={<DownloadOutlined />} variant="outlined" onClick={() => void download('/reports/export.zip', 'hr-reports.zip')}>{t('exportBulkPdf')}</Button>
      {employeeId && <Button sx={{ minWidth: 132, flexShrink: 0 }} startIcon={<DownloadOutlined />} variant="contained" onClick={() => void download('/reports/employee.pdf', 'employee-report.pdf')}>{t('exportEmployeePdf')}</Button>}
    </Stack>
    <Stack direction="row" flexWrap="wrap" gap={1.5} sx={{ mb: 2 }}>
      {report?.totalsByCurrency.map((total) => <Card key={total.currency} sx={{ minWidth: 200, borderRadius: 3 }}><CardContent><Typography variant="caption">{t('reportTotalNet')} · {total.currency}</Typography><Typography variant="h5" fontWeight={750}>{new Intl.NumberFormat(i18n.language, { style: 'currency', currency: total.currency }).format(total.amount)}</Typography><Typography variant="caption" color="text.secondary">{t('employeesIncluded', { count: report.employeeCount })}</Typography></CardContent></Card>)}
    </Stack>
    {detail ? <>
      <Typography variant="h6" fontWeight={750} sx={{ mb: 1 }}>{detail.fullName} · {detail.employeeCode}</Typography>
      <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}><Chip label={`${t('daysPresent')}: ${detail.daysPresent}`} /><Chip label={`${t('absent')}: ${detail.absentWithPermission + detail.absentWithoutPermission} (${t('withPermission')}: ${detail.absentWithPermission}, ${t('withoutPermission')}: ${detail.absentWithoutPermission})`} /><Chip label={`${t('leave')}: ${detail.leaves}`} /><Chip label={`${t('attendance_late')}: ${detail.lateDays} / ${detail.lateMinutes} ${t('unitMinutes')}`} /><Chip label={`${t('attendance_early_departure')}: ${detail.earlyDepartureDays} / ${detail.earlyDepartureMinutes} ${t('unitMinutes')}`} /><Chip label={`${t('attendance_early_arrival')}: ${detail.earlyArrivalDays} / ${detail.earlyArrivalMinutes} ${t('unitMinutes')}`} /><Chip label={`${t('attendance_overtime')}: ${(detail.overtimeMinutes / 60).toFixed(2)} ${t('unitHours')}`} /><Chip label={`${t('reportDeductions')}: ${detail.deductions} ${detail.currency}`} /><Chip color="primary" label={`${t('reportNetPay')}: ${detail.netAmount} ${detail.currency}`} /></Stack>
      <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 3 }}><Table size="small"><TableHead><TableRow><TableCell>{t('reportDate')}</TableCell><TableCell>{t('attendanceStatus')}</TableCell><TableCell>{t('shift')}</TableCell><TableCell>{t('checkIn')}</TableCell><TableCell>{t('checkOut')}</TableCell><TableCell>{t('attendanceMinutes')}</TableCell></TableRow></TableHead><TableBody>{detail.days.map((day) => <TableRow key={`${day.date}-${day.status}`}><TableCell>{day.date}</TableCell><TableCell>{t(`attendance_${day.status}`)}</TableCell><TableCell>{formatTime(day.shiftStart)}–{formatTime(day.shiftEnd)}</TableCell><TableCell>{formatTime(day.punchIn)}</TableCell><TableCell>{formatTime(day.punchOut)}</TableCell><TableCell>{t('attendanceLateShort')} {day.lateMinutes} · {t('attendanceEarlyOutShort')} {day.earlyOutMinutes} · {t('attendance_early_arrival')} {day.earlyMinutes} · {t('attendanceOvertimeShort')} {day.overtimeMinutes}</TableCell></TableRow>)}</TableBody></Table></TableContainer>
    </> : report && <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 3 }}><Table size="small" sx={{ minWidth: 960 }}><TableHead><TableRow><TableCell>{t('employees')}</TableCell><TableCell>{t('daysPresent')}</TableCell><TableCell>{t('absent')}</TableCell><TableCell>{t('reportDeductions')}</TableCell><TableCell>{t('reportNetPay')}</TableCell></TableRow></TableHead><TableBody>{report.employees.map((row) => <TableRow hover key={row.employeeId} onClick={() => setEmployeeId(row.employeeId)} sx={{ cursor: 'pointer' }}><TableCell><Link to={`/employees/${row.employeeId}`} onClick={(event) => event.stopPropagation()} title={row.fullName} style={{ display: 'inline-block', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom' }}>{row.fullName}</Link><br /><small dir="ltr">{row.employeeCode}</small></TableCell><TableCell>{row.daysPresent}</TableCell><TableCell>{row.absentWithPermission + row.absentWithoutPermission}</TableCell><TableCell dir="ltr" sx={{ whiteSpace: 'nowrap' }}>{row.deductions} {row.currency}</TableCell><TableCell dir="ltr" sx={{ whiteSpace: 'nowrap' }}>{row.netAmount} {row.currency}</TableCell></TableRow>)}</TableBody></Table></TableContainer>}
  </>;
}
