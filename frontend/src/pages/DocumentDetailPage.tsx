import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useDocument, useSubmitDocument, useReviewApprove, useReviewReject, useFinalApprove, useFinalReject } from '../hooks/use-documents'
import { useAuthStore } from '../stores/auth-store'
import { StatusBadge } from '../components/StatusBadge'
import { RejectModal } from './RejectModal'
import { getAvailableActions } from '../lib/document-actions'
import type { DocumentActionsContext, ActionType } from '../types'

type ModalType = 'review_reject' | 'final_reject' | null

const ACTION_LABELS: Record<string, string> = {
  submit: '提出',
  review_approve: '検討承認',
  self_review: '検討承認',
  review_reject: '検討差し戻し',
  final_approve: '最終承認',
  final_reject: '最終差し戻し',
  revise: '修正申請',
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
    review_reject: '検討差し戻し',
    final_approve: '最終承認',
    final_reject: '最終差し戻し',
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
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-700">
          ← 戻る
        </button>
        <h1 className="text-2xl font-bold text-gray-900 flex-1">{doc.title}</h1>
        <StatusBadge status={doc.status} />
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-gray-500">書類種別</dt>
            <dd className="font-medium">{doc.doc_type}</dd>
          </div>
          <div>
            <dt className="text-gray-500">作成者</dt>
            <dd className="font-medium">{doc.creator_name ?? '-'}</dd>
          </div>
          <div>
            <dt className="text-gray-500">検討者</dt>
            <dd className="font-medium">{doc.reviewer_name ?? '-'}</dd>
          </div>
          <div>
            <dt className="text-gray-500">承認者</dt>
            <dd className="font-medium">{doc.approver_name ?? '-'}</dd>
          </div>
          <div>
            <dt className="text-gray-500">改訂番号</dt>
            <dd className="font-medium">v{doc.revision}</dd>
          </div>
          <div>
            <dt className="text-gray-500">更新日時</dt>
            <dd className="font-medium">{new Date(doc.updated_at).toLocaleString('ja-JP')}</dd>
          </div>
        </dl>
      </div>

      {Object.keys(doc.form_data).length > 0 && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-3">フォームデータ</h2>
          <dl className="space-y-2 text-sm">
            {Object.entries(doc.form_data).map(([key, value]) => (
              <div key={key} className="flex gap-2">
                <dt className="text-gray-500 w-32 shrink-0">{key}</dt>
                <dd className="font-medium">{String(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {doc.approval_histories.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-3">承認履歴</h2>
          <ul className="space-y-3">
            {doc.approval_histories.map((h) => (
              <li key={h.id} className="text-sm border-l-2 border-gray-200 pl-3">
                <span className="font-medium">{h.actor_name}</span>
                <span className="text-gray-500 ml-2">{ACTION_LABELS[h.action] ?? h.action}</span>
                {h.action === 'self_review' && (
                  <span className="ml-1 text-xs bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded">
                    自己検討
                  </span>
                )}
                <span className="text-gray-400 ml-2">{new Date(h.acted_at).toLocaleString('ja-JP')}</span>
                {h.comment && <p className="text-gray-600 mt-1">{h.comment}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {actionError && (
        <p className="text-sm text-red-600 mb-3">{actionError}</p>
      )}

      {actions.length > 0 && (
        <div className="flex gap-3">
          {actions.map((action) => (
            <button
              key={action}
              onClick={() => handleAction(action)}
              className={`px-4 py-2 rounded ${actionStyles[action]}`}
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
