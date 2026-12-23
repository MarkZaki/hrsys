import React, { useState } from 'react';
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
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import SummarizeOutlined from '@mui/icons-material/SummarizeOutlined';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import KeyRounded from '@mui/icons-material/KeyRounded';
import {
  AppBar,
  Avatar,
  Box,
  Chip,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { Language, usePreferences } from '../context/PreferencesContext';
import { DurationUnit, DURATION_UNITS } from '../duration';
import { multiBranchEnabled, simulatorEnabled } from '../config';
import ChangePasswordDialog from './ChangePasswordDialog';

const drawerWidth = 256;

const AppShell: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { t } = useTranslation();
  const { logout, role, fullName } = useAuth();
  const { language, mode, setLanguage, toggleMode, direction, digitMode, setDigitMode } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [durationDefault, setDurationDefault] = useState<DurationUnit>(() => (localStorage.getItem('tickin-duration-unit') as DurationUnit) || 'minutes');

  const navItems = [
    { label: t('overview'), to: '/dashboard', icon: <DashboardOutlined /> },
    ...(multiBranchEnabled ? [{ label: t('branches'), to: '/branches', icon: <ApartmentOutlined /> }] : []),
    { label: t('devices'), to: '/devices', icon: <DevicesOtherOutlined /> },
    { label: t('employees'), to: '/employees', icon: <Groups2Outlined /> },
    { label: t('attendanceTitle'), to: '/attendance', icon: <FactCheckOutlined /> },
    ...(simulatorEnabled ? [{ label: t('simulatorTitle'), to: '/simulator', icon: <ScienceOutlined /> }] : []),
    { label: t('reportsTitle'), to: '/reports', icon: <SummarizeOutlined /> },
    { label: t('payroll'), to: '/payroll', icon: <PaidOutlined /> },
    { label: t('ruleSettingsTitle'), to: '/rules', icon: <TuneOutlined /> },
    ...(role === 'admin' ? [{ label: t('backupRestore'), to: '/backup', icon: <BackupOutlined /> }] : []),
    ...(role === 'admin' ? [{ label: t('userManagement'), to: '/users', icon: <ManageAccountsOutlined /> }] : []),
  ];

  const navigation = (
    <Box dir={direction} sx={{ height: '100%', display: 'flex', flexDirection: 'column', px: 2, py: 2 }}>
      <Stack direction="row" spacing={1.5} sx={{ px: 1, pb: 3, alignItems: 'center' }}>
        <Box sx={{ width: 42, height: 42, borderRadius: 2.3, display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 800, fontSize: 21 }}>T</Box>
        <Box>
          <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.1 }}>{t('appName')}</Typography>
          <Typography variant="caption" color="text.secondary">{t('workspace')}</Typography>
        </Box>
      </Stack>

      <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, mb: 1, letterSpacing: '.12em' }}>
        {t('overview')}
      </Typography>
      <List disablePadding sx={{ display: 'grid', gap: 0.5 }}>
        {navItems.map((item) => {
          const selected = location.pathname === item.to || (item.to === '/dashboard' && location.pathname === '/');
          return (
            <ListItemButton
              key={item.to}
              component={Link}
              to={item.to}
              selected={selected}
              onClick={() => setMobileOpen(false)}
              sx={{ borderRadius: 2.5, minHeight: 48, px: 1.5, color: selected ? 'primary.main' : 'text.secondary', '&.Mui-selected': { bgcolor: 'action.selected', fontWeight: 700 }, '&.Mui-selected:hover': { bgcolor: 'action.selected' } }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} slotProps={{ primary: { sx: { fontSize: 14, fontWeight: selected ? 700 : 550 } } }} />
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ flex: 1 }} />
      <Divider sx={{ mb: 2 }} />
      <Tooltip title={t('changePassword')}><IconButton aria-label={t('changePassword')} onClick={() => setPasswordOpen(true)} sx={{ alignSelf: 'flex-start', mb: 1 }}><KeyRounded fontSize="small" /></IconButton></Tooltip>
      <Stack direction="row" spacing={1.5} sx={{ px: 1, py: 0.5, alignItems: 'center' }}>
        <Avatar sx={{ width: 36, height: 36, bgcolor: 'secondary.main', color: '#fff', fontWeight: 700 }}>{fullName?.trim().charAt(0).toLocaleUpperCase() || 'T'}</Avatar>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" fontWeight={700} noWrap>{fullName || t('account')}</Typography>
          <Typography variant="caption" color="text.secondary">{role === 'admin' ? t('adminRole') : role === 'hr' ? t('hrRole') : t('account')}</Typography>
        </Box>
        <Tooltip title={t('logout')}>
          <IconButton size="small" aria-label={t('logout')} onClick={() => { logout(); navigate('/'); }}>
            <LogoutRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    </Box>
  );

  return (
    <>
    <Box dir={direction} sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex' }}>
      <Box component="nav" id="app-navigation" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }} aria-label={t('overview')}>
        <Drawer
          variant={isDesktop ? 'permanent' : 'temporary'}
          // MUI's RTL stylis plugin mirrors the drawer's physical `left` anchor.
          // Passing `right` here gets mirrored back to the left in Arabic.
          anchor="left"
          open={isDesktop || mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ '& .MuiDrawer-paper': { width: { xs: 'min(86vw, 320px)', md: drawerWidth }, boxSizing: 'border-box', border: 0, borderInlineEnd: 1, borderColor: 'divider', bgcolor: 'background.paper' } }}
        >
          {navigation}
        </Drawer>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <AppBar position="sticky" color="transparent" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
          <Toolbar sx={{ minHeight: '72px !important', gap: 1.5, px: { xs: 2, md: 3 } }}>
            {!isDesktop && <IconButton aria-label={t('overview')} aria-expanded={mobileOpen} aria-controls="app-navigation" onClick={() => setMobileOpen(true)}><MenuRounded /></IconButton>}
            <Box sx={{ flex: 1 }} />
            <Chip label={t('account')} size="small" variant="outlined" sx={{ display: { xs: 'none', sm: 'inline-flex' }, borderColor: 'divider', color: 'text.secondary' }} />
            <FormControl size="small" sx={{ minWidth: 96, display: { xs: 'none', md: 'flex' } }}>
              <Select aria-label={t('durationDisplayUnit')} value={durationDefault} onChange={(event) => { const next = event.target.value as DurationUnit; setDurationDefault(next); localStorage.setItem('tickin-duration-unit', next); }}>
                {DURATION_UNITS.map((unit) => <MenuItem key={unit} value={unit}>{t(unit === 'clock' ? 'unitClock' : `unit${unit[0].toUpperCase()}${unit.slice(1)}`)}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 126 }}>
              <Select
                value={language}
                onChange={(event) => setLanguage(event.target.value as Language)}
                inputProps={{ 'aria-label': t('language') }}
                sx={{ borderRadius: 2.5, '& .MuiSelect-select': { py: 1 } }}
              >
                <MenuItem value="en">{t('languageEnglish')}</MenuItem>
                <MenuItem value="ar">{t('languageArabic')}</MenuItem>
                <MenuItem value="fr">{t('languageFrench')}</MenuItem>
              </Select>
            </FormControl>
            {language === 'ar' && <FormControl size="small" sx={{ minWidth: 112 }}>
              <Select value={digitMode} onChange={(event) => setDigitMode(event.target.value as 'locale' | 'western')} inputProps={{ 'aria-label': t('digitFormat') }}>
                <MenuItem value="locale">{t('arabicIndicDigits')}</MenuItem><MenuItem value="western">{t('westernDigits')}</MenuItem>
              </Select>
            </FormControl>}
            <Tooltip title={mode === 'light' ? t('dark') : t('light')}>
              <IconButton onClick={toggleMode} aria-label={mode === 'light' ? t('dark') : t('light')} sx={{ border: 1, borderColor: 'divider', borderRadius: 2.5 }}>
                {mode === 'light' ? <DarkModeRounded fontSize="small" /> : <LightModeRounded fontSize="small" />}
              </IconButton>
            </Tooltip>
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ width: '100%', minWidth: 0, maxWidth: 1500, mx: 'auto', p: { xs: 2, sm: 3, lg: 4 }, flex: 1 }}>
          {children}
        </Box>
      </Box>
    </Box>
      <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </>
  );
};

export default AppShell;
