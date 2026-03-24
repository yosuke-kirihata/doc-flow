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
  email?: string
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

export interface Attachment {
  id: string
  file_name: string
  file_size: number
  mime_type: string
  uploaded_by: string
  created_at: string
}

export interface Document {
  id: string
  title: string
  description: string | null
  status: DocumentStatus
  created_by: string
  reviewer_id: string | null
  approver_id: string | null
  attachments: Attachment[]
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
  document_id: string
  message: string
  is_read: boolean
  created_at: string
}
