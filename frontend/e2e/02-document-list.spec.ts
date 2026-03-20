/**
 * Journey 2: 書類一覧
 *
 * - 認証済みユーザーが /documents にアクセスすると書類一覧テーブルが表示される
 * - 書類が存在しない場合は「書類がありません」メッセージが表示される
 * - 書類が存在する場合はタイトル・種別・ステータス・作成日が表示される
 * - 「新規作成」ボタンから /documents/new に遷移できる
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
  name: 'Test Creator',
  email: 'creator@example.com',
  password: 'Password1!',
  roles: ['creator'],
}

test.describe('書類一覧ジャーニー', () => {
  let adminToken: string
  let creatorToken: string

  test.beforeEach(async ({ request }) => {
    // approver ユーザーのログイン（既存セットアップを期待）
    adminToken = await loginUser(request, APPROVER.email, APPROVER.password)

    // creator ユーザーを作成してログイン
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
  })

  test('書類がない場合は「書類がありません」が表示される', async ({ page, request }) => {
    await setAuthToken(page, creatorToken)
    await page.goto('/documents')

    // ページが読み込まれるまで待つ
    await expect(page.locator('h1')).toHaveText('書類一覧')

    // 空状態のメッセージが表示されること
    await expect(page.locator('text=書類がありません')).toBeVisible()
    await page.screenshot({ path: 'playwright-report/02-document-list-empty.png' })
  })

  test('書類が存在する場合は一覧に表示される', async ({ page, request }) => {
    // API 経由で書類を作成しておく
    const docId = await createDocument(request, creatorToken, {
      title: 'E2E テスト書類',
      doc_type: 'report',
      form_data: { content: 'テスト内容' },
    })

    await setAuthToken(page, creatorToken)
    await page.goto('/documents')

    await expect(page.locator('h1')).toHaveText('書類一覧')

    // 書類のタイトルがリンクとして表示されること
    await expect(page.locator(`text=E2E テスト書類`)).toBeVisible()

    // 書類種別が日本語で表示されること
    await expect(page.locator('td', { hasText: '作業報告書' }).first()).toBeVisible()

    await page.screenshot({ path: 'playwright-report/02-document-list-with-docs.png' })
  })

  test('「新規作成」ボタンで書類種別選択ページに遷移する', async ({ page }) => {
    await setAuthToken(page, creatorToken)
    await page.goto('/documents')

    await expect(page.locator('h1')).toHaveText('書類一覧')

    await Promise.all([
      page.waitForURL('**/documents/new'),
      page.locator('a', { hasText: '新規作成' }).click(),
    ])

    expect(page.url()).toContain('/documents/new')
    await expect(page.locator('h1')).toHaveText('書類種別の選択')
    await page.screenshot({ path: 'playwright-report/02-document-new-type-select.png' })
  })

  test('書類タイトルをクリックすると詳細ページに遷移する', async ({ page, request }) => {
    const docId = await createDocument(request, creatorToken, {
      title: 'クリックテスト書類',
      doc_type: 'estimate',
      form_data: { amount: '50000' },
    })

    await setAuthToken(page, creatorToken)
    await page.goto('/documents')

    await expect(page.locator('text=クリックテスト書類')).toBeVisible()

    await Promise.all([
      page.waitForURL(`**/documents/${docId}`),
      page.locator(`text=クリックテスト書類`).click(),
    ])

    expect(page.url()).toContain(`/documents/${docId}`)
  })
})
