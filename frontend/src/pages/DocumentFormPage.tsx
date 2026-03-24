import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useCreateDocument, useDocument, useUpdateDocument, useUploadAttachment, useDeleteAttachment, downloadAttachment } from '../hooks/use-documents'
import { useUsers } from '../hooks/use-users'
import { formatFileSize } from '../lib/format'
import apiClient from '../lib/api-client'

const DRAFT_KEY = 'docflow_draft'
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const ACCEPTED_TYPES = '.pdf,.xlsx,.xls,.docx,.doc,.png,.jpg,.jpeg,.gif'

function mimeIcon(mime: string) {
  if (mime.includes('pdf')) return '📕'
  if (mime.includes('image')) return '🖼️'
  if (mime.includes('sheet') || mime.includes('excel')) return '📊'
  return '📄'
}

export function DocumentFormPage() {
  const { docId } = useParams<{ docId?: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const isFresh = (location.state as { fresh?: boolean } | null)?.fresh === true
  const isEditing = !!docId

  const { data: existingDoc } = useDocument(docId ?? '')
  const { data: users } = useUsers()
  const createDoc = useCreateDocument()
  const updateDoc = useUpdateDocument(docId ?? '')
  const uploadAttachment = useUploadAttachment(docId ?? '')
  const deleteAttachment = useDeleteAttachment(docId ?? '')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [reviewerId, setReviewerId] = useState('')
  const [approverId, setApproverId] = useState('')
  const [uploading, setUploading] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])

  useEffect(() => {
    if (existingDoc) {
      setTitle(existingDoc.title)
      setDescription(existingDoc.description ?? '')
      setReviewerId(existingDoc.reviewer_id ?? '')
      setApproverId(existingDoc.approver_id ?? '')
    }
  }, [existingDoc])

  useEffect(() => {
    if (!isEditing) {
      const draft = { title, description, reviewerId, approverId }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    }
  }, [title, description, reviewerId, approverId, isEditing])

  useEffect(() => {
    if (!isEditing && !isFresh) {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (raw) {
        try {
          const draft = JSON.parse(raw)
          setTitle(draft.title ?? '')
          setDescription(draft.description ?? '')
          setReviewerId(draft.reviewerId ?? '')
          setApproverId(draft.approverId ?? '')
        } catch {
          // ignore parse errors
        }
      }
    }
  }, [isEditing, isFresh])

  const reviewers = users?.filter((u) => u.roles.includes('reviewer')) ?? []
  const approvers = users?.filter((u) => u.roles.includes('approver')) ?? []
  const attachments = existingDoc?.attachments ?? []
  const canModifyAttachments = !existingDoc || existingDoc.status === 'draft' || existingDoc.status === 'rejected'

  const handleFileSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setFileError(null)

    for (const file of Array.from(files)) {
      if (file.size > MAX_FILE_SIZE) {
        setFileError(`「${file.name}」は10MBを超えています`)
        return
      }
    }

    if (!docId) {
      // 新規作成時はローカルにキューイングし、保存後にアップロード
      setPendingFiles((prev) => [...prev, ...Array.from(files)])
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        await uploadAttachment.mutateAsync(file)
      }
    } catch {
      setFileError('ファイルのアップロードに失敗しました')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDeleteAttachment = async (attachmentId: string) => {
    try {
      await deleteAttachment.mutateAsync(attachmentId)
    } catch {
      setFileError('ファイルの削除に失敗しました')
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isEditing) {
      await updateDoc.mutateAsync({
        title,
        description: description || null,
        reviewer_id: reviewerId || null,
        approver_id: approverId || null,
      })
      navigate(`/documents/${docId}`)
    } else {
      const doc = await createDoc.mutateAsync({
        title,
        description: description || null,
        reviewer_id: reviewerId || null,
        approver_id: approverId || null,
      })
      // 新規作成後、キューイングしたファイルをアップロード
      if (pendingFiles.length > 0) {
        setUploading(true)
        try {
          for (const file of pendingFiles) {
            const formData = new FormData()
            formData.append('file', file)
            await apiClient.post(`/documents/${doc.id}/attachments`, formData, {
              headers: { 'Content-Type': 'multipart/form-data' },
            })
          }
        } catch {
          setUploading(false)
          setFileError('ファイルのアップロードに失敗しました。編集画面から再度お試しください。')
          return
        }
        setUploading(false)
      }
      localStorage.removeItem(DRAFT_KEY)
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

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              説明
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="書類の説明を入力（任意）"
              className={inputClass}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-5">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">添付ファイル</h2>

          {canModifyAttachments && (
            <div
              className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-blue-300 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleFileSelect(e.dataTransfer.files)
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_TYPES}
                multiple
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files)}
              />
              <p className="text-2xl mb-2">📎</p>
              <p className="text-sm text-gray-600">
                {uploading ? 'アップロード中...' : 'クリックまたはドラッグ＆ドロップでファイルをアップロード'}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                PDF, Excel, Word, 画像（最大10MB）
              </p>
            </div>
          )}

          {fileError && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
              {fileError}
            </div>
          )}

          {/* 新規作成時のキューイング済みファイル */}
          {!isEditing && pendingFiles.length > 0 && (
            <ul className="divide-y divide-gray-100">
              {pendingFiles.map((file) => (
                <li key={`${file.name}-${file.size}`} className="flex items-center gap-3 py-3">
                  <span className="text-lg shrink-0">{mimeIcon(file.type)}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                    <p className="text-xs text-gray-400">{formatFileSize(file.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingFiles((prev) => prev.filter((f) => f !== file))}
                    className="text-xs text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                  >
                    削除
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* 編集時のサーバー上の添付ファイル */}
          {isEditing && attachments.length > 0 && (
            <ul className="divide-y divide-gray-100">
              {attachments.map((att) => (
                <li key={att.id} className="flex items-center gap-3 py-3">
                  <span className="text-lg shrink-0">{mimeIcon(att.mime_type)}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{att.file_name}</p>
                    <p className="text-xs text-gray-400">{formatFileSize(att.file_size)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadAttachment(docId!, att.id, att.file_name)}
                      className="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                    >
                      ダウンロード
                    </button>
                    {canModifyAttachments && (
                      <button
                        type="button"
                        onClick={() => handleDeleteAttachment(att.id)}
                        className="text-xs text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                      >
                        削除
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {isEditing && attachments.length === 0 && !canModifyAttachments && (
            <p className="text-sm text-gray-400 text-center py-4">添付ファイルはありません</p>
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
