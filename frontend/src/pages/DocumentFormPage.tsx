import { useState, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useCreateDocument, useDocument, useUpdateDocument } from '../hooks/use-documents'
import { useUsers } from '../hooks/use-users'

const DRAFT_KEY = 'docflow_draft'

export function DocumentFormPage() {
  const { docType: docTypeParam, docId } = useParams<{ docType?: string; docId?: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const isFresh = (location.state as { fresh?: boolean } | null)?.fresh === true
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
      const draft = { title, formData, reviewerId, approverId, docType: docTypeParam }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    }
  }, [title, formData, reviewerId, approverId, docTypeParam, isEditing])

  // Restore draft on mount (new document only, skip if fresh navigation)
  useEffect(() => {
    if (!isEditing && !isFresh) {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (raw) {
        try {
          const draft = JSON.parse(raw)
          if (draft.docType === docTypeParam) {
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
  }, [isEditing, isFresh, docTypeParam])

  const reviewers = users?.filter((u) => u.roles.includes('reviewer')) ?? []
  const approvers = users?.filter((u) => u.roles.includes('approver')) ?? []
  const currentDocType = docTypeParam ?? existingDoc?.doc_type ?? 'report'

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
      navigate(`/documents/${doc.id}`)
    }
  }

  const inputClass = 'w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition'

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
        >
          ← 戻る
        </button>
        <h1 className="text-xl font-bold text-gray-900">
          {isEditing ? '書類の編集' : '新規書類作成'}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-5">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">基本情報</h2>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              タイトル <span className="text-red-500 normal-case font-normal">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="書類のタイトルを入力"
              className={inputClass}
            />
          </div>

          {currentDocType === 'estimate' && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">見積金額</label>
              <input
                type="text"
                value={formData['amount'] ?? ''}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                className={inputClass}
                placeholder="例: 100000"
              />
            </div>
          )}

          {currentDocType === 'report' && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">報告内容</label>
              <textarea
                value={formData['content'] ?? ''}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                rows={5}
                placeholder="報告内容を入力してください"
                className={inputClass}
              />
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-5">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">担当者</h2>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">検討者</label>
            <select
              value={reviewerId}
              onChange={(e) => setReviewerId(e.target.value)}
              className={inputClass}
            >
              <option value="">選択してください</option>
              {reviewers.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">承認者</label>
            <select
              value={approverId}
              onChange={(e) => setApproverId(e.target.value)}
              className={inputClass}
            >
              <option value="">選択してください</option>
              {approvers.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>

        {(createDoc.error || updateDoc.error) && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
            保存に失敗しました。もう一度お試しください。
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={createDoc.isPending || updateDoc.isPending}
            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
          >
            {createDoc.isPending || updateDoc.isPending ? '保存中...' : '保存'}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="border border-gray-200 px-6 py-2.5 rounded-xl text-sm hover:bg-gray-50 transition-colors"
          >
            キャンセル
          </button>
        </div>
      </form>
    </div>
  )
}
