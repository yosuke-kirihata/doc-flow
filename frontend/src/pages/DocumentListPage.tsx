import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDocuments } from '../hooks/use-documents'
import { StatusBadge } from '../components/StatusBadge'
import type { DocumentStatus } from '../types'

const STATUS_OPTIONS: { value: DocumentStatus | ''; label: string }[] = [
  { value: '', label: 'すべてのステータス' },
  { value: 'draft', label: '下書き' },
  { value: 'reviewing', label: '検討中' },
  { value: 'pending_approval', label: '承認待ち' },
  { value: 'approved', label: '承認済み' },
  { value: 'rejected', label: '差し戻し' },
]

const DOC_TYPE_OPTIONS = [
  { value: '', label: 'すべての種別' },
  { value: 'report', label: '作業報告書' },
  { value: 'estimate', label: '工数見積書' },
]

const DOC_TYPE_LABEL: Record<string, string> = {
  estimate: '工数見積書',
  report: '作業報告書',
}

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <td className="px-4 py-3.5"><div className="h-4 bg-gray-100 rounded w-3/4" /></td>
      <td className="px-4 py-3.5"><div className="h-4 bg-gray-100 rounded w-16" /></td>
      <td className="px-4 py-3.5"><div className="h-5 bg-gray-100 rounded-full w-20" /></td>
      <td className="px-4 py-3.5"><div className="h-4 bg-gray-100 rounded w-20" /></td>
    </tr>
  )
}

export function DocumentListPage() {
  const navigate = useNavigate()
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
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">書類一覧</h1>
        <Link
          to="/documents/new"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
        >
          ＋ 新規作成
        </Link>
      </div>

      <div className="flex gap-2 mb-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as DocumentStatus | '')}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          aria-label="ステータスで絞り込み"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          aria-label="種別で絞り込み"
        >
          {DOC_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        {(statusFilter || typeFilter) && (
          <button
            onClick={() => { setStatusFilter(''); setTypeFilter('') }}
            className="text-sm text-gray-500 hover:text-gray-800 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            クリア
          </button>
        )}
        <span className="ml-auto text-sm text-gray-400 self-center">
          {isLoading ? '...' : `${filtered.length}件`}
        </span>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4">
          書類の取得に失敗しました
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">タイトル</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">種別</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">ステータス</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">更新日</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : (
              filtered.map((doc) => (
                <tr
                  key={doc.id}
                  onClick={() => navigate(`/documents/${doc.id}`)}
                  className="hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3.5 font-medium text-gray-900">{doc.title}</td>
                  <td className="px-4 py-3.5 text-gray-500 text-xs">{DOC_TYPE_LABEL[doc.doc_type] ?? doc.doc_type}</td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="px-4 py-3.5 text-gray-400 text-xs">
                    {new Date(doc.updated_at).toLocaleDateString('ja-JP')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {!isLoading && filtered.length === 0 && (
          <div className="py-16 text-center">
            <p className="text-2xl mb-2">📄</p>
            <p className="text-sm text-gray-500">
              {statusFilter || typeFilter ? 'フィルター条件に一致する書類がありません' : '書類がありません'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
