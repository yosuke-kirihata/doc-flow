import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDocuments } from '../hooks/use-documents'
import { StatusBadge } from '../components/StatusBadge'
import type { DocumentStatus } from '../types'

const STATUS_OPTIONS: { value: DocumentStatus | ''; label: string }[] = [
  { value: '', label: 'すべて' },
  { value: 'draft', label: '下書き' },
  { value: 'reviewing', label: '検討中' },
  { value: 'pending_approval', label: '承認待ち' },
  { value: 'approved', label: '承認済み' },
  { value: 'rejected', label: '差し戻し' },
]

const DOC_TYPE_OPTIONS = [
  { value: '', label: 'すべて' },
  { value: 'report', label: '作業報告書' },
  { value: 'estimate', label: '工数見積書' },
]

export function DocumentListPage() {
  const { data: documents, isLoading, error } = useDocuments()
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | ''>('')
  const [typeFilter, setTypeFilter] = useState('')

  const filtered = (documents ?? []).filter((doc) => {
    if (statusFilter && doc.status !== statusFilter) return false
    if (typeFilter && doc.doc_type !== typeFilter) return false
    return true
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">書類一覧</h1>
        <Link
          to="/documents/new"
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          新規作成
        </Link>
      </div>

      <div className="flex gap-3 mb-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as DocumentStatus | '')}
          className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="ステータスで絞り込み"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="種別で絞り込み"
        >
          {DOC_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {isLoading && <p className="text-gray-500">読み込み中...</p>}
      {error && <p className="text-red-600">取得に失敗しました</p>}
      {!isLoading && !error && (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-4 py-3">タイトル</th>
                <th className="text-left px-4 py-3">種別</th>
                <th className="text-left px-4 py-3">ステータス</th>
                <th className="text-left px-4 py-3">更新日</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((doc) => (
                <tr key={doc.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link to={`/documents/${doc.id}`} className="text-blue-600 hover:underline">
                      {doc.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {doc.doc_type === 'estimate' ? '工数見積書' : '作業報告書'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(doc.updated_at).toLocaleDateString('ja-JP')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="text-center text-gray-500 py-8">書類がありません</p>
          )}
        </div>
      )}
    </div>
  )
}
