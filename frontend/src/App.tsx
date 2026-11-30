import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { UserActivityProvider } from './context/UserActivityContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { WebAuditPage } from './pages/webaudit/WebAuditPage';
import { GitAnalyzerPage } from './pages/gitanalyzer/GitAnalyzerPage';
import { CloudSimulatorPage } from './pages/cloudsim/CloudSimulatorPage';
import { AdminConsolePage } from './pages/admin/AdminConsolePage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { AlertsPage } from './pages/AlertsPage';

export function App() {
  return (
    <AppProvider>
      <UserActivityProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/audit-web" element={<WebAuditPage />} />
              <Route
                path="/git-analyzer"
                element={
                  <ProtectedRoute allowedRoles={['ROLE_DEV', 'ROLE_ADMIN']}>
                    <GitAnalyzerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cloud-simulator"
                element={
                  <ProtectedRoute allowedRoles={['ROLE_INFRA', 'ROLE_RSE', 'ROLE_ADMIN']}>
                    <CloudSimulatorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={<Navigate to="/alerts" replace />}
              />
              <Route
                path="/alerts"
                element={
                  <ProtectedRoute allowedRoles={['ROLE_DEV', 'ROLE_INFRA', 'ROLE_RSE', 'ROLE_ADMIN']}>
                    <AlertsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
                    <AdminConsolePage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </UserActivityProvider>
    </AppProvider>
  );
}

export default App;