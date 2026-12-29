import { Navigate, Route, Routes } from 'react-router-dom'
import RequesteeLayout from '../layouts/RequesteeLayout'
import LoginPage from '../pages/auth/LoginPage'
import RequestSubmitPage from '../pages/requestee/RequestSubmitPage'
import RequestTrackPage from '../pages/requestee/RequestTrackPage'
import RequestDetailPage from '../pages/requestee/RequestDetailPage'
import PersonnelDashboardPage from '../pages/personnel/PersonnelDashboardPage'
import PersonnelNotificationsPage from '../pages/personnel/PersonnelNotificationsPage'
import PersonnelRequestDetailPage from '../pages/personnel/PersonnelRequestDetailPage'
import PersonnelAccomplishedPage from '../pages/personnel/PersonnelAccomplishedPage'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage'
import AdminRequestsPage from '../pages/admin/AdminRequestsPage'
import AdminPersonnelPage from '../pages/admin/AdminPersonnelPage'
import AdminConfigurationPage from '../pages/admin/AdminConfigurationPage'
import OperationsLayout from '../layouts/OperationsLayout'
import ProtectedRoute from './ProtectedRoute'
import RoleProtectedRoute from './RoleProtectedRoute'
import SuperAdminUsersPage from '../pages/admin/SuperAdminUsersPage'
import SuperAdminAccessPage from '../pages/admin/SuperAdminAccessPage'
import SuperAdminSettingsPage from '../pages/admin/SuperAdminSettingsPage'

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequesteeLayout />}>
        <Route path="/requestee" element={<RequestSubmitPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/requestee/track" element={<RequestTrackPage />} />
          <Route path="/requestee/track/:id" element={<RequestDetailPage />} />
        </Route>
      </Route>
      <Route element={<RoleProtectedRoute roles={['Personnel']} />}>
        <Route element={<OperationsLayout title="Personnel" basePath="/personnel" links={[{ label: 'Assigned requests', to: '/personnel' }, { label: 'Accomplished', to: '/personnel/accomplished' }, { label: 'Notifications', to: '/personnel/notifications' }]} />}>
          <Route path="/personnel" element={<PersonnelDashboardPage />} />
          <Route path="/personnel/requests/:id" element={<PersonnelRequestDetailPage />} />
          <Route path="/personnel/notifications" element={<PersonnelNotificationsPage />} />
          <Route path="/personnel/accomplished" element={<PersonnelAccomplishedPage />} />
        </Route>
      </Route>
      <Route element={<RoleProtectedRoute roles={['Admin', 'Super Admin']} />}>
        <Route element={<OperationsLayout title="Administration" basePath="/admin" links={[{ label: 'Dashboard', to: '/admin' }, { label: 'Requests', to: '/admin/requests' }, { label: 'Personnel', to: '/admin/personnel' }]} />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/requests" element={<AdminRequestsPage />} />
          <Route path="/admin/personnel" element={<AdminPersonnelPage />} />
          <Route element={<RoleProtectedRoute roles={['Super Admin']} />}>
            <Route path="/admin/configuration" element={<AdminConfigurationPage />} />
            <Route path="/admin/users" element={<SuperAdminUsersPage />} />
            <Route path="/admin/access" element={<SuperAdminAccessPage />} />
            <Route path="/admin/system-settings" element={<SuperAdminSettingsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/requestee" replace />} />
    </Routes>
  )
}
