import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuth } from './context/AuthContext';
import { usePreferences } from './context/PreferencesContext';
import AppShell from './components/AppShell';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import BranchList from './pages/BranchList';
import DeviceList from './pages/DeviceList';
import EmployeeList from './pages/EmployeeList';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import SetPasswordPage from './pages/SetPasswordPage';
import UsersPage from './pages/UsersPage';
import PayrollPage from './pages/PayrollPage';
import BackupPage from './pages/BackupPage';
import RulesPage from './pages/RulesPage';
import AttendancePage from './pages/AttendancePage';
import ReportsPage from './pages/ReportsPage';
import { Box } from '@mui/material';
import TickinLogo from './components/TickinLogo';
import { multiBranchEnabled } from './config';
import StyleGuidePage from './pages/StyleGuidePage';
import EmployeeProfilePage from './pages/EmployeeProfilePage';

const App: React.FC = () => {
  const { token, role, ready } = useAuth();
  const { mode } = usePreferences();

  if (!ready) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><TickinLogo size={48} /></Box>;

  if (!token) {
    return <>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/set-password" element={<SetPasswordPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
      <Toaster position="top-center" theme={mode} toastOptions={{ duration: 3500 }} />
    </>;
  }

  return (
    <AppShell>
      <Routes>
        {import.meta.env.DEV && <Route path="/__styleguide" element={<StyleGuidePage />} />}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        {multiBranchEnabled ? <Route path="/branches" element={<BranchList />} /> : <Route path="/branches/*" element={<Navigate to="/dashboard" replace />} />}
        <Route path="/devices" element={<DeviceList />} />
        <Route path="/employees/:id" element={<EmployeeProfilePage />} />
        <Route path="/employees" element={<EmployeeList />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/payroll" element={<PayrollPage />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/backup" element={role === 'admin' ? <BackupPage /> : <Navigate to="/dashboard" replace />} />
        <Route path="/users" element={role === 'admin' ? <UsersPage /> : <Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <Toaster position="top-center" theme={mode} toastOptions={{ duration: 3500 }} />
    </AppShell>
  );
};

export default App;
