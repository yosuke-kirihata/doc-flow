import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '../lib/api-client'
import type { Document } from '../types'

export function useDocuments() {
  return useQuery<Document[]>({
    queryKey: ['documents'],
    queryFn: async () => {
      const resp = await apiClient.get<Document[]>('/documents')
      return resp.data
    },
  })
}

export function useDocument(id: string) {
  return useQuery<Document>({
    queryKey: ['documents', id],
    queryFn: async () => {
      const resp = await apiClient.get<Document>(`/documents/${id}`)
      return resp.data
    },
    enabled: !!id,
  })
}

export function useCreateDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: {
      title: string
      doc_type: string
      form_data: Record<string, unknown>
      reviewer_id: string | null
      approver_id: string | null
    }) => {
      const resp = await apiClient.post<Document>('/documents', data)
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
}

export function useUpdateDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: {
      title?: string
      form_data?: Record<string, unknown>
      reviewer_id?: string | null
      approver_id?: string | null
    }) => {
      const resp = await apiClient.put<Document>(`/documents/${id}`, data)
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] })
    },
  })
}

export function useSubmitDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const resp = await apiClient.post<Document>(`/documents/${id}/submit`)
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
}

export function useReviewApprove(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const resp = await apiClient.post<Document>(`/documents/${id}/review/approve`)
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
}

export function useReviewReject(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (comment: string) => {
      const resp = await apiClient.post<Document>(`/documents/${id}/review/reject`, { comment })
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
}

export function useFinalApprove(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const resp = await apiClient.post<Document>(`/documents/${id}/approve`)
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
}

export function useFinalReject(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (comment: string) => {
      const resp = await apiClient.post<Document>(`/documents/${id}/reject`, { comment })
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
}

export function useReviseDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (comment: string) => {
      const resp = await apiClient.post<Document>(`/documents/${id}/revise`, { comment })
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
}
