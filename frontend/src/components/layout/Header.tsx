import { Link, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../stores/auth-store'
import { useUnreadCount } from '../../hooks/use-notifications'

export function Header() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const unreadCount = useUnreadCount()
  const { pathname } = useLocation()

  const navLink = (to: string, label: string) => {
    const isActive = pathname === to || pathname.startsWith(to + '/')
    return (
      <Link
        to={to}
        className={`text-sm font-medium px-3 py-1.5 rounded-md transition-colors ${
          isActive
            ? 'bg-blue-50 text-blue-700'
            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
        }`}
      >
        {label}
      </Link>
    )
  }

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
      <Link to="/dashboard" className="flex items-center gap-2">
        <span className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center text-white text-xs font-bold">
          DF
        </span>
        <span className="text-base font-bold text-gray-900">DocFlow</span>
      </Link>

      <nav className="flex items-center gap-1">
        {navLink('/dashboard', 'ダッシュボード')}
        {navLink('/documents', '書類一覧')}
        <Link
          to="/notifications"
          className={`relative text-sm font-medium px-3 py-1.5 rounded-md transition-colors ${
            pathname === '/notifications'
              ? 'bg-blue-50 text-blue-700'
              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
          }`}
        >
          通知
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 bg-red-500 text-white text-xs rounded-full min-w-[16px] h-4 flex items-center justify-center px-0.5 leading-none">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>
        {user?.roles.includes('approver') && navLink('/users', 'ユーザー管理')}
      </nav>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 bg-gray-200 rounded-full flex items-center justify-center text-xs font-medium text-gray-600">
            {user?.name?.charAt(0) ?? '?'}
          </span>
          <span className="text-sm text-gray-700 font-medium">{user?.name}</span>
        </div>
        <button
          onClick={logout}
          className="text-xs text-gray-500 hover:text-red-600 border border-gray-200 px-2.5 py-1 rounded-md hover:border-red-200 transition-colors"
        >
          ログアウト
        </button>
      </div>
    </header>
  )
}
