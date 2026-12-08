import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';

type RecordRow = { employeeId: string; employeeCode: string; fullName: string; shiftStart: string | null; shiftEnd: string | null; punchIn: string | null; punchOut: string | null; status: string; earlyMinutes: number; lateMinutes: number; earlyOutMinutes: number; overtimeMinutes: number; closed: boolean };
type Employee = { id: string; fullName: string; employeeCode: string };
const localToday = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
const time = (value: string | null) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

export default function AttendancePage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [date, setDate] = useState(localToday()); const [employeeId, setEmployeeId] = useState(''); const [status, setStatus] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]); const [employees, setEmployees] = useState<Employee[]>([]);
  const [edit, setEdit] = useState<RecordRow | null>(null); const [punchIn, setPunchIn] = useState(''); const [punchOut, setPunchOut] = useState(''); const [reason, setReason] = useState('');
  const load = async () => {
    const [result, people] = await Promise.all([api.get('/attendance', { params: { date, employeeId: employeeId || undefined, status: status || undefined } }), api.get<Employee[]>('/employees')]);
    setRows(result.data.records); setEmployees(people.data);
  };
  useEffect(() => {
    const targetDate = searchParams.get('date'); const targetEmployee = searchParams.get('employeeId');
    if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) setDate(targetDate);
    if (targetEmployee) setEmployeeId(targetEmployee);
  }, [searchParams]);
  useEffect(() => { void load().catch(() => toast.error(t('attendanceLoadError'))); }, [date, employeeId, status]);
  const openCorrection = (row: RecordRow) => { setEdit(row); setPunchIn(row.punchIn ? new Date(row.punchIn).toISOString().slice(0, 16) : ''); setPunchOut(row.punchOut ? new Date(row.punchOut).toISOString().slice(0, 16) : ''); setReason(''); };
  const saveCorrection = async () => {
    if (!edit || !reason.trim()) return;
    try { await api.post('/attendance/corrections', { employeeId: edit.employeeId, date, punchIn: punchIn ? new Date(punchIn).toISOString() : null, punchOut: punchOut ? new Date(punchOut).toISOString() : null, reason }); toast.success(t('attendanceCorrectionSaved')); setEdit(null); await load(); }
    catch { toast.error(t('attendanceCorrectionError')); }
  };
  return <>
    <PageHeader title={t('attendanceTitle')} subtitle={t('attendanceSubtitle')} />
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
      <TextField type="date" label={t('attendanceDate')} value={date} onChange={(e) => setDate(e.target.value)} InputLabelProps={{ shrink: true }} />
      <TextField select label={t('employees')} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} sx={{ minWidth: 200 }}><MenuItem value="">{t('allEmployees')}</MenuItem>{employees.map((e) => <MenuItem key={e.id} value={e.id}>{e.fullName} · {e.employeeCode}</MenuItem>)}</TextField>
      <TextField select label={t('attendanceStatus')} value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 180 }}><MenuItem value="">{t('allStatuses')}</MenuItem>{['on_time', 'early_arrival', 'late', 'early_departure', 'overtime', 'absent', 'incomplete', 'leave', 'day_off', 'unassigned'].map((s) => <MenuItem key={s} value={s}>{t(`attendance_${s}`)}</MenuItem>)}</TextField>
    </Stack>
    <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper' }}><Table size="small"><TableHead><TableRow><TableCell>{t('employees')}</TableCell><TableCell>{t('shift')}</TableCell><TableCell>{t('checkIn')}</TableCell><TableCell>{t('checkOut')}</TableCell><TableCell>{t('attendanceStatus')}</TableCell><TableCell>{t('attendanceMinutes')}</TableCell><TableCell /></TableRow></TableHead><TableBody>
      {rows.map((row) => <TableRow key={row.employeeId} hover><TableCell>{row.fullName}<br /><small>{row.employeeCode}</small></TableCell><TableCell>{time(row.shiftStart)}–{time(row.shiftEnd)}</TableCell><TableCell>{time(row.punchIn)}</TableCell><TableCell>{time(row.punchOut)}</TableCell><TableCell><Chip size="small" color={row.status === 'late' || row.status === 'absent' || row.status === 'incomplete' ? 'warning' : row.status === 'on_time' || row.status === 'overtime' ? 'success' : 'default'} label={t(`attendance_${row.status}`)} /></TableCell><TableCell>{row.lateMinutes ? `${t('attendanceLateShort')} ${row.lateMinutes} · ` : ''}{row.earlyOutMinutes ? `${t('attendanceEarlyOutShort')} ${row.earlyOutMinutes} · ` : ''}{row.overtimeMinutes ? `${t('attendanceOvertimeShort')} ${row.overtimeMinutes}` : '—'}</TableCell><TableCell><Button size="small" disabled={row.closed} onClick={() => openCorrection(row)}>{t('correct')}</Button></TableCell></TableRow>)}
      {!rows.length && <TableRow><TableCell colSpan={7} align="center">{t('attendanceNoRows')}</TableCell></TableRow>}
    </TableBody></Table></TableContainer>
    <Dialog open={Boolean(edit)} onClose={() => setEdit(null)} fullWidth maxWidth="sm"><DialogTitle>{t('attendanceCorrectTitle')}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><TextField type="datetime-local" label={t('checkIn')} value={punchIn} onChange={(e) => setPunchIn(e.target.value)} InputLabelProps={{ shrink: true }} /><TextField type="datetime-local" label={t('checkOut')} value={punchOut} onChange={(e) => setPunchOut(e.target.value)} InputLabelProps={{ shrink: true }} /><TextField required multiline minRows={2} label={t('attendanceReason')} value={reason} onChange={(e) => setReason(e.target.value)} /></Stack></DialogContent><DialogActions><Button onClick={() => setEdit(null)}>{t('cancel')}</Button><Button variant="contained" disabled={!reason.trim()} onClick={() => void saveCorrection()}>{t('save')}</Button></DialogActions></Dialog>
  </>;
}
