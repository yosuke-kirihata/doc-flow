import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useDocument, useSubmitDocument, useReviewApprove, useReviewReject, useFinalApprove, useFinalReject, downloadAttachment } from '../hooks/use-documents'
import { useAuthStore } from '../stores/auth-store'
import { StatusBadge } from '../components/StatusBadge'
import { RejectModal } from './RejectModal'
import { getAvailableActions } from '../lib/document-actions'
import { formatFileSize } from '../lib/format'
import type { DocumentActionsContext, ActionType, DocumentStatus } from '../types'

type ModalType = 'review_reject' | 'final_reject' | null

const ACTION_LABELS: Record<string, string> = {
  submit: '提出',
  review_approve: '検討承認',
  self_review: '検討承認',
  review_reject: '差し戻し',
  final_approve: '最終承認',
  final_reject: '差し戻し',
  revise: '修正申請',
}

const WORKFLOW_STEPS: { status: DocumentStatus; label: string }[] = [
  { status: 'draft', label: '下書き' },
  { status: 'reviewing', label: '検討中' },
  { status: 'pending_approval', label: '承認待ち' },
  { status: 'approved', label: '承認済み' },
]

function mimeIcon(mime: string) {
  if (mime.includes('pdf')) return '📕'
  if (mime.includes('image')) return '🖼️'
  if (mime.includes('sheet') || mime.includes('excel')) return '📊'
  return '📄'
}

function WorkflowProgress({ status }: { status: DocumentStatus }) {
  const isRejected = status === 'rejected'
  const currentIndex = isRejected ? -1 : WORKFLOW_STEPS.findIndex((s) => s.status === status)

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-6 py-5 mb-6">
      <div className="flex items-center justify-between">
        {WORKFLOW_STEPS.map((step, i) => {
          const isDone = !isRejected && i < currentIndex
          const isCurrent = !isRejected && i === currentIndex
          return (
            <div key={step.status} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                    isDone
                      ? 'bg-emerald-500 text-white'
                      : isCurrent
                        ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                        : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {isDone ? '✓' : i + 1}
                </div>
                <span
                  className={`text-xs mt-1.5 font-medium whitespace-nowrap ${
                    isDone ? 'text-emerald-600' : isCurrent ? 'text-blue-700' : 'text-gray-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {i < WORKFLOW_STEPS.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-2 mb-5 transition-colors ${
                    isDone ? 'bg-emerald-400' : 'bg-gray-100'
                  }`}
                />
              )}
            </div>
          )
        })}
      </div>
      {isRejected && (
        <p className="text-xs text-red-600 font-medium mt-3 text-center">差し戻されました — 修正して再提出してください</p>
      )}
    </div>
  )
}

export function DocumentDetailPage() {
  const { docId } = useParams<{ docId: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const [modal, setModal] = useState<ModalType>(null)

  const { data: doc, isLoading, error } = useDocument(docId ?? '')
  const submitMut = useSubmitDocument(docId ?? '')
  const reviewApproveMut = useReviewApprove(docId ?? '')
  const reviewRejectMut = useReviewReject(docId ?? '')
  const finalApproveMut = useFinalApprove(docId ?? '')
  const finalRejectMut = useFinalReject(docId ?? '')
  const [actionError, setActionError] = useState<string | null>(null)

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (!docId || !UUID_RE.test(docId)) return <p className="text-red-600">無効な書類IDです</p>
  if (isLoading) return <p className="text-gray-500">読み込み中...</p>
  if (error || !doc) return <p className="text-red-600">書類が見つかりません</p>

  const ctx: DocumentActionsContext = {
    status: doc.status,
    createdBy: String(doc.created_by),
    reviewerId: doc.reviewer_id ? String(doc.reviewer_id) : null,
    approverId: doc.approver_id ? String(doc.approver_id) : null,
    currentUserId: user?.id ?? '',
    currentUserRoles: user?.roles ?? [],
  }
  const actions = getAvailableActions(ctx)

  const handleAction = async (action: ActionType) => {
    setActionError(null)
    try {
      switch (action) {
        case 'submit':
          await submitMut.mutateAsync()
          break
        case 'review_approve':
          await reviewApproveMut.mutateAsync()
          break
        case 'review_reject':
          setModal('review_reject')
          return
        case 'final_approve':
          await finalApproveMut.mutateAsync()
          break
        case 'final_reject':
          setModal('final_reject')
          return
        case 'edit':
          navigate(`/documents/${docId}/edit`)
          return
      }
    } catch {
      setActionError('操作に失敗しました。もう一度お試しください。')
    }
  }

  const handleModalConfirm = async (comment: string) => {
    if (!comment.trim()) return
    setActionError(null)
    try {
      if (modal === 'review_reject') {
        await reviewRejectMut.mutateAsync(comment)
      } else if (modal === 'final_reject') {
        await finalRejectMut.mutateAsync(comment)
      }
      setModal(null)
    } catch {
      setActionError('操作に失敗しました。もう一度お試しください。')
    }
  }

  const actionLabels: Record<ActionType, string> = {
    edit: '編集',
    submit: '提出',
    review_approve: '検討承認',
    review_reject: '差し戻し',
    final_approve: '最終承認',
    final_reject: '差し戻し',
  }

  const actionStyles: Record<ActionType, string> = {
    edit: 'border border-gray-300 hover:bg-gray-50',
    submit: 'bg-blue-600 text-white hover:bg-blue-700',
    review_approve: 'bg-green-600 text-white hover:bg-green-700',
    review_reject: 'bg-red-600 text-white hover:bg-red-700',
    final_approve: 'bg-green-600 text-white hover:bg-green-700',
    final_reject: 'bg-red-600 text-white hover:bg-red-700',
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
        >
          ← 戻る
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-gray-900 truncate">{doc.title}</h1>
          <p className="text-xs text-gray-400 mt-0.5">v{doc.revision}</p>
        </div>
        <StatusBadge status={doc.status} />
      </div>

      <WorkflowProgress status={doc.status} />

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 mb-6">
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">書類情報</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div>
            <dt className="text-gray-400 text-xs mb-0.5">作成者</dt>
            <dd className="font-medium text-gray-900">{doc.creator_name ?? '-'}</dd>
          </div>
          <div>
            <dt className="text-gray-400 text-xs mb-0.5">検討者</dt>
            <dd className="font-medium text-gray-900">{doc.reviewer_name ?? '-'}</dd>
          </div>
          <div>
            <dt className="text-gray-400 text-xs mb-0.5">承認者</dt>
            <dd className="font-medium text-gray-900">{doc.approver_name ?? '-'}</dd>
          </div>
          <div>
            <dt className="text-gray-400 text-xs mb-0.5">更新日時</dt>
            <dd className="font-medium text-gray-900">{new Date(doc.updated_at).toLocaleString('ja-JP')}</dd>
          </div>
        </dl>
      </div>

      {doc.description && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 mb-6">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">説明</h2>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{doc.description}</p>
        </div>
      )}

      {doc.attachments.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 mb-6">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">添付ファイル</h2>
          <ul className="divide-y divide-gray-100">
            {doc.attachments.map((att) => (
              <li key={att.id} className="flex items-center gap-3 py-3">
                <span className="text-lg shrink-0">{mimeIcon(att.mime_type)}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{att.file_name}</p>
                  <p className="text-xs text-gray-400">{formatFileSize(att.file_size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadAttachment(docId!, att.id, att.file_name)}
                  className="text-xs text-blue-600 hover:text-blue-800 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors shrink-0"
                >
                  ダウンロード
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {doc.approval_histories.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 mb-6">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">承認履歴</h2>
          <ul className="space-y-4">
            {doc.approval_histories.map((h) => (
              <li key={h.id} className="flex gap-3 text-sm">
                <div className="flex flex-col items-center">
                  <div className="w-2 h-2 rounded-full bg-gray-300 mt-1.5 shrink-0" />
                  <div className="w-px flex-1 bg-gray-100 mt-1" />
                </div>
                <div className="flex-1 pb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-gray-900">{h.actor_name}</span>
                    <span className="text-gray-500 text-xs">{ACTION_LABELS[h.action] ?? h.action}</span>
                    {h.action === 'self_review' && (
                      <span className="text-xs bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded ring-1 ring-amber-200">
                        自己検討
                      </span>
                    )}
                    <span className="text-gray-400 text-xs ml-auto">{new Date(h.acted_at).toLocaleString('ja-JP')}</span>
                  </div>
                  {h.comment && (
                    <p className="text-gray-600 mt-1.5 bg-gray-50 rounded-lg px-3 py-2 text-xs">{h.comment}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {actionError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4">
          {actionError}
        </div>
      )}

      {actions.length > 0 && (
        <div className="flex gap-3 pt-2">
          {actions.map((action) => (
            <button
              key={action}
              onClick={() => handleAction(action)}
              className={`px-5 py-2.5 rounded-lg text-sm font-medium transition-colors ${actionStyles[action]}`}
            >
              {actionLabels[action]}
            </button>
          ))}
        </div>
      )}

      {modal && (
        <RejectModal
          title={modal === 'review_reject' ? '検討差し戻し' : '最終差し戻し'}
          onConfirm={handleModalConfirm}
          onCancel={() => setModal(null)}
          isPending={reviewRejectMut.isPending || finalRejectMut.isPending}
        />
      )}
    </div>
  )
}
