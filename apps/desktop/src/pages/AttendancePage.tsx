import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDateTime, formatTime, formatNumber } from '../format';
import { DurationUnit, formatDuration, getDurationUnit, setDurationUnit } from '../duration';
import DurationUnitSelect from '../components/DurationUnitSelect';
import { Alert, Autocomplete, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';

type Punch = { id: string; punchedAt: string; source: string; reason?: string | null; note?: string | null; createdById?: string | null; createdByName?: string | null; confirmedByDeviceId?: string | null };
type RecordRow = { employeeId: string; employeeCode: string; fullName: string; shiftStart: string | null; shiftEnd: string | null; punchIn: string | null; punchOut: string | null; status: string; earlyMinutes: number; lateMinutes: number; earlyOutMinutes: number; overtimeMinutes: number; punches?: Punch[]; absenceNotified?: boolean; closed: boolean };
type Employee = { id: string; fullName: string; employeeCode: string; status?: string };
type Device = { id: string; serialNumber: string; status: string; isSimulator?: boolean };
type Conflict = { manualPunch: Punch; devicePunch: Punch & { device?: { serialNumber: string } }; differenceMinutes: number; employee: Employee };
type Audit = { id: string; action: string; reason: string; oldValue?: unknown; newValue?: unknown; actorId?: string | null; actorName?: string | null; createdAt: string };
const localToday = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
const localField = (date: string) => { const d = new Date(date); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const time = (value: string | null) => value ? formatTime(value) : 'â€”';
const reasons = ['device_down', 'forgot_to_punch', 'fingerprint_not_read', 'field_work', 'other'];
const reasonKey = (reason: string) => ({ device_down: 'reasonDeviceDown', forgot_to_punch: 'reasonForgot', fingerprint_not_read: 'reasonFingerprint', field_work: 'reasonFieldWork', other: 'reasonOther' } as Record<string, string>)[reason] || reason;
const statusColor = (status: string): 'success' | 'warning' | 'error' | 'info' | 'default' => status === 'on_time' || status === 'early_arrival' ? 'success' : status === 'late' || status === 'early_departure' || status === 'overtime' ? 'warning' : status === 'absent' ? 'error' : status === 'leave' ? 'info' : 'default';

export default function AttendancePage() {
  const { t } = useTranslation(); const navigate = useNavigate(); const [searchParams] = useSearchParams();
  const [durationUnit, setDurationUnitState] = useState<DurationUnit>(() => getDurationUnit('attendance'));
  const changeDurationUnit = (unit: DurationUnit) => { setDurationUnit('attendance', unit); setDurationUnitState(unit); };
  const initialDate = searchParams.get('date'); const initialEmployeeId = searchParams.get('employeeId');
  const [date, setDate] = useState(initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : localToday()); const [employeeId, setEmployeeId] = useState(initialEmployeeId || ''); const [status, setStatus] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]); const [employees, setEmployees] = useState<Employee[]>([]); const [devices, setDevices] = useState<Device[]>([]);
  const loadGeneration = useRef(0);
  const [addOpen, setAddOpen] = useState(false); const [addEmployee, setAddEmployee] = useState<Employee | null>(null); const [punchedAt, setPunchedAt] = useState(''); const [punchType, setPunchType] = useState('auto'); const [reason, setReason] = useState('device_down'); const [note, setNote] = useState(''); const [editPunch, setEditPunch] = useState<Punch | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false); const [bulkText, setBulkText] = useState(''); const [bulkPreview, setBulkPreview] = useState<Array<{ employeeId: string; date: string; punchedAt: string; note?: string }> | null>(null);
  const [auditOpen, setAuditOpen] = useState(false); const [audit, setAudit] = useState<Audit[]>([]); const [auditEmployee, setAuditEmployee] = useState(''); const [conflictsOpen, setConflictsOpen] = useState(false); const [conflicts, setConflicts] = useState<Conflict[]>([]); const [conflictReason, setConflictReason] = useState('');
  const [statusOpen, setStatusOpen] = useState(false); const [groupStatus, setGroupStatus] = useState('absent'); const [absenceNotified, setAbsenceNotified] = useState(false);
  const activeEmployees = useMemo(() => employees.filter((employee) => !employee.status || employee.status === 'active'), [employees]);
  const load = async () => {
    const generation = ++loadGeneration.current;
    const [result, people, deviceResult] = await Promise.all([api.get('/attendance', { params: { date, employeeId: employeeId || undefined, status: status || undefined } }), api.get<Employee[]>('/employees'), api.get<Device[]>('/devices')]);
    if (generation !== loadGeneration.current) return;
    setRows(result.data.records); setEmployees(people.data); setDevices(deviceResult.data.filter((device) => device.status !== 'archived'));
  };

  useEffect(() => { void load().catch(() => toast.error(t('attendanceLoadError'))); }, [date, employeeId, status]);
  const openAdd = (employee?: Employee) => { setAddEmployee(employee ?? null); setPunchedAt(localField(new Date().toISOString())); setPunchType('auto'); setReason('device_down'); setNote(''); setAddOpen(true); };
  const savePunch = async () => {
    if (!addEmployee || !punchedAt || !reason) return;
    try { await api.post('/attendance/punches', { employeeId: addEmployee.id, date, punchedAt: new Date(punchedAt).toISOString(), type: punchType, reason, note }); toast.success(t('attendanceAdded')); setAddOpen(false); await load(); }
    catch { toast.error(t('attendanceAddError')); }
  };
  const saveEdit = async () => {
    if (!editPunch || !punchedAt || !reason) return;
    try { await api.post(`/attendance/punches/${editPunch.id}/edit`, { date, punchedAt: new Date(punchedAt).toISOString(), type: punchType, reason, note }); setEditPunch(null); await load(); }
    catch { toast.error(t('attendanceAddError')); }
  };
  const voidPunch = async (punch: Punch) => {
    const reasonText = window.prompt(t('voidPunch') + ' â€” ' + t('attendanceReason'));
    if (!reasonText?.trim()) return;
    try { await api.post(`/attendance/punches/${punch.id}/void`, { date, reason: reasonText.trim() }); await load(); }
    catch { toast.error(t('attendanceAddError')); }
  };
  const fillVisible = async () => {
    if (!rows.length) return;
    try { const result = await api.post('/attendance/fill-from-shift', { employeeIds: rows.map((row) => row.employeeId), date, reason: 'device_down' }); toast.success(t('fillShiftDone', { count: result.data.created / 2 })); await load(); }
    catch { toast.error(t('attendanceAddError')); }
  };
  const previewBulk = () => {
    const parsed: Array<{ employeeId: string; date: string; punchedAt: string; note?: string }> = [];
    for (const line of bulkText.split(/\r?\n/).filter((value) => value.trim())) {
      const [employeeCode, workDate, timeValue, ...rest] = line.split(/[\t,]/).map((value) => value.trim());
      const person = activeEmployees.find((employee) => employee.employeeCode.toLowerCase() === employeeCode.toLowerCase());
      if (!person || !/^\d{4}-\d{2}-\d{2}$/.test(workDate || '') || !timeValue) continue;
      const stamp = timeValue.includes('T') ? new Date(timeValue) : new Date(`${workDate}T${timeValue}`);
      if (!Number.isNaN(stamp.getTime())) parsed.push({ employeeId: person.id, date: workDate, punchedAt: stamp.toISOString(), note: rest.join(', ') });
    }
    setBulkPreview(parsed);
  };
  const saveBulk = async () => {
    if (!bulkPreview?.length) return;
    try { const result = await api.post('/attendance/bulk', { reason: 'device_down', rows: bulkPreview }); toast.success(t('bulkSaved', { created: formatNumber(result.data.created), errors: formatNumber(result.data.errors.length) })); setBulkOpen(false); setBulkPreview(null); setBulkText(''); await load(); }
    catch { toast.error(t('attendanceAddError')); }
  };
  const markGroup = async () => {
    try { const result = await api.post('/attendance/status', { employeeIds: rows.map((row) => row.employeeId), date, status: groupStatus, absenceNotified, reason: t('manualStatusReason') }); toast.success(t('groupStatusSaved', { updated: formatNumber(result.data.updated), errors: formatNumber(result.data.errors.length) })); setStatusOpen(false); await load(); }
    catch { toast.error(t('attendanceAddError')); }
  };
  const openAudit = async (row: RecordRow) => {
    setAuditEmployee(row.fullName);
    try { const result = await api.get('/attendance/audit', { params: { employeeId: row.employeeId, date } }); setAudit([...result.data.punches, ...result.data.corrections].sort((a: Audit, b: Audit) => b.createdAt.localeCompare(a.createdAt))); setAuditOpen(true); }
    catch { toast.error(t('attendanceLoadError')); }
  };
  const openConflicts = async () => { try { const result = await api.get('/attendance/conflicts', { params: { date } }); setConflicts(result.data); setConflictReason(''); setConflictsOpen(true); } catch { toast.error(t('attendanceLoadError')); } };
  const resolveConflict = async (conflict: Conflict, decision: 'use_manual' | 'use_device' | 'keep_both') => { if (!conflictReason.trim()) return; try { await api.post(`/attendance/conflicts/${conflict.manualPunch.id}/resolve`, { devicePunchId: conflict.devicePunch.id, decision, date, reason: conflictReason }); await openConflicts(); await load(); } catch { toast.error(t('attendanceAddError')); } };
  const retryOfflineDevice = async (device: Device) => { try { await api.post(`/devices/${device.id}/test-connection`); await load(); } catch { toast.error(t('deviceConnectionFailed')); } };
  const reasonOptions = reasons.map((key) => <MenuItem key={key} value={key}>{t(reasonKey(key))}</MenuItem>);
  return <>
    <PageHeader title={t('attendanceTitle')} subtitle={t('attendanceSubtitle')} />
    {devices.some((device) => device.status === 'offline') && <Alert severity="warning" action={<Stack direction="row" spacing={0.5}><Button size="small" onClick={() => void retryOfflineDevice(devices.find((device) => device.status === 'offline')!)}>{t('deviceTestConnection')}</Button><Button size="small" onClick={() => openAdd()}>{t('addAttendance')}</Button><Button size="small" onClick={() => navigate('/devices')}>{t('deviceImportFile')}</Button></Stack>}>{t('deviceDownBanner')}</Alert>}
    <SectionCard sx={{ my: 2 }} contentSx={{ p: { xs: 2, sm: 3 } }}>
    <Stack spacing={1.5}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
        <TextField type="date" label={t('attendanceDate')} value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField select label={t('employees')} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} sx={{ minWidth: 200 }}><MenuItem value="">{t('allEmployees')}</MenuItem>{employees.map((e) => <MenuItem key={e.id} value={e.id}>{e.fullName} Â· {e.employeeCode}</MenuItem>)}</TextField>
        <TextField select label={t('attendanceStatus')} value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 180 }}><MenuItem value="">{t('allStatuses')}</MenuItem>{['on_time', 'early_arrival', 'late', 'early_departure', 'overtime', 'absent', 'incomplete', 'leave', 'day_off', 'unassigned'].map((s) => <MenuItem key={s} value={s}>{t(`attendance_${s}`)}</MenuItem>)}</TextField>
      </Stack>
      <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <DurationUnitSelect value={durationUnit} onChange={changeDurationUnit} />
        <Button variant="contained" onClick={() => openAdd(employeeId ? activeEmployees.find((person) => person.id === employeeId) : undefined)}>{t('addAttendance')}</Button>
        <Button onClick={() => void fillVisible()} disabled={!rows.length}>{t('fillFromShift')}</Button>
        <Button onClick={() => { setBulkOpen(true); setBulkPreview(null); }}>{t('bulkAttendance')}</Button>
        <Button onClick={() => setStatusOpen(true)} disabled={!rows.length}>{t('markGroupStatus')}</Button>
        <Button onClick={() => void openConflicts()}>{t('resolveConflicts')}</Button>
      </Stack>
    </Stack>
    </SectionCard>
    <SectionCard contentSx={{ p: 0, '&:last-child': { pb: 0 } }}><TableContainer sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>{t('employees')}</TableCell><TableCell>{t('shift')}</TableCell><TableCell>{t('checkIn')}</TableCell><TableCell>{t('checkOut')}</TableCell><TableCell>{t('attendanceStatus')}</TableCell><TableCell>{t('attendanceMinutes')} ({t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)})</TableCell><TableCell>{t('auditTrail')}</TableCell></TableRow></TableHead><TableBody>
      {rows.map((row) => { const manualPunches = row.punches?.filter((punch) => punch.source === 'manual') || []; const simulatedPunches = row.punches?.filter((punch) => punch.source === 'simulator') || []; return <TableRow key={row.employeeId} hover>
        <TableCell>{row.fullName}<br /><small>{row.employeeCode}</small><br /><Button size="small" onClick={() => openAdd({ id: row.employeeId, fullName: row.fullName, employeeCode: row.employeeCode })}>{t('addAttendance')}</Button></TableCell>
        <TableCell>{time(row.shiftStart)}â€“{time(row.shiftEnd)}</TableCell>
        <TableCell>{time(row.punchIn)}{manualPunches.map((punch) => <Stack key={punch.id} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}><Tooltip title={`${punch.createdByName || t('unknownUser')} Â· ${t(reasonKey(punch.reason || ''))} Â· ${punch.note || ''}`}><Chip size="small" variant="outlined" label={`M ${time(punch.punchedAt)}`} /></Tooltip><Button size="small" onClick={() => { setEditPunch(punch); setPunchedAt(localField(punch.punchedAt)); setReason(punch.reason || 'other'); setNote(punch.note || ''); setPunchType('auto'); setAddEmployee({ id: row.employeeId, fullName: row.fullName, employeeCode: row.employeeCode }); }}>{t('editPunch')}</Button><Button size="small" color="error" onClick={() => void voidPunch(punch)}>{t('voidPunch')}</Button></Stack>)}{simulatedPunches.map((punch) => <Tooltip key={punch.id} title={t('simulator')}><Chip size="small" color="warning" label={`S ${time(punch.punchedAt)}`} /></Tooltip>)}</TableCell>
        <TableCell>{time(row.punchOut)}</TableCell><TableCell><Chip clickable size="small" color={statusColor(row.status)} label={t(`attendance_${row.status}`)} onClick={() => setStatus(row.status)} />{row.absenceNotified && <Chip size="small" label={t('absenceWithPermission')} sx={{ ms: 0.5 }} />}</TableCell>
        <TableCell>{row.lateMinutes ? `${t('attendanceLateShort')} ${formatDuration(row.lateMinutes, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)} Â· ` : ''}{row.earlyOutMinutes ? `${t('attendanceEarlyOutShort')} ${formatDuration(row.earlyOutMinutes, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)} Â· ` : ''}{row.overtimeMinutes ? `${t('attendanceOvertimeShort')} ${formatDuration(row.overtimeMinutes, durationUnit)} ${t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`)}` : 'â€”'}</TableCell><TableCell><Button size="small" onClick={() => void openAudit(row)}>{t('auditTrail')}</Button></TableCell>
      </TableRow>; })}
      {!rows.length && <TableRow><TableCell colSpan={7} align="center">{t('attendanceNoRows')}</TableCell></TableRow>}
    </TableBody></Table></TableContainer></SectionCard>
    <Dialog open={addOpen || Boolean(editPunch)} onClose={() => { setAddOpen(false); setEditPunch(null); }} fullWidth maxWidth="sm"><DialogTitle>{editPunch ? t('editPunch') : t('addAttendance')}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
      <Autocomplete options={activeEmployees} value={addEmployee} onChange={(_, value) => setAddEmployee(value)} getOptionLabel={(option) => `${option.fullName} Â· ${option.employeeCode}`} renderInput={(params) => <TextField {...params} label={t('chooseEmployee')} />} disabled={Boolean(editPunch)} />
      <TextField type="date" label={t('attendanceDate')} value={date} onChange={(event) => setDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <TextField type="datetime-local" label={t('punchTime')} value={punchedAt} onChange={(event) => setPunchedAt(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <TextField select label={t('punchType')} value={punchType} onChange={(event) => setPunchType(event.target.value)}><MenuItem value="auto">{t('autoDetect')}</MenuItem><MenuItem value="check_in">{t('checkIn')}</MenuItem><MenuItem value="check_out">{t('checkOut')}</MenuItem></TextField>
      <TextField select required label={t('attendanceReason')} value={reason} onChange={(event) => setReason(event.target.value)}>{reasonOptions}</TextField><TextField multiline minRows={2} label={t('punchNote')} value={note} onChange={(event) => setNote(event.target.value)} />
    </Stack></DialogContent><DialogActions><Button onClick={() => { setAddOpen(false); setEditPunch(null); }}>{t('cancel')}</Button><Button variant="contained" disabled={!addEmployee || !punchedAt || !reason} onClick={() => void (editPunch ? saveEdit() : savePunch())}>{t('save')}</Button></DialogActions></Dialog>
    <Dialog open={bulkOpen} onClose={() => setBulkOpen(false)} fullWidth maxWidth="md"><DialogTitle>{t('bulkAttendance')}</DialogTitle><DialogContent><Stack spacing={1.5} sx={{ pt: 1 }}><Alert severity="info">{t('bulkFormatHint')}</Alert><TextField multiline minRows={8} value={bulkText} onChange={(event) => { setBulkText(event.target.value); setBulkPreview(null); }} placeholder={t('bulkExamplePlaceholder')} /><Button onClick={previewBulk}>{t('preview')}</Button>{bulkPreview && <Alert severity={bulkPreview.length ? 'success' : 'error'}>{t('bulkPreviewCount', { count: bulkPreview.length })}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setBulkOpen(false)}>{t('cancel')}</Button><Button variant="contained" disabled={!bulkPreview?.length} onClick={() => void saveBulk()}>{t('save')}</Button></DialogActions></Dialog>
    <Dialog open={statusOpen} onClose={() => setStatusOpen(false)} fullWidth maxWidth="sm"><DialogTitle>{t('markGroupStatus')}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Alert severity="warning">{t('groupStatusConfirm', { count: rows.length, date })}</Alert><TextField select label={t('attendanceStatus')} value={groupStatus} onChange={(event) => setGroupStatus(event.target.value)}>{['absent', 'leave', 'day_off'].map((value) => <MenuItem key={value} value={value}>{t(`attendance_${value}`)}</MenuItem>)}</TextField>{groupStatus === 'absent' && <FormControlLabel control={<Switch checked={absenceNotified} onChange={(event) => setAbsenceNotified(event.target.checked)} />} label={t('withPermission')} />}</Stack></DialogContent><DialogActions><Button onClick={() => setStatusOpen(false)}>{t('cancel')}</Button><Button color="warning" variant="contained" onClick={() => void markGroup()}>{t('save')}</Button></DialogActions></Dialog>
      <Dialog open={conflictsOpen} onClose={() => setConflictsOpen(false)} fullWidth maxWidth="md"><DialogTitle>{t('resolveConflicts')}</DialogTitle><DialogContent><Stack spacing={1.5} sx={{ pt: 1 }}><TextField required label={t('attendanceReason')} value={conflictReason} onChange={(event) => setConflictReason(event.target.value)} />{conflicts.map((conflict) => <Alert key={conflict.manualPunch.id} severity="warning"><Stack spacing={1}><b>{conflict.employee.fullName} Â· {t('conflictMinutes', { count: conflict.differenceMinutes })}</b><span>{t('manualPunch')}: {time(conflict.manualPunch.punchedAt)} Â· {t('device')}: {time(conflict.devicePunch.punchedAt)}</span><Stack direction="row" sx={{ flexWrap: 'wrap' }}><Button size="small" disabled={!conflictReason.trim()} onClick={() => void resolveConflict(conflict, 'use_manual')}>{t('useManualPunch')}</Button><Button size="small" disabled={!conflictReason.trim()} onClick={() => void resolveConflict(conflict, 'use_device')}>{t('useDevicePunch')}</Button><Button size="small" disabled={!conflictReason.trim()} onClick={() => void resolveConflict(conflict, 'keep_both')}>{t('keepBothPunches')}</Button></Stack></Stack></Alert>)}{!conflicts.length && <Alert severity="success">{t('noAttendanceConflicts')}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setConflictsOpen(false)}>{t('close')}</Button></DialogActions></Dialog>
    <Dialog open={auditOpen} onClose={() => setAuditOpen(false)} fullWidth maxWidth="md"><DialogTitle>{t('auditTrail')} Â· {auditEmployee}</DialogTitle><DialogContent><Stack spacing={1} sx={{ pt: 1 }}>{audit.map((entry) => <Alert key={entry.id} severity="info"><b>{t(`auditAction_${entry.action}`, entry.action)}</b> Â· {t(reasonKey(entry.reason), entry.reason)} Â· {entry.actorName || t('unknownUser')} Â· {formatDateTime(entry.createdAt)}<br /><small>{JSON.stringify(entry.oldValue ?? entry.newValue ?? {})}</small></Alert>)}{!audit.length && <Alert severity="info">{t('noAuditEntries')}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setAuditOpen(false)}>{t('close')}</Button></DialogActions></Dialog>
  </>;
}

