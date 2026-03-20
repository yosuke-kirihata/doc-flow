import { useState, type FormEvent } from 'react'

interface RejectModalProps {
  title: string
  onConfirm: (comment: string) => void
  onCancel: () => void
  isPending?: boolean
}

export function RejectModal({ title, onConfirm, onCancel, isPending = false }: RejectModalProps) {
  const [comment, setComment] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (comment.trim()) {
      onConfirm(comment.trim())
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{title}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              差し戻しコメント <span className="text-red-500">*</span>
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              required
              placeholder="差し戻しの理由を入力してください"
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={isPending}
              className="border border-gray-300 px-4 py-2 rounded hover:bg-gray-50 disabled:opacity-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={!comment.trim() || isPending}
              className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-50"
            >
              {isPending ? '処理中...' : '差し戻す'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
