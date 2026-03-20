import type { DocumentStatus } from '../types'

const statusStyles: Record<DocumentStatus, string> = {
  draft: 'bg-gray-100 text-gray-600 ring-1 ring-gray-200',
  reviewing: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  pending_approval: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
}

const statusDots: Record<DocumentStatus, string> = {
  draft: 'bg-gray-400',
  reviewing: 'bg-blue-500',
  pending_approval: 'bg-amber-500',
  approved: 'bg-emerald-500',
  rejected: 'bg-red-500',
}

const statusLabels: Record<DocumentStatus, string> = {
  draft: '下書き',
  reviewing: '検討中',
  pending_approval: '承認待ち',
  approved: '承認済み',
  rejected: '差し戻し',
}

interface StatusBadgeProps {
  status: DocumentStatus
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      data-status={status}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyles[status]}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDots[status]}`} />
      {statusLabels[status]}
    </span>
  )
}
