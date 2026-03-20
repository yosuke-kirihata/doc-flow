import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/query-client'
import { useAuthStore } from './stores/auth-store'
import { ProtectedRoute } from './components/ProtectedRoute'
import { RoleGuard } from './components/RoleGuard'
import { AppLayout } from './components/layout/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { DocumentListPage } from './pages/DocumentListPage'
import { DocumentNewPage } from './pages/DocumentNewPage'
import { DocumentFormPage } from './pages/DocumentFormPage'
import { DocumentDetailPage } from './pages/DocumentDetailPage'
import { NotificationListPage } from './pages/NotificationListPage'
import { UserManagementPage } from './pages/UserManagementPage'
import apiClient from './lib/api-client'
import type { User } from './types'

function AppInitializer() {
  const initialize = useAuthStore((s) => s.initialize)
  const restoreSession = useAuthStore((s) => s.restoreSession)
  const logout = useAuthStore((s) => s.logout)

  useEffect(() => {
    const token = initialize()
    if (!token) return
    apiClient
      .get<User>('/auth/me')
      .then((resp) => {
        restoreSession(resp.data)
      })
      .catch(() => {
        logout()
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppInitializer />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/documents" element={<DocumentListPage />} />
              <Route path="/documents/new" element={<DocumentNewPage />} />
              <Route path="/documents/create/:docType" element={<DocumentFormPage />} />
              <Route path="/documents/:docId" element={<DocumentDetailPage />} />
              <Route path="/documents/:docId/edit" element={<DocumentFormPage />} />
              <Route path="/notifications" element={<NotificationListPage />} />
              <Route
                path="/users"
                element={
                  <RoleGuard roles={['approver']} fallback={<Navigate to="/dashboard" replace />}>
                    <UserManagementPage />
                  </RoleGuard>
                }
              />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
