import { useNavigate } from 'react-router-dom'

export function NewDocumentButton() {
  const navigate = useNavigate()

  return (
    <button
      onClick={() => navigate('/documents/create', { state: { fresh: true } })}
      className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
    >
      ＋ 新規作成
    </button>
  )
}
