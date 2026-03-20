import { Link } from 'react-router-dom'
import { useNotifications, useMarkNotificationRead } from '../hooks/use-notifications'

export function NotificationListPage() {
  const { data, isLoading } = useNotifications()
  const markRead = useMarkNotificationRead()

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        通知
        {data && data.unread_count > 0 && (
          <span className="ml-2 text-base font-normal text-red-600">
            ({data.unread_count}件未読)
          </span>
        )}
      </h1>

      {isLoading && <p className="text-gray-500">読み込み中...</p>}
      {!isLoading && (
        <div className="space-y-2">
          {data?.items.length === 0 && <p className="text-gray-500">通知はありません</p>}
          {data?.items.map((n) => (
            <div
              key={n.id}
              className={`bg-white rounded-lg shadow p-4 flex items-start justify-between ${!n.is_read ? 'border-l-4 border-blue-500' : ''}`}
            >
              <div className="flex-1">
                <Link
                  to={`/documents/${n.document_id}`}
                  className="text-blue-600 hover:underline font-medium"
                >
                  {n.message}
                </Link>
                <p className="text-xs text-gray-400 mt-1">
                  {new Date(n.created_at).toLocaleString('ja-JP')}
                </p>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markRead.mutate(n.id)}
                  disabled={markRead.isPending}
                  className="text-xs text-gray-500 hover:text-gray-700 ml-4 shrink-0"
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
