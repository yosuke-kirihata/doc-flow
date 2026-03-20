import { useNavigate } from 'react-router-dom'

const DOC_TYPES = [
  { value: 'estimate', label: '見積書' },
  { value: 'report', label: '報告書' },
]

export function DocumentNewPage() {
  const navigate = useNavigate()

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">書類種別の選択</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {DOC_TYPES.map((type) => (
          <button
            key={type.value}
            onClick={() => navigate(`/documents/create/${type.value}`)}
            className="bg-white rounded-lg shadow p-6 text-left hover:shadow-md transition-shadow border-2 border-transparent hover:border-blue-500"
          >
            <h2 className="text-xl font-semibold text-gray-900">{type.label}</h2>
            <p className="text-gray-500 mt-1 text-sm">
              {type.value === 'estimate' ? '商品・サービスの見積を作成します' : '業務報告書を作成します'}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}
