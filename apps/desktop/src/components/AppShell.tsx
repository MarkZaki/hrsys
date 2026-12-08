import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import DevicesOtherOutlined from '@mui/icons-material/DevicesOtherOutlined';
import Groups2Outlined from '@mui/icons-material/Groups2Outlined';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import PaidOutlined from '@mui/icons-material/PaidOutlined';
import BackupOutlined from '@mui/icons-material/BackupOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import SummarizeOutlined from '@mui/icons-material/SummarizeOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import TranslateOutlined from '@mui/icons-material/TranslateOutlined';
import TickinLogo from './TickinLogo';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import Stack from './LayoutStack';
import {
  AppBar, Avatar, Box, Chip, Divider, Drawer, IconButton, List, ListItemButton,
  ListItemIcon, ListItemText, Toolbar, Tooltip, Typography, useMediaQuery, useTheme, Dialog, DialogTitle, DialogContent, TextField,
} from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { Language, usePreferences } from '../context/PreferencesContext';
import { multiBranchEnabled } from '../config';
import { api } from '../apiWrapper';

const drawerWidth = 248;
const AppShell: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { t } = useTranslation();
  const { logout, role, fullName } = useAuth();
  const { language, mode, setLanguage, toggleMode, direction } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const isCompact = useMediaQuery(theme.breakpoints.between('md', 'lg'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [employeeOptions, setEmployeeOptions] = useState<Array<{ id: string; fullName: string; employeeCode: string }>>([]);
  const [deviceCounts, setDeviceCounts] = useState({ total: 0, online: 0 });
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const { data } = await api.get<Array<{ status?: string }>>('/devices');
        if (active) setDeviceCounts({ total: data.length, online: data.filter((item) => item.status === 'online').length });
      } catch { if (active) setDeviceCounts({ total: 0, online: 0 }); }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => { void api.get<Array<{ id: string; fullName: string; employeeCode: string }>>('/employees').then(({ data }) => setEmployeeOptions(data)).catch(() => setEmployeeOptions([])); }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setQuickSearchOpen(true); } if (event.key === 'Escape') setQuickSearchOpen(false); };
    window.addEventListener('keydown', onKeyDown); return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems = [
    { label: t('overview'), to: '/dashboard', icon: <DashboardOutlined /> },
    ...(multiBranchEnabled ? [{ label: t('branches'), to: '/branches', icon: <ApartmentOutlined /> }] : []),
    { label: t('devices'), to: '/devices', icon: <DevicesOtherOutlined /> },
    { label: t('employees'), to: '/employees', icon: <Groups2Outlined /> },
    { label: t('attendanceTitle'), to: '/attendance', icon: <FactCheckOutlined /> },
    { label: t('reportsTitle'), to: '/reports', icon: <SummarizeOutlined /> },
    { label: t('payroll'), to: '/payroll', icon: <PaidOutlined /> },
    { label: t('ruleSettingsTitle'), to: '/rules', icon: <TuneOutlined /> },
    ...(role === 'admin' ? [{ label: t('backupRestore'), to: '/backup', icon: <BackupOutlined /> }] : []),
    ...(role === 'admin' ? [{ label: t('userManagement'), to: '/users', icon: <ManageAccountsOutlined /> }] : []),
  ];
  const titleByPath: Record<string, string> = {
    '/dashboard': t('overview'), '/devices': t('devices'), '/employees': t('employees'),
    '/attendance': t('attendanceTitle'), '/reports': t('reportsTitle'), '/payroll': t('payroll'),
    '/rules': t('ruleSettingsTitle'), '/backup': t('backupRestore'), '/users': t('userManagement'),
    '/branches': t('branches'),
  };
  const pageTitle = titleByPath[location.pathname] || (location.pathname.startsWith('/employees/') ? t('employeeProfile') : t('appName'));
  const backable = location.pathname.startsWith('/employees/');
  const navigation = (
    <Box className="tickin-sidebar" dir={direction} sx={{ height: '100%', display: 'flex', flexDirection: 'column', px: 1.5, py: 2, borderInlineEnd: 1 }}>
      <Stack direction="row" spacing={1.4} alignItems="center" sx={{ px: 1.25, pb: 3 }}>
        <TickinLogo size={38} />
        <Box sx={{ minWidth: 0, display: isCompact ? 'none' : 'block' }}>
          <Typography sx={{ fontSize: 17, fontWeight: 750, lineHeight: 1.15 }}>{t('appName')}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap>{t('workspace')}</Typography>
        </Box>
      </Stack>
      <List component="div" disablePadding sx={{ display: 'grid', gap: .5 }}>
        {navItems.map((item) => {
          const selected = location.pathname === item.to || (item.to === '/employees' && location.pathname.startsWith('/employees/')) || (item.to === '/dashboard' && location.pathname === '/');
          return <Tooltip key={item.to} title={isCompact ? item.label : ''} placement={direction === 'rtl' ? 'left' : 'right'}><ListItemButton className={`tickin-nav-item${isCompact ? ' tickin-sidebar-item' : ''}`} component={Link} to={item.to} selected={selected} aria-current={selected ? 'page' : undefined} aria-label={item.label} onClick={() => setMobileOpen(false)} sx={{ px: isCompact ? 1 : 1.25 }}>
            <ListItemIcon sx={{ minWidth: isCompact ? 0 : 38, color: 'inherit' }}>{item.icon}</ListItemIcon>{!isCompact && <ListItemText primary={item.label} slotProps={{ primary: { sx: { fontSize: 13, fontWeight: selected ? 700 : 550 } } }} />}
          </ListItemButton></Tooltip>;
        })}
      </List>
      <Box sx={{ flex: 1 }} />
      <Divider sx={{ mb: 1.5 }} />
      <ListItemButton component={Link} to="/devices" className="tickin-status-link" sx={{ px: 1.25, py: 1 }} aria-label={isCompact ? t('deviceLiveStatus') : undefined}>
        <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: deviceCounts.online === deviceCounts.total && deviceCounts.total > 0 ? 'success.main' : 'warning.main', mr: 1.25, flexShrink: 0 }} />
        {!isCompact && <Stack spacing={.5} sx={{ minWidth: 0 }}><Typography variant="caption" display="block" noWrap fontWeight={650}>{deviceCounts.online === deviceCounts.total && deviceCounts.total > 0 ? t('deviceLiveSync') : t('deviceSyncAttention')}</Typography><Typography variant="caption" color="text.secondary" dir="ltr" noWrap>{t('deviceCount', { count: deviceCounts.total })}</Typography></Stack>}
      </ListItemButton>
    </Box>
  );

  return <Box className="tickin-shell" dir={direction} sx={{ minHeight: '100vh', display: 'flex' }}>
    <Box component="nav" sx={{ width: { md: isCompact ? 76 : drawerWidth }, flexShrink: { md: 0 } }} aria-label={t('overview')}>
      <Drawer variant={isDesktop ? 'permanent' : 'temporary'} anchor="left" open={isDesktop || mobileOpen} onClose={() => setMobileOpen(false)} ModalProps={{ keepMounted: true }} sx={{ '& .MuiDrawer-paper': { width: { xs: 'min(86vw, 320px)', md: isCompact ? 76 : drawerWidth }, boxSizing: 'border-box', border: 0, bgcolor: 'var(--tickin-sidebar)' } }}>{navigation}</Drawer>
    </Box>
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
      <AppBar className="tickin-topbar" position="sticky" color="transparent" elevation={0} sx={{ borderBottom: 1 }}>
        <Toolbar sx={{ minHeight: 'var(--tickin-header) !important', gap: 1, px: { xs: 1.5, md: 3 } }}>
          {!isDesktop && <Tooltip title={t('openNavigation')}><IconButton aria-label={t('openNavigation')} onClick={() => setMobileOpen(true)}><MenuOutlined /></IconButton></Tooltip>}
          {backable && <Tooltip title={t('back')}><IconButton aria-label={t('back')} onClick={() => navigate(-1)} sx={{ border: 1, borderColor: 'divider' }}><ArrowBackOutlined sx={{ transform: direction === 'rtl' ? 'rotate(180deg)' : undefined }} /></IconButton></Tooltip>}
          <Typography variant="h6" sx={{ fontSize: 20, fontWeight: 700 }}>{pageTitle}</Typography>
          <Tooltip title={t('quickSearchHint')}><IconButton onClick={() => setQuickSearchOpen(true)} aria-label={t('quickSearch')} sx={{ border: 1, borderColor: 'divider', borderRadius: 2.5 }}><SearchOutlined fontSize="small" /></IconButton></Tooltip>
          <Box sx={{ flex: 1 }} />
          <Tooltip describeChild title={t('toggleLanguage')}><Chip clickable onClick={() => setLanguage((language === 'ar' ? 'en' : 'ar') as Language)} icon={<TranslateOutlined />} label={language === 'ar' ? t('languageEnglish') : t('languageArabic')} variant="outlined" sx={{ borderRadius: 99, px: .5, bgcolor: 'background.paper' }} /></Tooltip>
          <Tooltip title={mode === 'light' ? t('dark') : t('light')}><IconButton className="tickin-theme-control" onClick={toggleMode} aria-label={mode === 'light' ? t('dark') : t('light')}>{mode === 'light' ? <DarkModeOutlined fontSize="small" /> : <LightModeOutlined fontSize="small" />}</IconButton></Tooltip>
          <Chip label={role === 'admin' ? t('adminRole') : role || t('account')} sx={{ bgcolor: 'action.selected', color: 'primary.main', fontWeight: 700 }} />
          <Stack direction="row" alignItems="center" spacing={.5} sx={{ pl: .75, pr: .5, py: .25, border: 1, borderColor: 'divider', borderRadius: 99, bgcolor: 'background.paper', maxWidth: { xs: 44, sm: 220 } }}>
            <Avatar sx={{ width: 30, height: 30, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 12, fontWeight: 700 }}>{(fullName || 'A').trim().charAt(0).toLocaleUpperCase()}</Avatar>
            <Typography variant="body2" noWrap sx={{ display: { xs: 'none', sm: 'block' }, maxWidth: 120 }}>{fullName || t('account')}</Typography>
            <Tooltip title={t('logout')}><IconButton size="small" aria-label={t('logout')} onClick={() => { logout(); navigate('/'); }}><LogoutOutlined fontSize="small" /></IconButton></Tooltip>
          </Stack>
        </Toolbar>
      </AppBar>
      <Box component="main" className="tickin-page" sx={{ p: { xs: 2, sm: 2.5, lg: 3 }, flex: 1 }}>{children}</Box>
    </Box>
    <Dialog open={quickSearchOpen} onClose={() => setQuickSearchOpen(false)} fullWidth maxWidth="sm" aria-labelledby="tickin-quick-search-title">
      <DialogTitle id="tickin-quick-search-title">{t('quickSearch')}</DialogTitle>
      <DialogContent>
        <TextField autoFocus value={quickQuery} onChange={(event) => setQuickQuery(event.target.value)} placeholder={t('quickSearchPlaceholder')} slotProps={{ input: { startAdornment: <SearchOutlined fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} /> } }} />
        <List component="div" sx={{ mt: 1 }}>{[
          ...navItems.filter((item) => !quickQuery || item.label.toLocaleLowerCase().includes(quickQuery.toLocaleLowerCase())).map((item) => ({ label: item.label, sub: t('navigateToPage'), to: item.to, icon: item.icon })),
          ...employeeOptions.filter((employee) => quickQuery && `${employee.fullName} ${employee.employeeCode}`.toLocaleLowerCase().includes(quickQuery.toLocaleLowerCase())).slice(0, 8).map((employee) => ({ label: employee.fullName, sub: employee.employeeCode, to: `/employees/${employee.id}`, icon: <Groups2Outlined /> })),
        ].map((item) => <ListItemButton key={`${item.to}-${item.label}`} component={Link} to={item.to} onClick={() => { setQuickSearchOpen(false); setQuickQuery(''); }} sx={{ borderRadius: 2 }}><ListItemIcon>{item.icon}</ListItemIcon><ListItemText primary={item.label} secondary={item.sub} /></ListItemButton>)}</List>
      </DialogContent>
    </Dialog>
  </Box>;
};

export default AppShell;
