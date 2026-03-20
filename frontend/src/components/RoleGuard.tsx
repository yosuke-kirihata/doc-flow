import type { ReactNode } from 'react'
import { useAuthStore } from '../stores/auth-store'
import type { Role } from '../types'

interface RoleGuardProps {
  roles: Role[]
  children: ReactNode
  fallback?: ReactNode
}

export function RoleGuard({ roles, children, fallback = null }: RoleGuardProps) {
  const user = useAuthStore((s) => s.user)
  const hasRole = user?.roles.some((r) => roles.includes(r)) ?? false
  return hasRole ? <>{children}</> : <>{fallback}</>
}
