/**
 * Journey 1: ログイン
 *
 * - 正しい認証情報でログインすると /dashboard にリダイレクトされる
 * - 誤った認証情報ではエラーメッセージが表示される
 * - 未認証状態で /dashboard へ直接アクセスすると /login にリダイレクトされる
 */

import { test, expect } from '@playwright/test'
import { loginUser, createUser } from './helpers/api'

// テスト用ユーザー定義
const APPROVER = {
  name: 'Admin Approver',
  email: 'admin@example.com',
  password: 'Password1!',
  roles: ['creator', 'reviewer', 'approver'],
}

test.describe('ログインジャーニー', () => {
  let adminToken: string

  test.beforeEach(async ({ request }) => {
    // approver ユーザーを作成するには既存の approver が必要なので
    // シードユーザーをまず作成する（バックエンドが空の場合を想定）
    //
    // NOTE: バックエンドの /api/users は approver ロールが必要。
    // 最初のユーザーを作成するため、バックエンドが seed エンドポイントを
    // 持たない場合は DB に直接シードが必要です。
    // ここでは既に seed データが存在することを前提とし、
    // テストごとに DB が空の場合はスキップされます。
    try {
      // バックエンドに既存の管理者アカウントがなければこのブロックは失敗する
      adminToken = await loginUser(request, APPROVER.email, APPROVER.password)
    } catch {
      // 初回: seed ユーザーが存在しない場合のフォールバック
      // バックエンドに seed エンドポイントがあれば使う
      const seedRes = await request.post('http://localhost:8000/api/seed', {
        data: APPROVER,
      })
      if (seedRes.ok()) {
        adminToken = await loginUser(request, APPROVER.email, APPROVER.password)
      }
    }
  })

  test('正しい認証情報でログインすると /dashboard にリダイレクトされる', async ({ page }) => {
    // ログイン画面にアクセス
    await page.goto('/login')
    await expect(page.locator('h1')).toHaveText('DocFlow ログイン')

    // フォームに入力してサブミット
    await page.locator('#email').fill(APPROVER.email)
    await page.locator('#password').fill(APPROVER.password)

    await Promise.all([
      page.waitForURL('**/dashboard'),
      page.locator('button[type="submit"]').click(),
    ])

    // ダッシュボードに到達していることを確認
    expect(page.url()).toContain('/dashboard')
    await page.screenshot({ path: 'playwright-report/01-login-success.png' })
  })

  test('誤ったパスワードではエラーメッセージが表示される', async ({ page }) => {
    await page.goto('/login')

    await page.locator('#email').fill(APPROVER.email)
    await page.locator('#password').fill('wrong-password')
    await page.locator('button[type="submit"]').click()

    // エラーメッセージが表示されること
    await expect(
      page.locator('text=メールアドレスまたはパスワードが正しくありません'),
    ).toBeVisible()

    // URL が /login のまま
    expect(page.url()).toContain('/login')
    await page.screenshot({ path: 'playwright-report/01-login-error.png' })
  })

  test('存在しないメールアドレスではエラーメッセージが表示される', async ({ page }) => {
    await page.goto('/login')

    await page.locator('#email').fill('notexist@example.com')
    await page.locator('#password').fill('somepassword')
    await page.locator('button[type="submit"]').click()

    await expect(
      page.locator('text=メールアドレスまたはパスワードが正しくありません'),
    ).toBeVisible()
  })

  test('未認証で /dashboard にアクセスすると /login にリダイレクトされる', async ({ page }) => {
    // localStorage を空にした状態でアクセス
    await page.goto('/dashboard')
    await page.waitForURL('**/login')
    expect(page.url()).toContain('/login')
  })
})
