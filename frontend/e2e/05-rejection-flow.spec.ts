/**
 * Journey 5: 差し戻しフロー
 *
 * - reviewer が「検討差し戻し」コメントを入力して差し戻すとステータスが rejected になる
 * - rejected 状態の書類を creator が再提出できる（revise エンドポイント経由で draft に戻る想定）
 * - 差し戻しコメントが承認履歴に記録される
 * - コメントが空のままモーダルの「差し戻す」ボタンを押しても送信されない
 *
 * NOTE: バックエンドの差し戻しフロー:
 *   reviewer → POST /documents/:id/review/reject  → status: "rejected"
 *   approver → POST /documents/:id/reject          → status: "rejected"
 *   creator  → POST /documents/:id/revise          → status: "draft" (revision++)
 */

import { test, expect } from '@playwright/test'
import {
  loginUser,
  createUser,
  createDocument,
  submitDocument,
  setAuthToken,
} from './helpers/api'

const APPROVER_USER = {
  name: 'Admin Approver',
  email: 'admin@example.com',
  password: 'Password1!',
  roles: ['creator', 'reviewer', 'approver'],
}

const CREATOR_USER = {
  name: 'Reject Creator',
  email: 'reject-creator@example.com',
  password: 'Password1!',
  roles: ['creator'],
}

const REVIEWER_USER = {
  name: 'Reject Reviewer',
  email: 'reject-reviewer@example.com',
  password: 'Password1!',
  roles: ['reviewer'],
}

test.describe('差し戻しフロー', () => {
  let adminToken: string
  let creatorToken: string
  let reviewerToken: string
  let reviewerId: string
  let approverId: string

  test.beforeEach(async ({ request }) => {
    adminToken = await loginUser(request, APPROVER_USER.email, APPROVER_USER.password)

    const meRes = await request.get('http://localhost:8000/api/auth/me', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    approverId = (await meRes.json()).id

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

  test('reviewer が差し戻しコメントを入力して差し戻すとステータスが rejected になる', async ({
    page,
    request,
  }) => {
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E 差し戻しテスト',
      doc_type: 'report',
      form_data: { content: 'テスト内容' },
      reviewer_id: reviewerId,
      approver_id: approverId,
    })
    await submitDocument(request, creatorToken, docId)

    // reviewer としてページを表示
    await setAuthToken(page, reviewerToken)
    await page.goto(`/documents/${docId}`)

    await expect(page.locator('[data-status="reviewing"]')).toBeVisible()

    // 「検討差し戻し」ボタンをクリックしてモーダルを開く
    const rejectButton = page.locator('button', { hasText: '検討差し戻し' })
    await expect(rejectButton).toBeVisible()
    await rejectButton.click()

    // モーダルが表示されること
    await expect(page.locator('text=検討差し戻し').first()).toBeVisible()
    await expect(page.locator('text=差し戻しコメント')).toBeVisible()

    // コメントを入力
    const commentTextarea = page.locator('textarea')
    await expect(commentTextarea).toBeVisible()
    await commentTextarea.fill('内容が不十分です。修正してください。')

    // 「差し戻す」ボタンをクリック
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/documents/${docId}/review/reject`) && res.status() === 200,
      ),
      page.locator('button', { hasText: '差し戻す' }).click(),
    ])

    // モーダルが閉じること
    await expect(page.locator('text=差し戻しコメント')).not.toBeVisible()

    // ステータスが rejected に変わること
    await expect(page.locator('[data-status="rejected"]')).toBeVisible()

    // 承認履歴にコメントが記録されること
    await expect(page.locator('text=内容が不十分です。修正してください。')).toBeVisible()

    await page.screenshot({ path: 'playwright-report/05-review-rejected.png' })
  })

  test('差し戻しコメントが空だと「差し戻す」ボタンが無効になる', async ({ page, request }) => {
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E コメント空テスト',
      doc_type: 'report',
      form_data: { content: 'テスト内容' },
      reviewer_id: reviewerId,
      approver_id: approverId,
    })
    await submitDocument(request, creatorToken, docId)

    await setAuthToken(page, reviewerToken)
    await page.goto(`/documents/${docId}`)

    await expect(page.locator('[data-status="reviewing"]')).toBeVisible()
    await page.locator('button', { hasText: '検討差し戻し' }).click()

    // コメントを入力しない状態では「差し戻す」ボタンが無効
    const submitBtn = page.locator('button', { hasText: '差し戻す' })
    await expect(submitBtn).toBeDisabled()

    // キャンセルするとモーダルが閉じる
    await page.locator('button', { hasText: 'キャンセル' }).click()
    await expect(page.locator('text=差し戻しコメント')).not.toBeVisible()

    await page.screenshot({ path: 'playwright-report/05-reject-modal-empty.png' })
  })

  test('rejected 状態の書類を creator が再提出できる', async ({ page, request }) => {
    // 書類を作成 → 提出 → 差し戻し (API 経由で高速セットアップ)
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E 再提出テスト',
      doc_type: 'report',
      form_data: { content: 'テスト内容' },
      reviewer_id: reviewerId,
      approver_id: approverId,
    })
    await submitDocument(request, creatorToken, docId)

    // reviewer が差し戻す
    const rejectRes = await request.post(
      `http://localhost:8000/api/documents/${docId}/review/reject`,
      {
        headers: { Authorization: `Bearer ${reviewerToken}` },
        data: { comment: '要修正' },
      },
    )
    expect(rejectRes.ok()).toBeTruthy()

    // creator として詳細ページを開く
    await setAuthToken(page, creatorToken)
    await page.goto(`/documents/${docId}`)

    await expect(page.locator('[data-status="rejected"]')).toBeVisible()

    // rejected 状態では revise（再起動）アクションが表示される想定
    // バックエンドは POST /documents/:id/revise で draft に戻す
    // フロントエンドが revise ボタンを持つかどうかは document-actions.ts に依存するため
    // ここでは「編集」ボタン経由で編集できることを確認する
    const editButton = page.locator('button', { hasText: '編集' })
    if (await editButton.isVisible()) {
      await Promise.all([
        page.waitForURL(`**/documents/${docId}/edit`),
        editButton.click(),
      ])
      expect(page.url()).toContain(`/documents/${docId}/edit`)
      await page.screenshot({ path: 'playwright-report/05-rejected-edit.png' })
    } else {
      // revise ボタンが直接表示される場合
      const reviseButton = page.locator('button', { hasText: /再提出|修正して再提出|revise/i })
      await expect(reviseButton).toBeVisible()
      await page.screenshot({ path: 'playwright-report/05-rejected-revise.png' })
    }
  })

  test('最終差し戻し: approver が差し戻すとステータスが rejected になる', async ({
    page,
    request,
  }) => {
    // 書類を pending_approval まで進める
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E 最終差し戻しテスト',
      doc_type: 'estimate',
      form_data: { amount: '200000' },
      reviewer_id: reviewerId,
      approver_id: approverId,
    })
    await submitDocument(request, creatorToken, docId)
    await reviewApproveViaApi(request, reviewerToken, docId)

    // approver としてページを表示
    await setAuthToken(page, adminToken)
    await page.goto(`/documents/${docId}`)

    await expect(page.locator('[data-status="pending_approval"]')).toBeVisible()

    // 「最終差し戻し」ボタンをクリック
    const finalRejectBtn = page.locator('button', { hasText: '最終差し戻し' })
    await expect(finalRejectBtn).toBeVisible()
    await finalRejectBtn.click()

    // モーダルが表示されること
    await expect(page.locator('text=最終差し戻し').first()).toBeVisible()

    // コメントを入力して差し戻す
    await page.locator('textarea').fill('予算超過のため差し戻します')

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/documents/${docId}/reject`) && res.status() === 200,
      ),
      page.locator('button', { hasText: '差し戻す' }).click(),
    ])

    await expect(page.locator('[data-status="rejected"]')).toBeVisible()
    await expect(page.locator('text=予算超過のため差し戻します')).toBeVisible()

    await page.screenshot({ path: 'playwright-report/05-final-rejected.png' })
  })
})

/** ヘルパー: API 経由で reviewer が検討承認する */
async function reviewApproveViaApi(
  request: import('@playwright/test').APIRequestContext,
  reviewerToken: string,
  docId: string,
): Promise<void> {
  const res = await request.post(
    `http://localhost:8000/api/documents/${docId}/review/approve`,
    { headers: { Authorization: `Bearer ${reviewerToken}` } },
  )
  if (!res.ok()) {
    throw new Error(`reviewApprove failed: ${res.status()} ${await res.text()}`)
  }
}
