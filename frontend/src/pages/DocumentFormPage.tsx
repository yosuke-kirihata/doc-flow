import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useCreateDocument, useDocument, useUpdateDocument } from '../hooks/use-documents'
import { useUsers } from '../hooks/use-users'

const DRAFT_KEY = 'docflow_draft'

export function DocumentFormPage() {
  const { docType, docId } = useParams<{ docType?: string; docId?: string }>()
  const navigate = useNavigate()
  const isEditing = !!docId

  const { data: existingDoc } = useDocument(docId ?? '')
  const { data: users } = useUsers()
  const createDoc = useCreateDocument()
  const updateDoc = useUpdateDocument(docId ?? '')

  const [title, setTitle] = useState('')
  const [formData, setFormData] = useState<Record<string, string>>({})
  const [reviewerId, setReviewerId] = useState('')
  const [approverId, setApproverId] = useState('')

  // Load from existing doc when editing
  useEffect(() => {
    if (existingDoc) {
      setTitle(existingDoc.title)
      setFormData(existingDoc.form_data as Record<string, string>)
      setReviewerId(existingDoc.reviewer_id ?? '')
      setApproverId(existingDoc.approver_id ?? '')
    }
  }, [existingDoc])

  // Draft auto-save to localStorage
  useEffect(() => {
    if (!isEditing) {
      const draft = { title, formData, reviewerId, approverId, docType }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    }
  }, [title, formData, reviewerId, approverId, docType, isEditing])

  // Restore draft on mount (new document only)
  useEffect(() => {
    if (!isEditing) {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (raw) {
        try {
          const draft = JSON.parse(raw)
          if (draft.docType === docType) {
            setTitle(draft.title ?? '')
            setFormData(draft.formData ?? {})
            setReviewerId(draft.reviewerId ?? '')
            setApproverId(draft.approverId ?? '')
          }
        } catch {
          // ignore parse errors
        }
      }
    }
  }, [isEditing, docType])

  const reviewers = users?.filter((u) => u.roles.includes('reviewer')) ?? []
  const approvers = users?.filter((u) => u.roles.includes('approver')) ?? []
  const currentDocType = docType ?? existingDoc?.doc_type ?? 'report'

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isEditing) {
      await updateDoc.mutateAsync({
        title,
        form_data: formData,
        reviewer_id: reviewerId || null,
        approver_id: approverId || null,
      })
      navigate(`/documents/${docId}`)
    } else {
      const doc = await createDoc.mutateAsync({
        title,
        doc_type: currentDocType,
        form_data: formData,
        reviewer_id: reviewerId || null,
        approver_id: approverId || null,
      })
      localStorage.removeItem(DRAFT_KEY)
      navigate(`/documents/${doc.id}`)
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {isEditing ? '書類の編集' : '新規書類作成'}
        <span className="ml-2 text-base text-gray-500 font-normal">
          ({currentDocType === 'estimate' ? '見積書' : '報告書'})
        </span>
      </h1>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">タイトル</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {currentDocType === 'estimate' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">見積金額</label>
            <input
              type="text"
              value={formData['amount'] ?? ''}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="例: 100000"
            />
          </div>
        )}

        {currentDocType === 'report' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">報告内容</label>
            <textarea
              value={formData['content'] ?? ''}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              rows={5}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">検討者</label>
          <select
            value={reviewerId}
            onChange={(e) => setReviewerId(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">選択してください</option>
            {reviewers.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">承認者</label>
          <select
            value={approverId}
            onChange={(e) => setApproverId(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">選択してください</option>
            {approvers.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>

        {(createDoc.error || updateDoc.error) && (
          <p className="text-sm text-red-600">保存に失敗しました。もう一度お試しください。</p>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={createDoc.isPending || updateDoc.isPending}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {createDoc.isPending || updateDoc.isPending ? '保存中...' : '保存'}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="border border-gray-300 px-6 py-2 rounded hover:bg-gray-50"
          >
            キャンセル
          </button>
        </div>
      </form>
    </div>
  )
}
