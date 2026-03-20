import { Link } from 'react-router-dom'
import { useAuthStore } from '../../stores/auth-store'
import { useUnreadCount } from '../../hooks/use-notifications'

export function Header() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const unreadCount = useUnreadCount()

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
      <Link to="/dashboard" className="text-xl font-bold text-gray-900">
        DocFlow
      </Link>
      <nav className="flex items-center gap-4">
        <Link to="/documents" className="text-gray-600 hover:text-gray-900">
          書類一覧
        </Link>
        <Link to="/notifications" className="relative text-gray-600 hover:text-gray-900">
          通知
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-2 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </Link>
        {user?.roles.includes('approver') && (
          <Link to="/users" className="text-gray-600 hover:text-gray-900">
            ユーザー管理
          </Link>
        )}
        <span className="text-gray-500 text-sm">{user?.name}</span>
        <button
          onClick={logout}
          className="text-sm text-red-600 hover:text-red-800"
        >
          ログアウト
        </button>
      </nav>
    </header>
  )
}
