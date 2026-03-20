import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '../lib/api-client'
import type { User, Role } from '../types'

export function useUsers() {
  return useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const resp = await apiClient.get<User[]>('/users')
      return resp.data
    },
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { name: string; email: string; password: string; roles: Role[] }) => {
      const resp = await apiClient.post<User>('/users', data)
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useUpdateUserRoles(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (roles: Role[]) => {
      const resp = await apiClient.put<User>(`/users/${userId}/roles`, { roles })
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
