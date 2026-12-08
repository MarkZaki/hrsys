import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Stack from '../components/LayoutStack';
import { Box, Card, CardContent, FormControlLabel, Switch, Typography } from '@mui/material';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import BranchForm from '../components/BranchForm';
import PageHeader from '../components/PageHeader';
import RecordTable, { Column } from '../components/RecordTable';
import RecordToolbar from '../components/RecordToolbar';
import BranchMap from '../components/BranchMap';
import { useAuth } from '../context/AuthContext';

interface Branch { id: string; name: string; code: string; timezone: string; address?: string; latitude?: number | null; longitude?: number | null; active: boolean }

const BranchList: React.FC = () => {
  const { t } = useTranslation();
  const { role } = useAuth();
  const isAdmin = role === 'admin';
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [query, setQuery] = useState('');

  const fetchBranches = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get<Branch[]>('/branches');
      setBranches(response.data);
    } catch {
      toast.error(t('loadFailed', { item: t('branches').toLowerCase() }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void fetchBranches(); }, [fetchBranches]);

  const handleToggle = useCallback(async (branch: Branch) => {
    try {
      await api.put(`/branches/${branch.id}`, { active: !branch.active });
      toast.success(t(branch.active ? 'branchDeactivated' : 'branchActivated'));
      void fetchBranches();
    } catch {
      toast.error(t('saveFailed'));
    }
  }, [fetchBranches, t]);

  const columns = useMemo<Column<Branch>[]>(() => [
    { key: 'name', label: t('branchName'), render: (branch) => <Stack><Typography fontWeight={700}>{branch.name}</Typography>{branch.address && <Typography variant="caption" color="text.secondary">{branch.address}</Typography>}</Stack>, searchValue: (branch) => `${branch.name} ${branch.code} ${branch.address || ''}` },
    { key: 'code', label: t('branchCode'), render: (branch) => <Typography variant="body2" fontWeight={650} sx={{ fontFamily: 'monospace' }}>{branch.code}</Typography>, searchValue: (branch) => branch.code },
    { key: 'timezone', label: t('timezone'), render: (branch) => <Typography variant="body2" color="text.secondary">{branch.timezone}</Typography>, searchValue: (branch) => branch.timezone },
    { key: 'active', label: t('status'), render: (branch) => <FormControlLabel sx={{ m: 0 }} control={<Switch size="small" checked={branch.active} disabled={!isAdmin} onChange={() => { void handleToggle(branch); }} slotProps={{ input: { 'aria-label': t(branch.active ? 'deactivateBranch' : 'activateBranch') } }} />} label={<Typography variant="body2" color={branch.active ? 'success.main' : 'text.secondary'}>{branch.active ? t('active') : t('inactive')}</Typography>} /> },
  ], [handleToggle, isAdmin, t]);

  const openCreate = () => { setEditing(null); setShowForm(true); };
  const openEdit = (branch: Branch) => { setEditing(branch); setShowForm(true); };

  return (
    <>
      <PageHeader title={t('branches')} subtitle={t('branchesSubtitle')} />
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1.5} sx={{ mb: 1.5 }}>
            <Box>
              <Typography variant="h6">{t('branchLocations')}</Typography>
              <Typography variant="body2" color="text.secondary">{t('branchMapHint')}</Typography>
            </Box>
          </Stack>
          <BranchMap branches={branches} height={320} />
        </CardContent>
      </Card>
      <RecordToolbar item={t('branches')} createLabel={t('addBranch')} query={query} onQueryChange={setQuery} onCreate={isAdmin ? openCreate : undefined} />
      <RecordTable rows={branches} columns={columns} loading={loading} query={query} emptyLabel={t('branches')} onEdit={isAdmin ? openEdit : undefined} />
      {showForm && <BranchForm branch={editing ?? undefined} onClose={() => setShowForm(false)} onSaved={() => { void fetchBranches(); }} />}
    </>
  );
};

export default BranchList;
