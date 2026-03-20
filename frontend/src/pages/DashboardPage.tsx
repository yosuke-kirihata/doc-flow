import { Link } from 'react-router-dom'
import { useAuthStore } from '../stores/auth-store'
import { useDocuments } from '../hooks/use-documents'
import { StatusBadge } from '../components/StatusBadge'
import { getPendingActionDocs } from '../lib/dashboard'

const DOC_TYPE_LABEL: Record<string, string> = {
  estimate: '工数見積書',
  report: '作業報告書',
}

function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 px-4 py-3 animate-pulse">
      <div className="h-4 bg-gray-100 rounded w-2/3 mb-2" />
      <div className="h-3 bg-gray-100 rounded w-1/3" />
    </div>
  )
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: documents, isLoading } = useDocuments()

  const allDocs = documents ?? []
  const pendingDocs = user ? getPendingActionDocs(allDocs, user.id, user.roles) : []

  const myDocs = allDocs.filter(
    (d) =>
      d.created_by === user?.id ||
      d.reviewer_id === user?.id ||
      d.approver_id === user?.id,
  )

  const recentDocs = myDocs
    .filter((d) => !pendingDocs.some((p) => p.id === d.id))
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5)

  const stats = [
    { label: '関連書類', value: myDocs.length, color: 'text-gray-900' },
    { label: '承認済み', value: myDocs.filter((d) => d.status === 'approved').length, color: 'text-emerald-600' },
    { label: '対応待ち', value: pendingDocs.length, color: pendingDocs.length > 0 ? 'text-red-600' : 'text-gray-900' },
  ]

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">ダッシュボード</h1>
          <p className="text-sm text-gray-500 mt-0.5">ようこそ、{user?.name}さん</p>
        </div>
        {user?.roles.includes('creator') && (
          <Link
            to="/documents/new"
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
          >
            ＋ 新規書類作成
          </Link>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-100 px-5 py-4 shadow-sm">
            <p className="text-xs text-gray-500 font-medium">{s.label}</p>
            <p className={`text-3xl font-bold mt-1 ${s.color}`}>
              {isLoading ? <span className="inline-block w-8 h-8 bg-gray-100 rounded animate-pulse" /> : s.value}
            </p>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <>
          <section>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-2">
              アクション待ち
              {pendingDocs.length > 0 && (
                <span className="bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full leading-none">
                  {pendingDocs.length}
                </span>
              )}
            </h2>
            {pendingDocs.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-gray-200 py-10 text-center">
                <p className="text-2xl mb-2">✓</p>
                <p className="text-sm text-gray-500">対応が必要な書類はありません</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingDocs.map((doc) => (
                  <Link
                    key={doc.id}
                    to={`/documents/${doc.id}`}
                    className="flex items-center justify-between bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-3.5 hover:shadow-md hover:border-blue-200 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-1 h-8 bg-blue-500 rounded-full shrink-0" />
                      <div>
                        <p className="font-medium text-gray-900 group-hover:text-blue-700 transition-colors">
                          {doc.title}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{DOC_TYPE_LABEL[doc.doc_type] ?? doc.doc_type}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={doc.status} />
                      <span className="text-gray-300 text-sm group-hover:text-blue-400 transition-colors">→</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {recentDocs.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">最近の書類</h2>
              <div className="space-y-2">
                {recentDocs.map((doc) => (
                  <Link
                    key={doc.id}
                    to={`/documents/${doc.id}`}
                    className="flex items-center justify-between bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-3.5 hover:shadow-md hover:border-gray-200 transition-all group"
                  >
                    <div>
                      <p className="font-medium text-gray-900 group-hover:text-blue-700 transition-colors">
                        {doc.title}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {DOC_TYPE_LABEL[doc.doc_type] ?? doc.doc_type} ·{' '}
                        {new Date(doc.updated_at).toLocaleDateString('ja-JP')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={doc.status} />
                      <span className="text-gray-300 text-sm group-hover:text-blue-400 transition-colors">→</span>
                    </div>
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
