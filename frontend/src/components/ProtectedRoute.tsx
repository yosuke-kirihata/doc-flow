import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../stores/auth-store'

export function ProtectedRoute() {
  const token = useAuthStore((s) => s.token)
  const initialized = useAuthStore((s) => s.initialized)

  if (!initialized) {
    return null
  }
  if (!token) {
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}
