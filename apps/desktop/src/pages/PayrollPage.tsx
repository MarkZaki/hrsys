import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Card, CardContent, CircularProgress, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';
import { multiBranchEnabled } from '../config';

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

const money = (amount: number, currency: string) => new Intl.NumberFormat(undefined, {
  style: 'currency', currency, maximumFractionDigits: 2,
}).format(amount);

const PayrollPage: React.FC = () => {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<PayrollSummary>('/payroll/weekly')
      .then(({ data }) => setSummary(data))
      .catch(() => toast.error(t('loadFailed', { item: t('payroll').toLowerCase() })))
      .finally(() => setLoading(false));
  }, [t]);

  return (
    <>
      <PageHeader title={t('weeklyPayroll')} subtitle={t('weeklyPayrollSubtitle')} />
      {loading ? <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}><CircularProgress /></Box> : summary && <>
        <Stack direction="row" flexWrap="wrap" gap={2} sx={{ mb: 3 }}>
          {summary.totalsByCurrency.map(({ currency, amount }) => (
            <Card key={currency} sx={{ flex: '1 1 220px', borderRadius: 3 }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">{t('weeklyTotal')} · {currency}</Typography>
                <Typography variant="h4" fontWeight={750} sx={{ mt: 0.5 }}>{money(amount, currency)}</Typography>
                <Typography variant="caption" color="text.secondary">{t('employeesIncluded', { count: summary.employeeCount })}</Typography>
              </CardContent>
            </Card>
          ))}
          {summary.totalsByCurrency.length === 0 && <Card sx={{ flex: '1 1 220px', borderRadius: 3 }}><CardContent><Typography color="text.secondary">{t('noPayroll')}</Typography></CardContent></Card>}
        </Stack>
        <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>{t('weeklyConversionNote', summary.assumptions)}</Alert>
        <TableContainer component={Card} sx={{ borderRadius: 3 }}>
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>{t('employees')}</TableCell><TableCell>{t('department')}</TableCell>{multiBranchEnabled && <TableCell>{t('branch')}</TableCell>}
              <TableCell align="end">{t('rateAmount')}</TableCell><TableCell align="end">{t('weeklyEquivalent')}</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {summary.employees.map((employee) => (
                <TableRow key={employee.id} hover>
                  <TableCell><Stack spacing={0.2}><Typography variant="body2" fontWeight={650}>{employee.fullName}</Typography><Typography variant="caption" color="text.secondary">{employee.employeeCode}</Typography></Stack></TableCell>
                  <TableCell>{employee.department || employee.jobTitle || '—'}</TableCell>
                  {multiBranchEnabled && <TableCell>{employee.branch || t('noBranch')}</TableCell>}
                  <TableCell align="end" sx={{ whiteSpace: 'nowrap' }}>{money(employee.rateAmount, employee.rateCurrency)} / {t(employee.rateUnit === 'week' ? 'weekly' : employee.rateUnit === 'hour' ? 'hourly' : employee.rateUnit === 'day' ? 'daily' : 'monthly').toLowerCase()}</TableCell>
                  <TableCell align="end" sx={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{money(employee.weeklyAmount, employee.rateCurrency)} / {t('weekly').toLowerCase()}</TableCell>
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
