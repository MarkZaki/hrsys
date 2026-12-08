import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import DevicesOtherOutlined from '@mui/icons-material/DevicesOtherOutlined';
import Groups2Outlined from '@mui/icons-material/Groups2Outlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Grid, LinearProgress, Typography,
} from '@mui/material';
import Stack from '../components/LayoutStack';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import BranchMap from '../components/BranchMap';
import BranchCoverage from '../components/BranchCoverage';
import StatCard from '../components/ui/StatCard';
import { multiBranchEnabled } from '../config';
import { usePreferences } from '../context/PreferencesContext';

interface Branch {
  id: string; name: string; code: string; active: boolean; address?: string | null;
  latitude?: number | null; longitude?: number | null; activeEmployees: number;
}
interface Summary {
  employees: { total: number; active: number; inactive: number; onLeave: number; archived: number; hiresThisMonth: number; unassigned: number };
  branches: { total: number; active: number; inactive: number; unlocated: number; byEmployeeCount: Branch[] };
  devices: { total: number; online: number; offline: number };
}

const DashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const { direction } = usePreferences();
  const forwardIcon = <ArrowForwardOutlined sx={{ transform: direction === 'rtl' ? 'rotate(180deg)' : undefined }} />;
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
    { key: 'active', value: workforce?.active ?? 0, bar: 'success.main' },
    { key: 'inactive', value: workforce?.inactive ?? 0, bar: 'text.disabled' },
    { key: 'onLeave', value: workforce?.onLeave ?? 0, bar: 'warning.main' },
    { key: 'archived', value: workforce?.archived ?? 0, bar: 'error.main' },
  ];

  const stats = [
    { label: t('totalEmployees'), value: workforce?.total ?? 0, detail: t('allEmployeeRecords'), icon: <Groups2Outlined />, tone: 'primary', href: '/employees' },
    { label: t('activeEmployees'), value: workforce?.active ?? 0, detail: t('currentlyActive'), icon: <CheckCircleOutlineOutlined />, tone: 'success', href: '/employees?status=active' },
    { label: t('newHiresThisMonth'), value: workforce?.hiresThisMonth ?? 0, detail: t('hiredThisMonth'), icon: <PersonAddAltOutlined />, tone: 'info', href: '/employees' },
    ...(multiBranchEnabled ? [{ label: t('activeBranches'), value: summary?.branches.active ?? 0, detail: `${summary?.branches.total ?? 0} ${t('totalBranches').toLowerCase()}`, icon: <ApartmentOutlined />, tone: 'secondary', href: '/branches' }] : []),
    { label: t('onlineDevices'), value: summary?.devices.online ?? 0, detail: `${summary?.devices.offline ?? 0} ${t('offline').toLowerCase()}`, icon: <DevicesOtherOutlined />, tone: 'info', href: '/devices' },
    { label: t('offlineDevices'), value: summary?.devices.offline ?? 0, detail: t('deviceSyncAttention'), icon: <PersonOffOutlined />, tone: 'warning', href: '/devices?status=offline' },
  ];

  return (
    <Stack spacing={{ xs: 2.5, md: 3 }}>
      <Grid container spacing={1.75}>
        {stats.map((stat) => <Grid key={stat.label} size={{ xs: 12, sm: 6, md: 4, lg: 2.4 }}>
          <StatCard {...stat} loading={loading} />
        </Grid>)}
      </Grid>

      <Grid container spacing={1.75} sx={{ alignItems: 'stretch' }}>
        {multiBranchEnabled && <Grid size={{ xs: 12, lg: 7 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 1.75, sm: 2.5 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1.5} sx={{ mb: 1.75 }}>
                <Box>
                  <Typography variant="h6">{t('branchLocations')}</Typography>
                  <Typography variant="body2" color="text.secondary">{t('branchMapHint')}</Typography>
                </Box>
                <Button component={Link} to="/branches" endIcon={forwardIcon} size="small">{t('manageBranches')}</Button>
              </Stack>
              {loading ? <Box sx={{ height: 360, display: 'grid', placeItems: 'center' }}><CircularProgress /></Box> : <BranchMap branches={branchData} height={360} />}
            </CardContent>
          </Card>
        </Grid>}

        <Grid size={{ xs: 12, lg: multiBranchEnabled ? 5 : 12 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: 2.25 }}>
                <Box>
                  <Typography variant="h6">{t('workforceStatus')}</Typography>
                  <Typography variant="body2" color="text.secondary">{t('employeeStatusBreakdown')}</Typography>
                </Box>
                <Chip size="small" label={`${statusTotal.toLocaleString()} ${t('employees').toLowerCase()}`} variant="outlined" />
              </Stack>
              {loading ? <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress size={24} /></Box> : (
                <Stack spacing={2.2}>
                  <Stack direction="row" spacing={0.45} sx={{ height: 12, overflow: 'hidden', borderRadius: 99, bgcolor: 'action.hover' }}>
                    {statusSegments.filter((item) => item.value > 0).map((item) => <Box key={item.key} sx={{ width: `${statusTotal ? item.value / statusTotal * 100 : 0}%`, bgcolor: item.bar, borderRadius: 99, transition: 'width .35s ease' }} />)}
                  </Stack>
                  {statusSegments.map((item) => (
                    <Stack key={item.key} direction="row" alignItems="center" spacing={1}>
                      <Box sx={{ width: 9, height: 9, borderRadius: 99, bgcolor: item.bar, flex: '0 0 auto' }} />
                      <Typography variant="body2" sx={{ flex: 1 }}>{t(item.key)}</Typography>
                      <Typography variant="body2" fontWeight={750}>{item.value.toLocaleString()}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 42, textAlign: 'end' }}>{statusTotal ? `${Math.round(item.value / statusTotal * 100)}%` : '0%'}</Typography>
                    </Stack>
                  ))}
                </Stack>
              )}
              <Box sx={{ mt: 2.8, p: 1.6, borderRadius: 2.5, bgcolor: 'action.hover' }}>
                <Typography variant="body2" fontWeight={700}>{t('deviceHealth')}</Typography>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1 }}>
                  <Typography variant="body2" color="text.secondary">{t('onlineDevices')}</Typography>
                  <Typography variant="body2" fontWeight={700}>{summary?.devices.online ?? 0} / {summary?.devices.total ?? 0}</Typography>
                </Stack>
                <LinearProgress aria-label={t('devices')} variant="determinate" value={summary?.devices.total ? summary.devices.online / summary.devices.total * 100 : 0} color={(summary?.devices.offline ?? 0) > 0 ? 'warning' : 'success'} sx={{ mt: 1, height: 7, borderRadius: 99 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {multiBranchEnabled && <Card>
        <CardContent sx={{ p: { xs: 1.75, sm: 2.5 } }}>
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
            <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                <Box>
                  <Typography variant="h6">{t('employeesByBranch')}</Typography>
                  <Typography variant="body2" color="text.secondary">{t('activeEmployeesPerBranch')}</Typography>
                </Box>
                <Button component={Link} to="/employees" endIcon={forwardIcon} size="small">{t('viewAll')}</Button>
              </Stack>
              {loading ? <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box> : branchData.length === 0 ? (
                <Box sx={{ py: 4, textAlign: 'center' }}><Typography color="text.secondary">{t('noResultsHint', { item: t('branches').toLowerCase() })}</Typography></Box>
              ) : (
                <Stack spacing={1.55} sx={{ maxHeight: 355, overflowY: 'auto', pr: 0.75 }}>
                  {branchData.map((branch) => (
                    <Stack key={branch.id} direction="row" alignItems="center" spacing={1.25}>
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
            <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Typography variant="h6">{t('quickActions')}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35, mb: 1.75 }}>{t('dashboardActionsHint')}</Typography>
              <Stack spacing={1}>
                {[
                  { to: '/employees', label: t('addEmployee'), icon: <Groups2Outlined /> },
                  { to: '/branches', label: t('manageBranches'), icon: <ApartmentOutlined /> },
                  { to: '/devices', label: t('manageDevices'), icon: <DevicesOtherOutlined /> },
                ].map((action) => (
                  <Button key={action.to} component={Link} to={action.to} variant="outlined" color="inherit" startIcon={action.icon} endIcon={forwardIcon} sx={{ justifyContent: 'flex-start', py: 1.15, px: 1.5, borderColor: 'divider', color: 'text.primary', '& .MuiButton-endIcon': { ml: 'auto' } }}>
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
