import { useState } from 'react'
import { useUsers, useCreateUser, useUpdateUserRoles } from '../hooks/use-users'
import type { Role } from '../types'

const ALL_ROLES: Role[] = ['creator', 'reviewer', 'approver']
const ROLE_LABELS: Record<Role, string> = {
  creator: '作成者',
  reviewer: '検討者',
  approver: '承認者',
}

export function UserManagementPage() {
  const { data: users, isLoading } = useUsers()
  const createUser = useCreateUser()
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [selectedRoles, setSelectedRoles] = useState<Role[]>(['creator'])

  const handleCreate = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    await createUser.mutateAsync({ name, email, password, roles: selectedRoles })
    createUser.reset()
    setName('')
    setEmail('')
    setPassword('')
    setSelectedRoles(['creator'])
    setShowForm(false)
  }

  const toggleRole = (role: Role) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">ユーザー管理</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          {showForm ? 'キャンセル' : 'ユーザー追加'}
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">新規ユーザー</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">名前</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">メールアドレス</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">パスワード</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">ロール</label>
              <div className="flex gap-4">
                {ALL_ROLES.map((role) => (
                  <label key={role} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(role)}
                      onChange={() => toggleRole(role)}
                    />
                    <span className="text-sm">{ROLE_LABELS[role]}</span>
                  </label>
                ))}
              </div>
            </div>
            {createUser.error && (
              <p className="text-sm text-red-600">ユーザーの作成に失敗しました</p>
            )}
            <button
              type="submit"
              disabled={createUser.isPending}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {createUser.isPending ? '作成中...' : '作成'}
            </button>
          </form>
        </div>
      )}

      {isLoading && <p className="text-gray-500">読み込み中...</p>}
      {!isLoading && (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-4 py-3">名前</th>
                <th className="text-left px-4 py-3">メールアドレス</th>
                <th className="text-left px-4 py-3">ロール</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users?.map((u) => (
                <UserRow key={u.id} user={u} />
              ))}
            </tbody>
          </table>
          {users?.length === 0 && (
            <p className="text-center text-gray-500 py-8">ユーザーがいません</p>
          )}
        </div>
      )}
    </div>
  )
}

function UserRow({ user }: { user: { id: string; name: string; email: string; roles: Role[] } }) {
  const updateRoles = useUpdateUserRoles(user.id)
  const [editing, setEditing] = useState(false)
  const [roles, setRoles] = useState<Role[]>(user.roles)

  const toggleRole = (role: Role) => {
    setRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    )
  }

  const handleSave = async () => {
    await updateRoles.mutateAsync(roles)
    setEditing(false)
  }

  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3 font-medium">{user.name}</td>
      <td className="px-4 py-3 text-gray-600">{user.email ?? '-'}</td>
      <td className="px-4 py-3">
        {editing ? (
          <div className="flex items-center gap-3">
            {ALL_ROLES.map((role) => (
              <label key={role} className="flex items-center gap-1 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={roles.includes(role)}
                  onChange={() => toggleRole(role)}
                />
                {ROLE_LABELS[role]}
              </label>
            ))}
            <button
              onClick={handleSave}
              disabled={updateRoles.isPending}
              className="text-xs bg-blue-600 text-white px-2 py-1 rounded"
            >
              保存
            </button>
            <button
              onClick={() => { setRoles(user.roles); setEditing(false) }}
              className="text-xs text-gray-500"
            >
              取消
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-gray-600">{user.roles.map((r) => ROLE_LABELS[r]).join(', ')}</span>
            <button
              onClick={() => setEditing(true)}
              className="text-xs text-blue-600 hover:underline"
            >
              編集
            </button>
          </div>
        )}
      </td>
    </tr>
  )
}
