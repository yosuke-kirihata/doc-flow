/**
 * Journey 3: 書類提出フロー
 *
 * - creator が新規書類を作成して保存すると draft 状態の書類詳細ページに遷移する
 * - 詳細ページで「提出」ボタンをクリックするとステータスが "reviewing" に変わる
 */

import { test, expect } from '@playwright/test'
import {
  loginUser,
  createUser,
  createDocument,
  setAuthToken,
} from './helpers/api'

const APPROVER = {
  name: 'Admin Approver',
  email: 'admin@example.com',
  password: 'Password1!',
  roles: ['creator', 'reviewer', 'approver'],
}

const CREATOR = {
  name: 'Submit Creator',
  email: 'submit-creator@example.com',
  password: 'Password1!',
  roles: ['creator'],
}

const REVIEWER = {
  name: 'Submit Reviewer',
  email: 'submit-reviewer@example.com',
  password: 'Password1!',
  roles: ['reviewer'],
}

test.describe('書類提出フロー', () => {
  let adminToken: string
  let creatorToken: string
  let reviewerId: string

  test.beforeEach(async ({ request }) => {
    adminToken = await loginUser(request, APPROVER.email, APPROVER.password)

    // creator を作成（既存なら取得）
    try {
      creatorToken = await loginUser(request, CREATOR.email, CREATOR.password)
    } catch {
      await createUser(
        request,
        adminToken,
        CREATOR.name,
        CREATOR.email,
        CREATOR.password,
        CREATOR.roles,
      )
      creatorToken = await loginUser(request, CREATOR.email, CREATOR.password)
    }

    // reviewer を作成（既存なら取得）
    try {
      await loginUser(request, REVIEWER.email, REVIEWER.password)
    } catch {
      reviewerId = await createUser(
        request,
        adminToken,
        REVIEWER.name,
        REVIEWER.email,
        REVIEWER.password,
        REVIEWER.roles,
      )
    }
    if (!reviewerId) {
      // reviewer が既存の場合 ID を取得
      const meRes = await request.get('http://localhost:8000/api/auth/me', {
        headers: {
          Authorization: `Bearer ${await loginUser(request, REVIEWER.email, REVIEWER.password)}`,
        },
      })
      const me = await meRes.json()
      reviewerId = me.id
    }
  })

  test('フォームから書類を作成すると draft 状態の詳細ページに遷移する', async ({ page, request }) => {
    await setAuthToken(page, creatorToken)
    await page.goto('/documents/new')

    await expect(page.locator('h1')).toHaveText('書類種別の選択')

    // 報告書を選択
    await page.locator('button', { hasText: '報告書' }).click()
    await page.waitForURL('**/documents/create/report')

    // フォームに入力
    await page.locator('input[type="text"]').first().fill('E2E 提出テスト報告書')
    await page.locator('textarea').fill('テスト報告内容です')

    // 「保存」ボタンをクリック
    await Promise.all([
      page.waitForURL(/\/documents\/[0-9a-f-]{36}$/),
      page.locator('button[type="submit"]').click(),
    ])

    // 書類詳細ページに遷移したことを確認
    expect(page.url()).toMatch(/\/documents\/[0-9a-f-]{36}$/)
    await expect(page.locator('h1')).toContainText('E2E 提出テスト報告書')

    // ステータスが draft であることを確認
    await expect(page.locator('[data-status="draft"]')).toBeVisible()

    await page.screenshot({ path: 'playwright-report/03-document-created-draft.png' })
  })

  test('draft 書類の「提出」ボタンでステータスが reviewing になる', async ({ page, request }) => {
    // API 経由で書類を事前作成
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E 提出ボタンテスト',
      doc_type: 'report',
      form_data: { content: 'テスト内容' },
      reviewer_id: reviewerId,
    })

    await setAuthToken(page, creatorToken)
    await page.goto(`/documents/${docId}`)

    // 書類詳細ページが表示されること
    await expect(page.locator('h1')).toContainText('E2E 提出ボタンテスト')

    // draft ステータスバッジが表示されること
    await expect(page.locator('[data-status="draft"]')).toBeVisible()

    // 「提出」ボタンをクリック
    const submitButton = page.locator('button', { hasText: '提出' })
    await expect(submitButton).toBeVisible()

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/documents/${docId}/submit`) && res.status() === 200,
      ),
      submitButton.click(),
    ])

    // ステータスが reviewing に変わること
    await expect(page.locator('[data-status="reviewing"]')).toBeVisible()

    // 「提出」ボタンが消えること（提出後はアクション不可）
    await expect(submitButton).not.toBeVisible()

    await page.screenshot({ path: 'playwright-report/03-document-submitted-reviewing.png' })
  })
})
