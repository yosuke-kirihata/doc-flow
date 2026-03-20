import { Link } from 'react-router-dom'
import { useAuthStore } from '../stores/auth-store'
import { useDocuments } from '../hooks/use-documents'
import { StatusBadge } from '../components/StatusBadge'

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: documents, isLoading } = useDocuments()

  const myDocuments = documents?.filter(
    (d) =>
      d.created_by === user?.id ||
      d.reviewer_id === user?.id ||
      d.approver_id === user?.id
  ) ?? []

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">ダッシュボード</h1>
        {user?.roles.includes('creator') && (
          <Link
            to="/documents/new"
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
          >
            新規書類作成
          </Link>
        )}
      </div>

      {isLoading ? (
        <p className="text-gray-500">読み込み中...</p>
      ) : myDocuments.length === 0 ? (
        <p className="text-gray-500">関連する書類はありません</p>
      ) : (
        <div className="space-y-3">
          {myDocuments.map((doc) => (
            <Link
              key={doc.id}
              to={`/documents/${doc.id}`}
              className="block bg-white rounded-lg shadow p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-medium text-gray-900">{doc.title}</h2>
                  <p className="text-sm text-gray-500">{doc.doc_type}</p>
                </div>
                <StatusBadge status={doc.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
