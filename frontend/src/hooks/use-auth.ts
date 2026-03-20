import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import apiClient from '../lib/api-client'
import { useAuthStore } from '../stores/auth-store'
import type { User } from '../types'

interface LoginCredentials {
  email: string
  password: string
}

export function useAuth() {
  const { login, logout, token, user } = useAuthStore()
  const navigate = useNavigate()

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      const tokenResp = await apiClient.post<{ access_token: string }>('/auth/login', credentials)
      const meResp = await apiClient.get<User>('/auth/me', {
        headers: { Authorization: `Bearer ${tokenResp.data.access_token}` },
      })
      return { token: tokenResp.data.access_token, user: meResp.data }
    },
    onSuccess: ({ token, user }) => {
      login(token, user)
      navigate('/dashboard')
    },
  })

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return {
    token,
    user,
    isAuthenticated: !!token,
    login: loginMutation.mutate,
    logout: handleLogout,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,
  }
}
