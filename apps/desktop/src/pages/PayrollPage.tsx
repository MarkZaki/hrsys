import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, Card, CardContent, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';
import { multiBranchEnabled } from '../config';
import { formatDate, formatNumber } from '../format';
import { formatMoney } from '../format';

interface PayrollRow {
  id: string;
  employeeCode: string;
  fullName: string;
  department?: string | null;
  jobTitle?: string | null;
  branch?: string | null;
  rateAmount: number;
  rateUnit: string;
  rateCurrency: string;
  weeklyAmount: number;
}
interface PayrollSummary {
  employees: PayrollRow[];
  employeeCount: number;
  totalsByCurrency: Array<{ currency: string; amount: number }>;
  assumptions: { hoursPerWeek: number; workDaysPerWeek: number; weeksPerYear: number };
}
interface PeriodSnapshot { startsOn: string; endsOn: string; employeeCount: number; totalsByCurrency: Array<{ currency: string; amount: number }>; employees: Array<{ employeeId: string; employeeCode: string; fullName: string; currency: string; baseAmount: number; deductions: number; additions: number; netAmount: number; lines: Array<{ type: string; count: number; quantity: number; unit: string; rule: string; source: string; amount: number; dates: string[] }> }> }
const formatDateInput = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const defaultStart = new Date(); defaultStart.setDate(defaultStart.getDate() - 6);

const money = formatMoney;

const PayrollPage: React.FC = () => {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [periodStart, setPeriodStart] = useState(formatDateInput(defaultStart)); const [periodEnd, setPeriodEnd] = useState(formatDateInput(new Date()));
  const [period, setPeriod] = useState<PeriodSnapshot | null>(null); const [periodId, setPeriodId] = useState(''); const [periodClosed, setPeriodClosed] = useState(false); const [periodBusy, setPeriodBusy] = useState(false);
  const [simulatorPunchCount, setSimulatorPunchCount] = useState(0);

  useEffect(() => {
    api.get<PayrollSummary>('/payroll/weekly')
      .then(({ data }) => setSummary(data))
      .catch(() => toast.error(t('loadFailed', { item: t('payroll').toLowerCase() })))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    let active = true;
    const loadPeriod = async () => {
      try {
        const { data: periods } = await api.get<Array<{ id: string; startsOn: string; endsOn: string; status: string; snapshot: PeriodSnapshot }>>('/payroll/periods');
        const existing = periods.find((row) => row.startsOn.slice(0, 10) === periodStart && row.endsOn.slice(0, 10) === periodEnd);
        if (active) { setPeriodId(existing?.id || ''); setPeriodClosed(existing?.status === 'closed'); }
        if (existing?.status === 'closed' && existing.snapshot) { if (active) setPeriod(existing.snapshot); return; }
        const { data } = await api.get<PeriodSnapshot>('/payroll/periods/preview', { params: { startsOn: periodStart, endsOn: periodEnd } });
        if (active) setPeriod(data);
      } catch { if (active) toast.error(t('payrollPeriodLoadError')); }
    };
    void loadPeriod(); return () => { active = false; };
  }, [periodStart, periodEnd, t]);

  const recalculate = async () => {
    setPeriodBusy(true);
    try { const { data } = await api.post('/payroll/periods/recalculate', { startsOn: periodStart, endsOn: periodEnd }); setPeriod(data.snapshot); setPeriodId(data.id); setPeriodClosed(false); toast.success(t('payrollPeriodSaved')); }
    catch { toast.error(t('payrollPeriodSaveError')); }
    finally { setPeriodBusy(false); }
  };
  const closePeriod = async (confirmSimulatorData = false) => {
    if (!periodId) return;
    setPeriodBusy(true);
    try { await api.post(`/payroll/periods/${periodId}/close`, { confirmSimulatorData }); setPeriodClosed(true); setSimulatorPunchCount(0); toast.success(t('payrollPeriodClosed')); }
    catch (error) { const response = (error as { response?: { status?: number; data?: { code?: string; simulatorPunchCount?: number } } }).response; if (response?.status === 409 && response.data?.code === 'SIMULATOR_DATA_PRESENT') setSimulatorPunchCount(response.data.simulatorPunchCount || 0); else toast.error(t('payrollPeriodSaveError')); }
    finally { setPeriodBusy(false); }
  };

  return (
    <>
      <PageHeader title={t('weeklyPayroll')} subtitle={t('weeklyPayrollSubtitle')} />
      <Card sx={{ mb: 3 }}><CardContent>
        <Typography variant="h6" fontWeight={750} sx={{ mb: 1 }}>{t('payrollPeriodTitle')}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
          <TextField type="date" label={t('periodStart')} value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label={t('periodEnd')} value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <Button variant="contained" disabled={periodBusy || !period} onClick={() => void recalculate()}>{t('recalculatePeriod')}</Button>
          <Button variant="outlined" disabled={periodBusy || !periodId || periodClosed} onClick={() => void closePeriod()}>{periodClosed ? t('periodClosed') : t('closePeriod')}</Button>
          {period && <Typography sx={{ alignSelf: 'center' }} color={periodClosed ? 'success.main' : 'text.secondary'}>{periodClosed ? t('periodClosed') : t('periodDraft')}</Typography>}
        </Stack>
        {period && <>
          <Alert severity="info" sx={{ mb: 1 }}>{t('payrollBreakdownHelp')}</Alert>
          <TableContainer sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>{t('employees')}</TableCell><TableCell align="right">{t('payrollBase')}</TableCell><TableCell align="right">{t('reportDeductions')}</TableCell><TableCell align="right">{t('payrollAdditions')}</TableCell><TableCell align="right">{t('reportNetPay')}</TableCell><TableCell>{t('payrollBreakdown')}</TableCell></TableRow></TableHead><TableBody>{period.employees.map((employee) => <TableRow key={employee.employeeId}><TableCell>{employee.fullName}<br /><small>{employee.employeeCode}</small></TableCell><TableCell align="right">{money(employee.baseAmount, employee.currency)}</TableCell><TableCell align="right">{money(employee.deductions, employee.currency)}</TableCell><TableCell align="right">{money(employee.additions, employee.currency)}</TableCell><TableCell align="right"><b>{money(employee.netAmount, employee.currency)}</b></TableCell><TableCell>{employee.lines.map((line, index) => <Stack key={`${line.type}-${index}`} spacing={0.5} sx={{ mb: 1 }}><Typography variant="caption">{t(`payrollLine_${line.type}`, line.type)}: {formatNumber(line.count)} · {formatNumber(line.quantity)} {t(`unit${line.unit[0].toUpperCase()}${line.unit.slice(1)}`, line.unit)} · {money(line.amount, employee.currency)} ({t(`ruleSource_${line.source}`, line.source)}: {t(line.rule, { defaultValue: line.rule })})</Typography><Stack direction="row" gap={0.5} sx={{ flexWrap: 'wrap' }}>{line.dates.map((date) => <Button key={date} size="small" component={Link} to={`/attendance?date=${date}&employeeId=${employee.employeeId}`} sx={{ minWidth: 0, p: 0.5, fontSize: '0.7rem' }}>{formatDate(`${date}T00:00:00`)}</Button>)}</Stack></Stack>)}</TableCell></TableRow>)}</TableBody></Table></TableContainer>
        </>}
      </CardContent></Card>
      <Dialog open={simulatorPunchCount > 0} onClose={() => setSimulatorPunchCount(0)}><DialogTitle>{t('simulatorTitle')}</DialogTitle><DialogContent><Alert severity="warning">{t('simulatorDataWarning', { count: simulatorPunchCount })}</Alert></DialogContent><DialogActions><Button onClick={() => setSimulatorPunchCount(0)}>{t('cancel')}</Button><Button color="warning" variant="contained" onClick={() => void closePeriod(true)}>{t('simulatorConfirmClose')}</Button></DialogActions></Dialog>
      {loading ? <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}><CircularProgress /></Box> : summary && <>
        <Stack direction="row" gap={2} sx={{ flexWrap: 'wrap', mb: 3 }}>
          {summary.totalsByCurrency.map(({ currency, amount }) => (
            <Card key={currency} sx={{ flex: '1 1 220px' }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">{t('weeklyTotal')} Â· {currency}</Typography>
                <Typography variant="h4" fontWeight={750} sx={{ mt: 0.5 }}>{money(amount, currency)}</Typography>
                <Typography variant="caption" color="text.secondary">{t('employeesIncluded', { count: summary.employeeCount })}</Typography>
              </CardContent>
            </Card>
          ))}
          {summary.totalsByCurrency.length === 0 && <Card sx={{ flex: '1 1 220px' }}><CardContent><Typography color="text.secondary">{t('noPayroll')}</Typography></CardContent></Card>}
        </Stack>
        <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>{t('weeklyConversionNote', summary.assumptions)}</Alert>
        <TableContainer component={Card}>
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>{t('employees')}</TableCell><TableCell>{t('department')}</TableCell>{multiBranchEnabled && <TableCell>{t('branch')}</TableCell>}
              <TableCell align="right">{t('rateAmount')}</TableCell><TableCell align="right">{t('weeklyEquivalent')}</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {summary.employees.map((employee) => (
                <TableRow key={employee.id} hover>
                  <TableCell><Stack spacing={0.2}><Typography variant="body2" fontWeight={650}>{employee.fullName}</Typography><Typography variant="caption" color="text.secondary">{employee.employeeCode}</Typography></Stack></TableCell>
                  <TableCell>{employee.department || employee.jobTitle || 'â€”'}</TableCell>
                  {multiBranchEnabled && <TableCell>{employee.branch || t('noBranch')}</TableCell>}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{money(employee.rateAmount, employee.rateCurrency)} / {t(employee.rateUnit === 'week' ? 'weekly' : employee.rateUnit === 'hour' ? 'hourly' : employee.rateUnit === 'day' ? 'daily' : 'monthly').toLowerCase()}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{money(employee.weeklyAmount, employee.rateCurrency)} / {t('weekly').toLowerCase()}</TableCell>
                </TableRow>
              ))}
              {summary.employees.length === 0 && <TableRow><TableCell colSpan={multiBranchEnabled ? 5 : 4} align="center" sx={{ py: 5, color: 'text.secondary' }}>{t('noPayroll')}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </TableContainer>
      </>}
    </>
  );
};

export default PayrollPage;


