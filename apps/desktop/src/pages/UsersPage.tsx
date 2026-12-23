import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Menu, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import { api } from '../apiWrapper';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import { formatDateTime } from '../format';
import { apiErrorKey } from '../apiErrors';

type UserRecord = {
  id: string; username: string; email: string | null; fullName: string; role: 'admin' | 'hr'; active: boolean;
  status: 'active' | 'invited' | 'deactivated'; emailVerifiedAt: string | null; lastLoginAt: string | null; lockedUntil: string | null;
  actionTokens: Array<{ kind: string; deliveryStatus: string; expiresAt: string; sentAt: string | null; consumedAt: string | null }>;
};
type Form = { fullName: string; email: string; username: string; role: 'admin' | 'hr' };
const emptyForm: Form = { fullName: '', email: '', username: '', role: 'hr' };
const dateText = (value: string | null) => value ? formatDateTime(value) : '—';

const UsersPage: React.FC = () => {
  const { t } = useTranslation();
  const [users, setUsers] = useState<UserRecord[]>([]); const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0); const [pageSize, setPageSize] = useState(25); const [total, setTotal] = useState(0);
  const [dialog, setDialog] = useState(false); const [editing, setEditing] = useState<UserRecord | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [resetDialog, setResetDialog] = useState(false); const [resetPassword, setResetPassword] = useState(''); const [showTemporaryPassword, setShowTemporaryPassword] = useState(''); const [resetBusy, setResetBusy] = useState(false);
  const [form, setForm] = useState<Form>(emptyForm); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  const [actionUser, setActionUser] = useState<UserRecord | null>(null); const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get<{ items: UserRecord[]; total: number }>('/users', { params: { page: page + 1, pageSize } });
      setUsers(response.data.items); setTotal(response.data.total);
      const lastPage = Math.max(0, Math.ceil(response.data.total / pageSize) - 1);
      if (page > lastPage) setPage(lastPage);
    } catch { toast.error(t('loadFailed', { item: t('userManagement') })); }
    finally { setLoading(false); }
  }, [page, pageSize, t]);
  useEffect(() => { void load(); }, [load]);
  const openCreate = () => { setEditing(null); setForm(emptyForm); setError(''); setDialog(true); };
  const openEdit = (user: UserRecord) => { setEditing(user); setForm({ fullName: user.fullName, email: user.email || '', username: user.username, role: user.role }); setError(''); setDialog(true); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      if (editing) { await api.put(`/users/${editing.id}`, form); toast.success(t('userUpdated')); }
      else {
        const response = await api.post('/users', form);
        if (response.data?.invitation?.deliveryStatus === 'failed') toast.error(t('userActionFailed'));
        else toast.success(t('userCreated'));
      }
      setDialog(false);
      if (!editing && page !== 0) setPage(0);
      else await load();
    } catch (e: any) { setError(t(apiErrorKey(e), t('userSaveFailed'))); }
    finally { setSaving(false); }
  };
  const perform = async (action: 'invite' | 'reset' | 'activate' | 'deactivate') => {
    if (!actionUser) return;
    try {
      if (action === 'invite') { await api.post(`/users/${actionUser.id}/invite`); toast.success(t('invitationSent')); }
      if (action === 'reset') { await api.post(`/users/${actionUser.id}/reset-password`); toast.success(t('resetEmailSentAdmin')); }
      if (action === 'activate') { await api.patch(`/users/${actionUser.id}/activate`); toast.success(t('userActivated')); }
      if (action === 'deactivate') { await api.delete(`/users/${actionUser.id}`); setConfirmDeactivate(false); toast.success(t('userDeactivated')); }
      setActionUser(null); await load();
    } catch (e: any) { toast.error(t(apiErrorKey(e), t('userActionFailed'))); }
  };
  const doTemporaryReset = async () => {
    if (!actionUser) return;
    setResetBusy(true);
    try { const { data } = await api.post(`/users/${actionUser.id}/set-temporary-password`, { password: resetPassword || undefined }); setShowTemporaryPassword(data.temporaryPassword); setResetPassword(''); await load(); }
    catch (e: any) { toast.error(e?.response?.data?.code ? t(`error_${e.response.data.code}`, t('userActionFailed')) : t('userActionFailed')); }
    finally { setResetBusy(false); }
  };
  const unlock = async () => {
    if (!actionUser) return;
    try { await api.post(`/users/${actionUser.id}/unlock`); toast.success(t('accountUnlocked')); await load(); }
    catch { toast.error(t('userActionFailed')); }
    finally { setActionUser(null); }
  };
  const statusLabel = (user: UserRecord) => user.status === 'active' ? t('statusActive') : user.status === 'invited' ? t('statusInvited') : t('statusDeactivated');
  const latest = (user: UserRecord) => user.actionTokens?.[0];
  const deliveryLabel = (user: UserRecord) => {
    const item = latest(user); if (!item) return user.emailVerifiedAt ? t('verified') : t('emailPending');
    if (item.consumedAt) return t('emailConfirmed');
    if (new Date(item.expiresAt) < new Date() && item.deliveryStatus !== 'revoked') return t('emailExpired');
    const labels: Record<string, string> = { sent: t('emailSent'), logged: t('emailLogged'), failed: t('emailFailed'), pending: t('emailPending'), revoked: t('emailExpired') };
    return labels[item.deliveryStatus] || item.deliveryStatus;
  };

  return <Stack spacing={3}>
    <PageHeader title={t('userManagement')} subtitle={t('usersSubtitle')} action={<Button variant="contained" startIcon={<AddRounded />} onClick={openCreate}>{t('addUser')}</Button>} />
    <SectionCard sx={{ overflow: 'hidden' }} contentSx={{ p: 0, '&:last-child': { pb: 0 } }}>
      {error && <Alert severity="error">{error}</Alert>}
      <Box sx={{ overflowX: 'auto' }}><Table size="medium" sx={{ minWidth: 900 }}>
        <TableHead><TableRow><TableCell>{t('userFullName')}</TableCell><TableCell>{t('email')}</TableCell><TableCell>{t('systemRole')}</TableCell><TableCell>{t('accountStatus')}</TableCell><TableCell>{t('invitationStatus')}</TableCell><TableCell>{t('lastLogin')}</TableCell><TableCell align="right">{t('actions')}</TableCell></TableRow></TableHead>
        <TableBody>
          {!users.length && !loading && <TableRow><TableCell colSpan={7}><Box sx={{ py: 5, textAlign: 'center' }}><Typography color="text.secondary">{t('noResults')}</Typography></Box></TableCell></TableRow>}
          {users.map(user => <TableRow key={user.id} hover>
            <TableCell><Typography fontWeight={650}>{user.fullName || user.username}</Typography><Typography variant="caption" color="text.secondary">@{user.username}</Typography></TableCell>
            <TableCell>{user.email || '—'}</TableCell><TableCell>{user.role === 'admin' ? t('adminRole') : t('hrRole')}</TableCell>
            <TableCell><Chip size="small" label={statusLabel(user)} color={user.status === 'active' ? 'success' : user.status === 'invited' ? 'warning' : 'default'} /></TableCell>
            <TableCell><Typography variant="body2">{deliveryLabel(user)}</Typography>{latest(user)?.sentAt && <Typography variant="caption" color="text.secondary">{dateText(latest(user)!.sentAt)}</Typography>}</TableCell>
            <TableCell>{dateText(user.lastLoginAt)}</TableCell>
            <TableCell align="right">
              <IconButton aria-label={t('edit')} onClick={() => openEdit(user)}><EditOutlined fontSize="small" /></IconButton>
              <IconButton aria-label={t('actions')} onClick={e => { setActionUser(user); setAnchor(e.currentTarget); }}><MoreHorizRounded /></IconButton>
            </TableCell>
          </TableRow>)}
          {loading && <TableRow><TableCell colSpan={7}>{t('loading')}</TableCell></TableRow>}
        </TableBody>
      </Table></Box>
      <TablePagination component="div" count={total} page={page} onPageChange={(_, nextPage) => setPage(nextPage)} rowsPerPage={pageSize} onRowsPerPageChange={event => { setPageSize(Number.parseInt(event.target.value, 10)); setPage(0); }} rowsPerPageOptions={[10, 25, 50]} labelRowsPerPage={t('rowsPerPage')} labelDisplayedRows={({ from, to, count }) => t('pagination', { from, to, count })} />
    </SectionCard>
    <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} onClick={() => setAnchor(null)}>
      {actionUser && (actionUser.status === 'invited' || !actionUser.emailVerifiedAt) && <MenuItem onClick={() => void perform('invite')}>{t('resendInvitation')}</MenuItem>}
      {actionUser?.status === 'active' && actionUser.emailVerifiedAt && <MenuItem onClick={() => void perform('reset')}>{t('sendPasswordReset')}</MenuItem>}
      {actionUser?.status === 'active' && <MenuItem onClick={() => { setAnchor(null); setResetPassword(''); setShowTemporaryPassword(''); setResetDialog(true); }}>{t('adminSetTemporaryPassword')}</MenuItem>}
      {actionUser?.lockedUntil && new Date(actionUser.lockedUntil) > new Date() && <MenuItem onClick={() => void unlock()}>{t('unlockAccount')}</MenuItem>}
      {actionUser?.status === 'deactivated' && <MenuItem onClick={() => void perform('activate')}>{t('activateUser')}</MenuItem>}
      {actionUser?.status !== 'deactivated' && <MenuItem onClick={() => setConfirmDeactivate(true)}>{t('deactivateUser')}</MenuItem>}
    </Menu>
    <Dialog open={confirmDeactivate} onClose={() => setConfirmDeactivate(false)}>
      <DialogTitle>{t('deactivateConfirmTitle')}</DialogTitle>
      <DialogContent><Typography color="text.secondary">{t('deactivateConfirmBody')}</Typography></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}><Button onClick={() => setConfirmDeactivate(false)}>{t('cancel')}</Button><Button color="error" variant="contained" onClick={() => void perform('deactivate')}>{t('confirmDeactivate')}</Button></DialogActions>
    </Dialog>
    <Dialog open={resetDialog} onClose={() => { if (!resetBusy) { setResetDialog(false); setShowTemporaryPassword(''); } }} fullWidth maxWidth="sm">
      <DialogTitle>{t('adminSetTemporaryPassword')}</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        <Alert severity="warning">{t('temporaryPasswordWarning')}</Alert>
        {!showTemporaryPassword ? <TextField label={t('temporaryPasswordOptional')} value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} helperText={t('temporaryPasswordGeneratedHint')} /> : <TextField label={t('temporaryPasswordOnce')} value={showTemporaryPassword} InputProps={{ readOnly: true, endAdornment: <Button onClick={() => void navigator.clipboard.writeText(showTemporaryPassword)}>{t('copy')}</Button> }} />}
      </Stack></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}><Button onClick={() => { setResetDialog(false); setShowTemporaryPassword(''); }}>{showTemporaryPassword ? t('done') : t('cancel')}</Button>{!showTemporaryPassword && <Button variant="contained" disabled={resetBusy} onClick={() => void doTemporaryReset()}>{resetBusy ? t('saving') : t('confirmReset')}</Button>}</DialogActions>
    </Dialog>
    <Dialog open={dialog} onClose={() => !saving && setDialog(false)} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={save}>
        <DialogTitle>{editing ? t('editUser') : t('createUser')}</DialogTitle>
        <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
          {!editing && <Alert severity="info">{t('createUserHint')}</Alert>}{error && <Alert severity="error">{error}</Alert>}
          <TextField label={t('userFullName')} value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} required autoFocus />
          <TextField label={t('email')} type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
          <TextField label={t('usernameOptional')} value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} helperText={!form.username ? t('optional') : undefined} />
          <TextField select label={t('systemRole')} value={form.role} onChange={e => setForm({ ...form, role: e.target.value as Form['role'] })}>
            <MenuItem value="hr">{t('hrRole')}</MenuItem><MenuItem value="admin">{t('adminRole')}</MenuItem>
          </TextField>
        </Stack></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}><Button onClick={() => setDialog(false)}>{t('cancel')}</Button><Button type="submit" variant="contained" disabled={saving}>{saving ? t('saving') : editing ? t('save') : t('createUser')}</Button></DialogActions>
      </Box>
    </Dialog>
  </Stack>;
};
export default UsersPage;
