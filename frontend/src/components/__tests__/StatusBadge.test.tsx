import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StatusBadge } from '../StatusBadge'
import type { DocumentStatus } from '../../types'

const cases: { status: DocumentStatus; label: string }[] = [
  { status: 'draft', label: '下書き' },
  { status: 'reviewing', label: '検討中' },
  { status: 'pending_approval', label: '承認待ち' },
  { status: 'approved', label: '承認済み' },
  { status: 'rejected', label: '差し戻し' },
]

describe('StatusBadge', () => {
  it.each(cases)('status=$status のとき "$label" を表示する', ({ status, label }) => {
    render(<StatusBadge status={status} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it.each(cases)('status=$status のとき data-status 属性が設定される', ({ status }) => {
    render(<StatusBadge status={status} />)
    const badge = document.querySelector(`[data-status="${status}"]`)
    expect(badge).not.toBeNull()
  })
})
