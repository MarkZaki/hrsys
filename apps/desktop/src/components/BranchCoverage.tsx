import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Stack from './LayoutStack';
import { Box, Card, CardContent, Chip, CircularProgress, Divider, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';

interface CoverageEmployee {
  id: string;
  fullName: string;
  jobTitle?: string | null;
  shiftStart: string;
  shiftEnd: string;
  onVacation: boolean;
  workingNow: boolean;
  ranges: Array<{ start: number; end: number }>;
}
interface BranchCoverageData {
  id: string;
  name: string;
  active: boolean;
  timezone: string;
  localTime: string;
  weekday: string;
  nextWeekday: string;
  minuteOfDay: number;
  workingNowCount: number;
  workingNow: Array<{ id: string; fullName: string; jobTitle?: string | null; shiftStart: string; shiftEnd: string }>;
  employees: CoverageEmployee[];
}

const axisHours = [0, 6, 12, 18, 24];

const BranchCoverage: React.FC = () => {
  const { t } = useTranslation();
  const [branches, setBranches] = useState<BranchCoverageData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.get<BranchCoverageData[]>('/dashboard/branch-coverage')
      .then(({ data }) => { if (mounted) setBranches(data); })
      .catch(() => { if (mounted) toast.error(t('loadFailed', { item: t('branchCoverage').toLowerCase() })); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [t]);

  return (
    <Stack spacing={1.5}>
      {loading ? <Box sx={{ minHeight: 140, display: 'grid', placeItems: 'center' }}><CircularProgress size={26} /></Box> : branches.length === 0 ? (
        <Typography color="text.secondary">{t('noResults')}</Typography>
      ) : branches.map((branch) => {
        const midnightPercent = (1440 - branch.minuteOfDay) / 1440 * 100;
        const minutesUntilMidnight = 1440 - branch.minuteOfDay;
        return (
          <Card key={branch.id} variant="outlined" sx={{ borderRadius: 3, opacity: branch.active ? 1 : 0.72 }}>
            <CardContent sx={{ p: { xs: 1.5, sm: 2 }, '&:last-child': { pb: { xs: 1.5, sm: 2 } } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
                <Stack spacing={0.2}>
                  <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                    <Typography fontWeight={750}>{branch.name}</Typography>
                    {!branch.active && <Chip size="small" label={t('branchClosed')} variant="outlined" />}
                    <Typography variant="caption" color="text.secondary">{branch.timezone} · {t(`day_${branch.weekday}`)} · {branch.localTime}</Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary">{t('nextDayStartsIn', { day: t(`day_${branch.nextWeekday}`), hours: Math.floor(minutesUntilMidnight / 60), minutes: minutesUntilMidnight % 60 })}</Typography>
                </Stack>
                <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
                  <Chip size="small" color={branch.workingNowCount ? 'success' : 'default'} label={branch.workingNowCount ? `${branch.workingNowCount} ${t('workingNow').toLowerCase()}` : t('noOneScheduledNow')} />
                  {branch.workingNow.map((employee) => <Chip key={employee.id} size="small" variant="outlined" label={`${employee.fullName} · ${employee.shiftStart}–${employee.shiftEnd}`} />)}
                </Stack>
              </Stack>
              <Divider sx={{ my: 1.5 }} />
              {branch.employees.length === 0 ? <Typography variant="body2" color="text.secondary">{t('noActiveEmployees')}</Typography> : (
                <Box sx={{ overflowX: 'auto', pb: 0.5 }}>
                  <Box sx={{ minWidth: 580 }}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 190px) minmax(420px, 1fr)', gap: 1, alignItems: 'end', mb: 0.75 }}>
                      <Box />
                      <Box sx={{ height: 20, position: 'relative', color: 'text.secondary' }}>
                        {axisHours.map((hour) => <Typography key={hour} variant="caption" sx={{ position: 'absolute', left: `${hour / 24 * 100}%`, transform: hour === 0 ? 'none' : hour === 24 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{hour === 0 ? t('now') : hour === 24 ? '24h' : `+${hour}h`}</Typography>)}
                      </Box>
                    </Box>
                    <Stack spacing={0.8}>
                      {branch.employees.map((employee) => (
                        <Box key={employee.id} sx={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 190px) minmax(420px, 1fr)', gap: 1, alignItems: 'center' }}>
                          <Stack direction="row" alignItems="center" gap={0.6} minWidth={0}>
                            <Typography variant="caption" fontWeight={650} noWrap title={employee.fullName}>{employee.fullName}</Typography>
                            {employee.onVacation && <Chip size="small" label={t('onVacationToday')} sx={{ height: 20, '& .MuiChip-label': { px: 0.7, fontSize: 10 } }} />}
                          </Stack>
                          <Box sx={{ height: 22, position: 'relative', borderRadius: 1.5, bgcolor: 'action.hover', backgroundImage: 'linear-gradient(to right, transparent calc(25% - 1px), var(--coverage-divider) 25%, transparent calc(25% + 1px), transparent calc(50% - 1px), var(--coverage-divider) 50%, transparent calc(50% + 1px), transparent calc(75% - 1px), var(--coverage-divider) 75%, transparent calc(75% + 1px))', '--coverage-divider': 'color-mix(in srgb, var(--tickin-muted) 20%, transparent)' }}>
                            {employee.ranges.map((range, index) => <Box key={index} title={`${employee.shiftStart}–${employee.shiftEnd}`} sx={{ position: 'absolute', left: `${range.start / 1440 * 100}%`, width: `${(range.end - range.start) / 1440 * 100}%`, top: 4, bottom: 4, minWidth: '2px', borderRadius: 99, bgcolor: employee.workingNow ? 'success.main' : 'primary.main', opacity: employee.workingNow ? 1 : 0.72 }} />)}
                            <Box title={`${t('nextDay')}: ${t(`day_${branch.nextWeekday}`)}`} sx={{ position: 'absolute', zIndex: 1, top: 0, bottom: 0, left: `${midnightPercent}%`, width: 1, borderLeft: '1px dashed', borderColor: 'text.secondary', opacity: 0.7 }} />
                          </Box>
                        </Box>
                      ))}
                    </Stack>
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>
        );
      })}
    </Stack>
  );
};

export default BranchCoverage;
