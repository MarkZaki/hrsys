import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, Divider, Grid,
  LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import PaidOutlined from '@mui/icons-material/PaidOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import FolderZipOutlined from '@mui/icons-material/FolderZipOutlined';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import Groups2Outlined from '@mui/icons-material/Groups2Outlined';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import DurationUnitSelect from '../components/DurationUnitSelect';
import { formatDate, formatMoney, formatNumber, formatTime } from '../format';
import { DurationUnit, formatDuration, getDurationUnit, setDurationUnit } from '../duration';

type Employee = {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  currency: string;
  baseAmount: number;
  deductions: number;
  additions: number;
  netAmount: number;
  daysPresent: number;
  absentWithPermission: number;
  absentWithoutPermission: number;
  leaves: number;
  lateDays: number;
  lateMinutes: number;
  earlyDepartureDays: number;
  earlyDepartureMinutes: number;
  earlyArrivalDays: number;
  earlyArrivalMinutes: number;
  overtimeMinutes: number;
  attendance: Array<{
    id: string;
    date: string;
    status: string;
    punchIn: string | null;
    punchOut: string | null;
    lateMinutes: number;
    earlyOutMinutes: number;
    overtimeMinutes: number;
  }>;
  days: Array<{
    date: string;
    status: string;
    punchIn: string | null;
    punchOut: string | null;
    shiftStart: string | null;
    shiftEnd: string | null;
    lateMinutes: number;
    earlyMinutes: number;
    earlyOutMinutes: number;
    overtimeMinutes: number;
  }>;
};
type Overall = {
  from: string;
  to: string;
  employeeCount: number;
  employees: Employee[];
  totalsByCurrency: Array<{ currency: string; amount: number }>;
};
type EmployeeOption = { id: string; fullName: string; employeeCode: string };
type ReportView = 'attendance' | 'lateness' | 'absence' | 'payroll';

const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const today = new Date();
const fromDefault = new Date(today);
fromDefault.setDate(today.getDate() - 6);
const formatPunchTime = (value: string | null) => value ? formatTime(value) : '—';

const statusChipColor = (status: string): 'success' | 'warning' | 'error' | 'info' | 'default' => {
  if (status === 'present' || status === 'on_time' || status === 'early_arrival') return 'success';
  if (status === 'late' || status === 'early_departure' || status === 'half_day') return 'warning';
  if (status.startsWith('absent')) return 'error';
  if (status === 'leave') return 'info';
  return 'default';
};

export default function ReportsPage() {
  const { t, i18n } = useTranslation();
  const [durationUnit, setDurationUnitState] = useState<DurationUnit>(() => getDurationUnit('reports'));
  const changeDurationUnit = (unit: DurationUnit) => {
    setDurationUnit('reports', unit);
    setDurationUnitState(unit);
  };

  const [from, setFrom] = useState(dateString(fromDefault));
  const [to, setTo] = useState(dateString(today));
  const [employeeId, setEmployeeId] = useState('');
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [report, setReport] = useState<Overall | null>(null);
  const [detail, setDetail] = useState<Employee | null>(null);
  const [reportView, setReportView] = useState<ReportView>('attendance');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const unitLabel = t(durationUnit === 'clock' ? 'unitClock' : `unit${durationUnit[0].toUpperCase()}${durationUnit.slice(1)}`);
  const formatDur = (minutes: number) => `${formatDuration(minutes, durationUnit)} ${unitLabel}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      api.get<EmployeeOption[]>('/employees').then((r) => { if (active) setEmployees(r.data); }),
      api.get<Overall>('/reports/overall', { params: { from, to } }).then((r) => { if (active) setReport(r.data); }),
    ])
      .catch(() => { if (active) toast.error(t('reportsLoadError')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [from, to, t]);

  useEffect(() => {
    if (!employeeId) { setDetail(null); return; }
    let active = true;
    setDetailLoading(true);
    void api.get<Employee>('/reports/employee', { params: { from, to, employeeId } })
      .then((r) => { if (active) setDetail(r.data); })
      .catch(() => {
        if (active) { setDetail(null); toast.error(t('reportsLoadError')); }
      })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [employeeId, from, to, t]);

  const applyPreset = (preset: '7d' | '30d' | 'thisMonth' | 'lastMonth') => {
    const now = new Date();
    if (preset === '7d') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setFrom(dateString(start));
      setTo(dateString(now));
    } else if (preset === '30d') {
      const start = new Date(now);
      start.setDate(now.getDate() - 29);
      setFrom(dateString(start));
      setTo(dateString(now));
    } else if (preset === 'thisMonth') {
      setFrom(dateString(new Date(now.getFullYear(), now.getMonth(), 1)));
      setTo(dateString(now));
    } else {
      setFrom(dateString(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      setTo(dateString(new Date(now.getFullYear(), now.getMonth(), 0)));
    }
  };

  const download = async (path: string, name: string) => {
    try {
      const result = await api.get(path, {
        params: { from, to, unit: durationUnit, ...(path.includes('employee') ? { employeeId } : {}), lang: i18n.language },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(result.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t('reportsExportError'));
    }
  };

  const totals = useMemo(() => (report?.employees || []).reduce(
    (sum, row) => ({
      present: sum.present + row.daysPresent,
      absent: sum.absent + row.absentWithPermission + row.absentWithoutPermission,
      absentWithPermission: sum.absentWithPermission + row.absentWithPermission,
      absentWithoutPermission: sum.absentWithoutPermission + row.absentWithoutPermission,
      leaves: sum.leaves + row.leaves,
      lateDays: sum.lateDays + row.lateDays,
      late: sum.late + row.lateMinutes,
      earlyOut: sum.earlyOut + row.earlyDepartureMinutes,
      earlyArrival: sum.earlyArrival + row.earlyArrivalMinutes,
      overtime: sum.overtime + row.overtimeMinutes,
    }),
    { present: 0, absent: 0, absentWithPermission: 0, absentWithoutPermission: 0, leaves: 0, lateDays: 0, late: 0, earlyOut: 0, earlyArrival: 0, overtime: 0 },
  ), [report]);

  const chartItems: Array<{ label: string; value: number; display: string; color: string }> = useMemo(() => {
    if (reportView === 'attendance') {
      return [
        { label: t('daysPresent'), value: totals.present, display: `${formatNumber(totals.present)} ${t('unitDays')}`, color: '#167563' },
        { label: t('absent'), value: totals.absent, display: `${formatNumber(totals.absent)} ${t('unitDays')}`, color: '#c76b63' },
        { label: t('leave'), value: totals.leaves, display: `${formatNumber(totals.leaves)} ${t('unitDays')}`, color: '#5271a8' },
      ];
    }
    if (reportView === 'lateness') {
      return [
        { label: t('attendance_late'), value: totals.late, display: formatDur(totals.late), color: '#d78b48' },
        { label: t('attendance_early_departure'), value: totals.earlyOut, display: formatDur(totals.earlyOut), color: '#c76b63' },
        { label: t('attendance_early_arrival'), value: totals.earlyArrival, display: formatDur(totals.earlyArrival), color: '#258194' },
        { label: t('attendance_overtime'), value: totals.overtime, display: formatDur(totals.overtime), color: '#167563' },
      ];
    }
    if (reportView === 'absence') {
      return [
        { label: t('withPermission'), value: totals.absentWithPermission, display: `${formatNumber(totals.absentWithPermission)} ${t('unitDays')}`, color: '#d78b48' },
        { label: t('withoutPermission'), value: totals.absentWithoutPermission, display: `${formatNumber(totals.absentWithoutPermission)} ${t('unitDays')}`, color: '#c76b63' },
        { label: t('leave'), value: totals.leaves, display: `${formatNumber(totals.leaves)} ${t('unitDays')}`, color: '#5271a8' },
      ];
    }
    return (report?.totalsByCurrency || []).flatMap(({ currency }) => {
      const rows = report?.employees.filter((row) => row.currency === currency) || [];
      const additions = rows.reduce((sum, row) => sum + row.additions, 0);
      const deductions = rows.reduce((sum, row) => sum + row.deductions, 0);
      const net = rows.reduce((sum, row) => sum + row.netAmount, 0);
      return [
        { label: `${t('payrollAdditions')} · ${currency}`, value: additions, display: formatMoney(additions, currency), color: '#167563' },
        { label: `${t('reportDeductions')} · ${currency}`, value: deductions, display: formatMoney(deductions, currency), color: '#c76b63' },
        { label: `${t('reportNetPay')} · ${currency}`, value: net, display: formatMoney(net, currency), color: '#5271a8' },
      ];
    });
  }, [reportView, totals, report, durationUnit, unitLabel, t]);

  const maxChartValue = Math.max(1, ...chartItems.map((item) => item.value));

  const hubCards: Array<{ key: ReportView; title: string; help: string; metric: string; tone: string; icon: React.ReactNode }> = [
    { key: 'attendance', title: t('reportHubAttendance'), help: t('reportHubAttendanceHelp'), metric: `${formatNumber(totals.present)} ${t('unitDays')}`, tone: '#167563', icon: <FactCheckOutlined /> },
    { key: 'lateness', title: t('reportHubLateness'), help: t('reportHubLatenessHelp'), metric: formatDur(totals.late), tone: '#d78b48', icon: <ScheduleOutlined /> },
    { key: 'absence', title: t('reportHubAbsence'), help: t('reportHubAbsenceHelp'), metric: `${formatNumber(totals.absent)} ${t('unitDays')}`, tone: '#c76b63', icon: <EventBusyOutlined /> },
    {
      key: 'payroll',
      title: t('reportHubPayroll'),
      help: t('reportHubPayrollHelp'),
      metric: report?.totalsByCurrency[0] ? formatMoney(report.totalsByCurrency[0].amount, report.totalsByCurrency[0].currency) : '—',
      tone: '#5271a8',
      icon: <PaidOutlined />,
    },
  ];

  const isBusy = loading || detailLoading;

  return (
    <Stack spacing={{ xs: 2.5, md: 3 }}>
      <PageHeader title={t('reportsTitle')} subtitle={t('reportsSubtitle')} />

      {/* Filters & Exports */}
      <SectionCard contentSx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={2}>
          <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label={t('reportFrom')}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label={t('reportTo')}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4.5 }}>
              <TextField
                select
                fullWidth
                size="small"
                label={t('employees')}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
              >
                <MenuItem value="">{t('allEmployees')}</MenuItem>
                {employees.map((e) => (
                  <MenuItem key={e.id} value={e.id}>
                    {e.fullName} · {e.employeeCode}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <DurationUnitSelect fullWidth size="small" value={durationUnit} onChange={changeDurationUnit} />
            </Grid>
          </Grid>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip size="small" clickable variant="outlined" label={t('presetLast7Days', { defaultValue: 'Last 7 days' })} onClick={() => applyPreset('7d')} />
            <Chip size="small" clickable variant="outlined" label={t('presetLast30Days', { defaultValue: 'Last 30 days' })} onClick={() => applyPreset('30d')} />
            <Chip size="small" clickable variant="outlined" label={t('presetThisMonth', { defaultValue: 'This month' })} onClick={() => applyPreset('thisMonth')} />
            <Chip size="small" clickable variant="outlined" label={t('presetLastMonth', { defaultValue: 'Last month' })} onClick={() => applyPreset('lastMonth')} />
          </Stack>

          <Divider />

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Button size="small" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<TableChartOutlined />} variant="outlined" onClick={() => void download('/reports/export.csv', 'hr-report.csv')}>
              {t('exportCsv')}
            </Button>
            <Button size="small" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<DownloadRounded />} variant="outlined" onClick={() => void download('/reports/export.xlsx', 'hr-report.xlsx')}>
              {t('exportXlsx')}
            </Button>
            <Button size="small" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<PictureAsPdfOutlined />} variant="outlined" onClick={() => void download('/reports/combined.pdf', 'hr-report.pdf')}>
              {t('exportCombinedPdf')}
            </Button>
            <Button size="small" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<FolderZipOutlined />} variant="outlined" onClick={() => void download('/reports/export.zip', 'hr-reports.zip')}>
              {t('exportBulkPdf')}
            </Button>
            {employeeId && (
              <Button size="small" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} startIcon={<PictureAsPdfOutlined />} variant="contained" onClick={() => void download('/reports/employee.pdf', 'employee-report.pdf')}>
                {t('exportEmployeePdf')}
              </Button>
            )}
          </Stack>
        </Stack>
      </SectionCard>

      {isBusy && <LinearProgress sx={{ borderRadius: 2 }} />}

      {/* Report Hub Selector Cards */}
      <Grid container spacing={1.75}>
        {hubCards.map((card) => {
          const active = reportView === card.key;
          return (
            <Grid key={card.key} size={{ xs: 12, sm: 6, lg: 3 }}>
              <Card
                variant="outlined"
                sx={{
                  height: '100%',
                  borderColor: active ? card.tone : 'divider',
                  borderWidth: active ? 1.5 : 1,
                  bgcolor: active ? `${card.tone}0d` : 'background.paper',
                  transition: 'transform .16s ease, box-shadow .16s ease, border-color .16s ease',
                  '&:hover': { transform: 'translateY(-1px)', boxShadow: '0 10px 24px rgba(20,42,37,.07)' },
                }}
              >
                <CardActionArea
                  onClick={() => setReportView(card.key)}
                  aria-pressed={active}
                  sx={{ height: '100%', p: 2, display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'space-between' }}
                >
                  <Stack direction="row" spacing={1.25} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" fontWeight={700}>{card.title}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25, lineHeight: 1.35 }}>{card.help}</Typography>
                    </Box>
                    <Box sx={{ flex: '0 0 auto', display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 2, color: card.tone, bgcolor: `${card.tone}18` }}>
                      {card.icon}
                    </Box>
                  </Stack>
                  <Typography variant="h6" fontWeight={750} sx={{ color: active ? card.tone : 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
                    {card.metric}
                  </Typography>
                </CardActionArea>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {/* Period Overview + Net Totals */}
      <Grid container spacing={2} sx={{ alignItems: 'stretch' }}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <SectionCard sx={{ height: '100%' }}>
            <Stack spacing={2}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6">{t('reportVisualSummary')}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatDate(`${from}T00:00:00`)} — {formatDate(`${to}T00:00:00`)}
                </Typography>
              </Stack>
              {chartItems.length === 0 ? (
                <Typography color="text.secondary" variant="body2">{t('noData', { defaultValue: 'No data for this period.' })}</Typography>
              ) : (
                <Stack spacing={1.75}>
                  {chartItems.map((item) => (
                    <Stack key={item.label} spacing={0.6}>
                      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }} />
                          <Typography variant="body2" fontWeight={500}>{item.label}</Typography>
                        </Stack>
                        <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {item.display}
                        </Typography>
                      </Stack>
                      <LinearProgress
                        aria-label={item.label}
                        variant="determinate"
                        value={Math.min(100, Math.max(0, (item.value / maxChartValue) * 100))}
                        sx={{
                          height: 9,
                          borderRadius: 5,
                          bgcolor: `${item.color}1c`,
                          '& .MuiLinearProgress-bar': { borderRadius: 5, bgcolor: item.color },
                        }}
                      />
                    </Stack>
                  ))}
                </Stack>
              )}
            </Stack>
          </SectionCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={1.5} sx={{ height: '100%' }}>
            {(report?.totalsByCurrency || []).length === 0 ? (
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Box sx={{ display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 2.5, color: '#5271a8', bgcolor: '#5271a816' }}>
                      <Groups2Outlined />
                    </Box>
                    <Box>
                      <Typography variant="body2" color="text.secondary">{t('employees')}</Typography>
                      <Typography variant="h5" fontWeight={750}>{formatNumber(report?.employeeCount || 0)}</Typography>
                    </Box>
                  </Stack>
                </CardContent>
              </Card>
            ) : (
              report!.totalsByCurrency.map((total) => (
                <Card key={total.currency} variant="outlined" sx={{ flex: 1 }}>
                  <CardContent sx={{ p: { xs: 2, sm: 3 }, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <Stack direction="row" spacing={1.5} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" color="text.secondary">{t('reportTotalNet')} · {total.currency}</Typography>
                        <Typography variant="h4" fontWeight={750} sx={{ mt: 0.75, letterSpacing: '-.03em', fontVariantNumeric: 'tabular-nums' }}>
                          {formatMoney(total.amount, total.currency)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                          {t('employeesIncluded', { count: report!.employeeCount })}
                        </Typography>
                      </Box>
                      <Box sx={{ flex: '0 0 auto', display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 2.5, color: '#167563', bgcolor: '#16756316' }}>
                        <AccountBalanceWalletOutlined />
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              ))
            )}
          </Stack>
        </Grid>
      </Grid>

      {/* Employee Detail View OR Overall Employees Table */}
      {detail ? (
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Button size="small" variant="outlined" startIcon={<ArrowBackRounded />} onClick={() => setEmployeeId('')}>
                {t('allEmployees')}
              </Button>
              <Box>
                <Typography variant="h6" fontWeight={750}>{detail.fullName}</Typography>
                <Typography variant="caption" color="text.secondary">{detail.employeeCode}</Typography>
              </Box>
            </Stack>
            <Button size="small" variant="contained" startIcon={<PictureAsPdfOutlined />} onClick={() => void download('/reports/employee.pdf', 'employee-report.pdf')}>
              {t('exportEmployeePdf')}
            </Button>
          </Stack>

          <Grid container spacing={1.5}>
            {[
              { label: t('daysPresent'), value: formatNumber(detail.daysPresent), tone: '#167563' },
              { label: t('absent'), value: `${formatNumber(detail.absentWithPermission + detail.absentWithoutPermission)}`, sub: `${t('withPermission')}: ${detail.absentWithPermission} · ${t('withoutPermission')}: ${detail.absentWithoutPermission}`, tone: '#c76b63' },
              { label: t('leave'), value: formatNumber(detail.leaves), tone: '#5271a8' },
              { label: t('attendance_late'), value: formatDur(detail.lateMinutes), sub: `${formatNumber(detail.lateDays)} ${t('unitDays')}`, tone: '#d78b48' },
              { label: t('attendance_early_departure'), value: formatDur(detail.earlyDepartureMinutes), sub: `${formatNumber(detail.earlyDepartureDays)} ${t('unitDays')}`, tone: '#c76b63' },
              { label: t('attendance_overtime'), value: formatDur(detail.overtimeMinutes), tone: '#258194' },
              { label: t('reportDeductions'), value: formatMoney(detail.deductions, detail.currency), tone: '#c76b63' },
              { label: t('reportNetPay'), value: formatMoney(detail.netAmount, detail.currency), tone: '#167563' },
            ].map((item) => (
              <Grid key={item.label} size={{ xs: 6, sm: 4, lg: 3 }}>
                <Card variant="outlined" sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Typography variant="caption" color="text.secondary" noWrap>{item.label}</Typography>
                    <Typography variant="h6" fontWeight={750} sx={{ mt: 0.5, color: item.tone, fontVariantNumeric: 'tabular-nums' }}>
                      {item.value}
                    </Typography>
                    {item.sub && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{item.sub}</Typography>}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          <SectionCard contentSx={{ p: 0, '&:last-child': { pb: 0 } }}>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>{t('reportDate')}</TableCell>
                    <TableCell>{t('attendanceStatus')}</TableCell>
                    <TableCell>{t('shift')}</TableCell>
                    <TableCell>{t('checkIn')}</TableCell>
                    <TableCell>{t('checkOut')}</TableCell>
                    <TableCell align="right">{t('attendanceLateShort')} ({unitLabel})</TableCell>
                    <TableCell align="right">{t('attendanceEarlyOutShort')} ({unitLabel})</TableCell>
                    <TableCell align="right">{t('attendance_early_arrival')} ({unitLabel})</TableCell>
                    <TableCell align="right">{t('attendanceOvertimeShort')} ({unitLabel})</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {detail.days.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                        <Typography color="text.secondary">{t('attendanceNoRows')}</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    detail.days.map((day) => (
                      <TableRow key={`${day.date}-${day.status}`} hover>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(`${day.date}T00:00:00`)}</TableCell>
                        <TableCell>
                          <Chip size="small" color={statusChipColor(day.status)} variant="outlined" label={t(`attendance_${day.status}`)} />
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{formatPunchTime(day.shiftStart)}–{formatPunchTime(day.shiftEnd)}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{formatPunchTime(day.punchIn)}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{formatPunchTime(day.punchOut)}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatDuration(day.lateMinutes, durationUnit)}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatDuration(day.earlyOutMinutes, durationUnit)}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatDuration(day.earlyMinutes, durationUnit)}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatDuration(day.overtimeMinutes, durationUnit)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </SectionCard>
        </Stack>
      ) : report && (
        <SectionCard contentSx={{ p: 0, '&:last-child': { pb: 0 } }}>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('employees')}</TableCell>
                  <TableCell align="right">{t('daysPresent')}</TableCell>
                  <TableCell align="right">{t('absent')}</TableCell>
                  <TableCell align="right">{t('leave')}</TableCell>
                  <TableCell align="right">{t('attendanceLateShort')} ({unitLabel})</TableCell>
                  <TableCell align="right">{t('attendanceOvertimeShort')} ({unitLabel})</TableCell>
                  <TableCell align="right">{t('reportDeductions')}</TableCell>
                  <TableCell align="right">{t('reportNetPay')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {report.employees.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">{t('noData', { defaultValue: 'No data for this period.' })}</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  report.employees.map((row) => (
                    <TableRow
                      hover
                      key={row.employeeId}
                      onClick={() => setEmployeeId(row.employeeId)}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>{row.fullName}</Typography>
                        <Typography variant="caption" color="text.secondary">{row.employeeCode}</Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(row.daysPresent)}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(row.absentWithPermission + row.absentWithoutPermission)}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(row.leaves)}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatDuration(row.lateMinutes, durationUnit)}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatDuration(row.overtimeMinutes, durationUnit)}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatMoney(row.deductions, row.currency)}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{formatMoney(row.netAmount, row.currency)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </SectionCard>
      )}
    </Stack>
  );
}
