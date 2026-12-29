import { Navigate, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

export default function RoleProtectedRoute({ roles }: { roles: string[] }) {
  const { session } = useAuth()
  if (!session) return <Navigate to="/login" replace />
  return roles.some((role) => session.user.roles.includes(role))
    ? <Outlet />
    : <Navigate to="/requestee" replace />
}
