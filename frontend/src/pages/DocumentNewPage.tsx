import { useNavigate } from 'react-router-dom'

const DOC_TYPES = [
  {
    value: 'estimate',
    label: '工数見積書',
    description: '商品・サービスの見積を作成します',
    icon: '💰',
  },
  {
    value: 'report',
    label: '作業報告書',
    description: '業務報告書を作成します',
    icon: '📋',
  },
]

export function DocumentNewPage() {
  const navigate = useNavigate()

  return (
    <div className="max-w-2xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">新規書類作成</h1>
        <p className="text-sm text-gray-500 mt-1">作成する書類の種類を選択してください</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {DOC_TYPES.map((type) => (
          <button
            key={type.value}
            onClick={() => navigate(`/documents/create/${type.value}`)}
            className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 text-left hover:shadow-md hover:border-blue-300 transition-all group"
          >
            <span className="text-3xl mb-4 block">{type.icon}</span>
            <h2 className="text-base font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">
              {type.label}
            </h2>
            <p className="text-gray-500 mt-1.5 text-sm">{type.description}</p>
          </button>
        ))}
      </div>
    </div>
  )
}
