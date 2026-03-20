/**
 * Journey 4: 承認フロー
 *
 * - reviewing 状態の書類を reviewer が「検討承認」すると pending_approval になる
 * - pending_approval 状態の書類を approver が「最終承認」すると approved になる
 * - approved 状態になると承認履歴が表示される
 */

import { test, expect } from '@playwright/test'
import {
  loginUser,
  createUser,
  createDocument,
  submitDocument,
  reviewApproveDocument,
  setAuthToken,
} from './helpers/api'

const APPROVER_USER = {
  name: 'Admin Approver',
  email: 'admin@example.com',
  password: 'Password1!',
  roles: ['creator', 'reviewer', 'approver'],
}

const CREATOR_USER = {
  name: 'Approval Creator',
  email: 'approval-creator@example.com',
  password: 'Password1!',
  roles: ['creator'],
}

const REVIEWER_USER = {
  name: 'Approval Reviewer',
  email: 'approval-reviewer@example.com',
  password: 'Password1!',
  roles: ['reviewer'],
}

test.describe('承認フロー', () => {
  let adminToken: string
  let creatorToken: string
  let reviewerToken: string
  let reviewerId: string
  let approverId: string

  test.beforeEach(async ({ request }) => {
    adminToken = await loginUser(request, APPROVER_USER.email, APPROVER_USER.password)

    // approver の ID を取得
    const meRes = await request.get('http://localhost:8000/api/auth/me', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    approverId = (await meRes.json()).id

    // creator を取得または作成
    try {
      creatorToken = await loginUser(request, CREATOR_USER.email, CREATOR_USER.password)
    } catch {
      await createUser(
        request,
        adminToken,
        CREATOR_USER.name,
        CREATOR_USER.email,
        CREATOR_USER.password,
        CREATOR_USER.roles,
      )
      creatorToken = await loginUser(request, CREATOR_USER.email, CREATOR_USER.password)
    }

    // reviewer を取得または作成
    try {
      reviewerToken = await loginUser(request, REVIEWER_USER.email, REVIEWER_USER.password)
    } catch {
      reviewerId = await createUser(
        request,
        adminToken,
        REVIEWER_USER.name,
        REVIEWER_USER.email,
        REVIEWER_USER.password,
        REVIEWER_USER.roles,
      )
      reviewerToken = await loginUser(request, REVIEWER_USER.email, REVIEWER_USER.password)
    }
    if (!reviewerId) {
      const rMe = await request.get('http://localhost:8000/api/auth/me', {
        headers: { Authorization: `Bearer ${reviewerToken}` },
      })
      reviewerId = (await rMe.json()).id
    }
  })

  test('reviewer が「検討承認」すると pending_approval になる', async ({ page, request }) => {
    // 書類を作成して提出状態にする
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E 検討承認テスト',
      doc_type: 'report',
      form_data: { content: 'テスト内容' },
      reviewer_id: reviewerId,
      approver_id: approverId,
    })
    await submitDocument(request, creatorToken, docId)

    // reviewer としてページを表示
    await setAuthToken(page, reviewerToken)
    await page.goto(`/documents/${docId}`)

    await expect(page.locator('h1')).toContainText('E2E 検討承認テスト')
    await expect(page.locator('[data-status="reviewing"]')).toBeVisible()

    // 「検討承認」ボタンをクリック
    const approveButton = page.locator('button', { hasText: '検討承認' })
    await expect(approveButton).toBeVisible()

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/documents/${docId}/review/approve`) && res.status() === 200,
      ),
      approveButton.click(),
    ])

    // ステータスが pending_approval に変わること
    await expect(page.locator('[data-status="pending_approval"]')).toBeVisible()

    await page.screenshot({ path: 'playwright-report/04-review-approved-pending.png' })
  })

  test('approver が「最終承認」すると approved になる', async ({ page, request }) => {
    // 書類を作成して reviewing → pending_approval 状態にする
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E 最終承認テスト',
      doc_type: 'estimate',
      form_data: { amount: '100000' },
      reviewer_id: reviewerId,
      approver_id: approverId,
    })
    await submitDocument(request, creatorToken, docId)
    await reviewApproveDocument(request, reviewerToken, docId)

    // approver としてページを表示
    await setAuthToken(page, adminToken)
    await page.goto(`/documents/${docId}`)

    await expect(page.locator('h1')).toContainText('E2E 最終承認テスト')
    await expect(page.locator('[data-status="pending_approval"]')).toBeVisible()

    // 「最終承認」ボタンをクリック
    const finalApproveButton = page.locator('button', { hasText: '最終承認' })
    await expect(finalApproveButton).toBeVisible()

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/documents/${docId}/approve`) && res.status() === 200,
      ),
      finalApproveButton.click(),
    ])

    // ステータスが approved に変わること
    await expect(page.locator('[data-status="approved"]')).toBeVisible()

    // 承認履歴セクションが表示されること
    await expect(page.locator('text=承認履歴')).toBeVisible()

    // アクションボタンが表示されないこと（approved は変更不可）
    await expect(page.locator('button', { hasText: '最終承認' })).not.toBeVisible()

    await page.screenshot({ path: 'playwright-report/04-final-approved.png' })
  })
})
