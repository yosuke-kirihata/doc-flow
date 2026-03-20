import { Link } from 'react-router-dom'
import { useAuthStore } from '../stores/auth-store'
import { useDocuments } from '../hooks/use-documents'
import { StatusBadge } from '../components/StatusBadge'
import { getPendingActionDocs } from '../lib/dashboard'

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: documents, isLoading } = useDocuments()

  const pendingDocs = user
    ? getPendingActionDocs(documents ?? [], user.id, user.roles)
    : []

  const recentDocs = (documents ?? [])
    .filter((d) => !pendingDocs.some((p) => p.id === d.id))
    .filter(
      (d) =>
        d.created_by === user?.id ||
        d.reviewer_id === user?.id ||
        d.approver_id === user?.id,
    )
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5)

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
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
      ) : (
        <>
          <section>
            <h2 className="text-lg font-semibold text-gray-800 mb-3">
              アクション待ち
              {pendingDocs.length > 0 && (
                <span className="ml-2 bg-red-100 text-red-700 text-xs font-medium px-2 py-0.5 rounded-full">
                  {pendingDocs.length}
                </span>
              )}
            </h2>
            {pendingDocs.length === 0 ? (
              <p className="text-sm text-gray-500">対応が必要な書類はありません</p>
            ) : (
              <div className="space-y-2">
                {pendingDocs.map((doc) => (
                  <Link
                    key={doc.id}
                    to={`/documents/${doc.id}`}
                    className="flex items-center justify-between bg-white rounded-lg shadow px-4 py-3 hover:shadow-md transition-shadow border-l-4 border-blue-500"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{doc.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {doc.doc_type === 'estimate' ? '工数見積書' : '作業報告書'}
                      </p>
                    </div>
                    <StatusBadge status={doc.status} />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {recentDocs.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-gray-800 mb-3">最近の書類</h2>
              <div className="space-y-2">
                {recentDocs.map((doc) => (
                  <Link
                    key={doc.id}
                    to={`/documents/${doc.id}`}
                    className="flex items-center justify-between bg-white rounded-lg shadow px-4 py-3 hover:shadow-md transition-shadow"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{doc.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {new Date(doc.updated_at).toLocaleDateString('ja-JP')}
                      </p>
                    </div>
                    <StatusBadge status={doc.status} />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
