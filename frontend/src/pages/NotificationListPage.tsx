import { Link } from 'react-router-dom'
import { useNotifications, useMarkNotificationRead } from '../hooks/use-notifications'

function SkeletonNotification() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 animate-pulse">
      <div className="h-4 bg-gray-100 rounded w-3/4 mb-2" />
      <div className="h-3 bg-gray-100 rounded w-1/4" />
    </div>
  )
}

export function NotificationListPage() {
  const { data, isLoading } = useNotifications()
  const markRead = useMarkNotificationRead()

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">通知</h1>
        {data && data.unread_count > 0 && (
          <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
            {data.unread_count}件未読
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <SkeletonNotification />
          <SkeletonNotification />
          <SkeletonNotification />
        </div>
      ) : (
        <div className="space-y-2">
          {data?.items.length === 0 && (
            <div className="py-16 text-center bg-white rounded-xl border border-gray-100">
              <p className="text-2xl mb-2">🔔</p>
              <p className="text-sm text-gray-500">通知はありません</p>
            </div>
          )}
          {data?.items.map((n) => (
            <div
              key={n.id}
              className={`bg-white rounded-xl border shadow-sm p-4 flex items-start justify-between transition-colors ${
                !n.is_read ? 'border-blue-200 bg-blue-50/30' : 'border-gray-100'
              }`}
            >
              <div className="flex items-start gap-3 flex-1">
                {!n.is_read && (
                  <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                )}
                <div className={!n.is_read ? '' : 'ml-5'}>
                  <Link
                    to={`/documents/${n.document_id}`}
                    className="text-sm font-medium text-gray-900 hover:text-blue-700 transition-colors"
                  >
                    {n.message}
                  </Link>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(n.created_at).toLocaleString('ja-JP')}
                  </p>
                </div>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markRead.mutate(n.id)}
                  disabled={markRead.isPending}
                  className="text-xs text-gray-400 hover:text-blue-600 ml-4 shrink-0 border border-gray-200 px-2.5 py-1 rounded-lg hover:border-blue-200 transition-colors"
                >
                  既読にする
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
