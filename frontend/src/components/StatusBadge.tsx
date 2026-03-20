import type { DocumentStatus } from '../types'

const statusStyles: Record<DocumentStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  reviewing: 'bg-blue-100 text-blue-700',
  pending_approval: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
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
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyles[status]}`}
    >
      {statusLabels[status]}
    </span>
  )
}
