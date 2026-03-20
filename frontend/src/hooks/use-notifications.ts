import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '../lib/api-client'
import type { Notification } from '../types'

interface NotificationListResponse {
  items: Notification[]
  unread_count: number
}

export function useNotifications() {
  return useQuery<NotificationListResponse>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const resp = await apiClient.get<NotificationListResponse>('/notifications')
      return resp.data
    },
  })
}

export function useUnreadCount() {
  const { data } = useNotifications()
  return data?.unread_count ?? 0
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const resp = await apiClient.put(`/notifications/${id}/read`)
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
