export type Role = 'creator' | 'reviewer' | 'approver'

export type DocumentStatus =
  | 'draft'
  | 'reviewing'
  | 'pending_approval'
  | 'approved'
  | 'rejected'

export type ActionType =
  | 'edit'
  | 'submit'
  | 'review_approve'
  | 'review_reject'
  | 'final_approve'
  | 'final_reject'

export interface DocumentActionsContext {
  status: DocumentStatus
  createdBy: string
  reviewerId: string | null
  approverId: string | null
  currentUserId: string
  currentUserRoles: Role[]
}

export interface User {
  id: string
  name: string
  email: string
  roles: Role[]
}

export interface ApprovalHistory {
  id: string
  actor_id: string
  actor_name: string
  action: string
  comment: string | null
  acted_at: string
}

export interface Document {
  id: string
  doc_type: string
  title: string
  status: DocumentStatus
  created_by: string
  reviewer_id: string | null
  approver_id: string | null
  form_data: Record<string, unknown>
  pdf_path: string | null
  revision: number
  created_at: string
  updated_at: string
  approval_histories: ApprovalHistory[]
  creator_name: string | null
  reviewer_name: string | null
  approver_name: string | null
}

export interface Notification {
  id: string
  user_id: string
  document_id: string
  message: string
  is_read: boolean
  created_at: string
}
