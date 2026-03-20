import { Link } from 'react-router-dom'
import { useDocuments } from '../hooks/use-documents'
import { StatusBadge } from '../components/StatusBadge'

export function DocumentListPage() {
  const { data: documents, isLoading, error } = useDocuments()

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">書類一覧</h1>
        <Link
          to="/documents/new"
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          新規作成
        </Link>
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
                <th className="text-left px-4 py-3">作成日</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {documents?.map((doc) => (
                <tr key={doc.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link to={`/documents/${doc.id}`} className="text-blue-600 hover:underline">
                      {doc.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{doc.doc_type}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(doc.created_at).toLocaleDateString('ja-JP')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {documents?.length === 0 && (
            <p className="text-center text-gray-500 py-8">書類がありません</p>
          )}
        </div>
      )}
    </div>
  )
}
