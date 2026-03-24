import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '../lib/api-client'
import type { Attachment, Document } from '../types'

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
      description: string | null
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
      description?: string | null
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

export function useUploadAttachment(docId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      const resp = await apiClient.post<Attachment>(
        `/documents/${docId}/attachments`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
      return resp.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', docId] })
    },
  })
}

export function useDeleteAttachment(docId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (attachmentId: string) => {
      await apiClient.delete(`/documents/${docId}/attachments/${attachmentId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', docId] })
    },
  })
}

export async function downloadAttachment(docId: string, attachmentId: string, fileName: string) {
  const resp = await apiClient.get(`/documents/${docId}/attachments/${attachmentId}`, {
    responseType: 'blob',
  })
  const url = URL.createObjectURL(resp.data as Blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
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
