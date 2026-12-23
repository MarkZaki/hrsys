import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../format';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import DevicesOtherOutlined from '@mui/icons-material/DevicesOtherOutlined';
import Groups2Outlined from '@mui/icons-material/Groups2Outlined';
import PersonAddAltRounded from '@mui/icons-material/PersonAddAltRounded';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Grid, LinearProgress, Stack, Typography,
} from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import BranchMap from '../components/BranchMap';
import BranchCoverage from '../components/BranchCoverage';
import PageHeader from '../components/PageHeader';
import { multiBranchEnabled } from '../config';

interface Branch {
  id: string; name: string; code: string; active: boolean; address?: string | null;
  latitude?: number | null; longitude?: number | null; activeEmployees: number;
}
interface Summary {
  employees: { total: number; active: number; inactive: number; onLeave: number; archived: number; hiresThisMonth: number; unassigned: number };
  branches: { total: number; active: number; inactive: number; unlocated: number; byEmployeeCount: Branch[] };
  devices: { total: number; online: number; offline: number };
}

const StatCard: React.FC<{ label: string; value: number; detail: string; icon: React.ReactNode; tone: string; loading: boolean }> = ({ label, value, detail, icon, tone, loading }) => (
  <Card sx={{ height: '100%', transition: 'transform .18s ease, box-shadow .18s ease', '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 14px 34px rgba(20,42,37,.09)' } }}>
    <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" noWrap>{label}</Typography>
          <Typography variant="h4" sx={{ mt: 1.1, letterSpacing: '-.04em' }}>
            {loading ? <CircularProgress size={23} /> : formatNumber(value)}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{detail}</Typography>
        </Box>
        <Box sx={{ flex: '0 0 auto', display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 2.5, color: tone, bgcolor: `${tone}16` }}>{icon}</Box>
      </Stack>
    </CardContent>
  </Card>
);

const DashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.get<Summary>('/dashboard/summary')
      .then((response) => { if (mounted) setSummary(response.data); })
      .catch(() => { if (mounted) toast.error(t('loadFailed', { item: t('overview').toLowerCase() })); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [t]);

  const branchData = summary?.branches.byEmployeeCount ?? [];
  const maxBranchEmployees = useMemo(() => Math.max(1, ...branchData.map((branch) => branch.activeEmployees)), [branchData]);
  const workforce = summary?.employees;
  const statusTotal = workforce?.total || 0;
  const statusSegments = [
    { key: 'active', value: workforce?.active ?? 0, color: 'success.main', bar: '#21836e' },
    { key: 'inactive', value: workforce?.inactive ?? 0, color: 'text.secondary', bar: '#9ba9a5' },
    { key: 'onLeave', value: workforce?.onLeave ?? 0, color: 'warning.main', bar: '#d78b48' },
    { key: 'archived', value: workforce?.archived ?? 0, color: 'error.main', bar: '#c76b63' },
  ];

  const stats = [
    { label: t('totalEmployees'), value: workforce?.total ?? 0, detail: t('allEmployeeRecords'), icon: <Groups2Outlined />, tone: '#5271a8' },
    { label: t('activeEmployees'), value: workforce?.active ?? 0, detail: t('currentlyActive'), icon: <CheckCircleOutlineRounded />, tone: '#167563' },
    { label: t('newHiresThisMonth'), value: workforce?.hiresThisMonth ?? 0, detail: t('hiredThisMonth'), icon: <PersonAddAltRounded />, tone: '#b76a46' },
    ...(multiBranchEnabled ? [{ label: t('activeBranches'), value: summary?.branches.active ?? 0, detail: `${summary?.branches.total ?? 0} ${t('totalBranches').toLowerCase()}`, icon: <ApartmentOutlined />, tone: '#7865a7' }] : []),
    { label: t('onlineDevices'), value: summary?.devices.online ?? 0, detail: `${summary?.devices.offline ?? 0} ${t('offline').toLowerCase()}`, icon: <DevicesOtherOutlined />, tone: '#258194' },
  ];

  return (
    <Stack spacing={{ xs: 2.5, md: 3 }}>
      <PageHeader title={t('dashboardTitle')} subtitle={t('dashboardSubtitle')} />

      <Grid container spacing={1.75}>
        {stats.map((stat) => <Grid key={stat.label} size={{ xs: 12, sm: 6, xl: 4 }}>
          <StatCard {...stat} loading={loading} />
        </Grid>)}
      </Grid>

      <Grid container spacing={2} sx={{ alignItems: 'stretch' }}>
        {multiBranchEnabled && <Grid size={{ xs: 12, lg: 7 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2, justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
                <Box>
                  <Typography variant="h6">{t('branchLocations')}</Typography>
                  <Typography variant="body2" color="text.secondary">{t('branchMapHint')}</Typography>
                </Box>
                <Button component={Link} to="/branches" endIcon={<ArrowForwardRounded />} size="small">{t('manageBranches')}</Button>
              </Stack>
              {loading ? <Box sx={{ height: 360, display: 'grid', placeItems: 'center' }}><CircularProgress /></Box> : <BranchMap branches={branchData} height={360} />}
            </CardContent>
          </Card>
        </Grid>}

        <Grid size={{ xs: 12, lg: multiBranchEnabled ? 5 : 12 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack direction="row" spacing={1} sx={{ mb: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="h6">{t('workforceStatus')}</Typography>
                  <Typography variant="body2" color="text.secondary">{t('employeeStatusBreakdown')}</Typography>
                </Box>
                <Chip size="small" label={`${formatNumber(statusTotal)} ${t('employees').toLowerCase()}`} variant="outlined" />
              </Stack>
              {loading ? <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress size={24} /></Box> : (
                <Stack spacing={2.2}>
                  <Stack direction="row" spacing={0.45} sx={{ height: 12, overflow: 'hidden', borderRadius: 99, bgcolor: 'action.hover' }}>
                    {statusSegments.filter((item) => item.value > 0).map((item) => <Box key={item.key} sx={{ width: `${statusTotal ? item.value / statusTotal * 100 : 0}%`, bgcolor: item.bar, borderRadius: 99, transition: 'width .35s ease' }} />)}
                  </Stack>
                  {statusSegments.map((item) => (
                    <Stack key={item.key} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Box sx={{ width: 9, height: 9, borderRadius: 99, bgcolor: item.bar, flex: '0 0 auto' }} />
                      <Typography variant="body2" sx={{ flex: 1 }}>{t(item.key)}</Typography>
                      <Typography variant="body2" fontWeight={750}>{formatNumber(item.value)}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 42, textAlign: 'end' }}>{statusTotal ? `${Math.round(item.value / statusTotal * 100)}%` : '0%'}</Typography>
                    </Stack>
                  ))}
                </Stack>
              )}
              <Box sx={{ mt: 2.8, p: 1.6, borderRadius: 2.5, bgcolor: 'action.hover' }}>
                <Typography variant="body2" fontWeight={700}>{t('deviceHealth')}</Typography>
                <Stack direction="row" sx={{ mt: 1, justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">{t('onlineDevices')}</Typography>
                  <Typography variant="body2" fontWeight={700}>{summary?.devices.online ?? 0} / {summary?.devices.total ?? 0}</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={summary?.devices.total ? summary.devices.online / summary.devices.total * 100 : 0} color={(summary?.devices.offline ?? 0) > 0 ? 'warning' : 'success'} sx={{ mt: 1, height: 7, borderRadius: 99 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {multiBranchEnabled && <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Box sx={{ mb: 2 }}>
            <Typography variant="h6">{t('branchCoverage')}</Typography>
            <Typography variant="body2" color="text.secondary">{t('branchCoverageSubtitle')}</Typography>
          </Box>
          <BranchCoverage />
        </CardContent>
      </Card>}

      {multiBranchEnabled && <Grid container spacing={1.75}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack direction="row" spacing={1} sx={{ mb: 2, justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="h6">{t('employeesByBranch')}</Typography>
                  <Typography variant="body2" color="text.secondary">{t('activeEmployeesPerBranch')}</Typography>
                </Box>
                <Button component={Link} to="/employees" endIcon={<ArrowForwardRounded />} size="small">{t('viewAll')}</Button>
              </Stack>
              {loading ? <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box> : branchData.length === 0 ? (
                <Box sx={{ py: 4, textAlign: 'center' }}><Typography color="text.secondary">{t('noResultsHint', { item: t('branches').toLowerCase() })}</Typography></Box>
              ) : (
                <Stack spacing={1.55} sx={{ maxHeight: 355, overflowY: 'auto', pr: 0.75 }}>
                  {branchData.map((branch) => (
                    <Stack key={branch.id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                      <Box sx={{ width: { xs: 100, sm: 150 }, flex: '0 0 auto', minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={650} noWrap>{branch.name}</Typography>
                        <Typography variant="caption" color="text.secondary">{branch.code}{!branch.active ? ` · ${t('inactive')}` : ''}</Typography>
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 36, height: 10, borderRadius: 99, bgcolor: 'action.hover', overflow: 'hidden' }}>
                        <Box sx={{ width: `${branch.activeEmployees / maxBranchEmployees * 100}%`, height: '100%', borderRadius: 99, bgcolor: branch.active ? 'primary.main' : 'text.disabled', transition: 'width .35s ease' }} />
                      </Box>
                      <Typography variant="body2" fontWeight={750} sx={{ minWidth: 26, textAlign: 'end' }}>{branch.activeEmployees}</Typography>
                    </Stack>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Typography variant="h6">{t('quickActions')}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35, mb: 1.75 }}>{t('dashboardActionsHint')}</Typography>
              <Stack spacing={1}>
                {[
                  { to: '/employees', label: t('addEmployee'), icon: <Groups2Outlined /> },
                  { to: '/branches', label: t('manageBranches'), icon: <ApartmentOutlined /> },
                  { to: '/devices', label: t('manageDevices'), icon: <DevicesOtherOutlined /> },
                ].map((action) => (
                  <Button key={action.to} component={Link} to={action.to} variant="outlined" color="inherit" startIcon={action.icon} endIcon={<ArrowForwardRounded />} sx={{ justifyContent: 'flex-start', py: 1.15, px: 1.5, borderColor: 'divider', color: 'text.primary', '& .MuiButton-endIcon': { ml: 'auto' } }}>
                    {action.label}
                  </Button>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>}
    </Stack>
  );
};

export default DashboardPage;
