/**
 * Journey 6: ユーザー管理
 *
 * - approver でログインするとユーザー管理画面にアクセスできる
 * - creator でログインするとナビに「ユーザー管理」リンクが表示されない
 */

import { test, expect } from '@playwright/test'
import { loginUser, setAuthToken } from './helpers/api'

const APPROVER = {
  name: 'Admin Approver',
  email: 'admin@example.com',
  password: 'Password1!',
  roles: ['creator', 'reviewer', 'approver'],
}

const CREATOR = {
  name: 'Creator Only',
  email: 'creator@test.com',
  password: 'password123',
}

test.describe('ユーザー管理ジャーニー', () => {
  let approverToken: string
  let creatorToken: string

  test.beforeEach(async ({ request }) => {
    try {
      approverToken = await loginUser(request, APPROVER.email, APPROVER.password)
    } catch {
      const seedRes = await request.post('http://localhost:8000/api/seed', { data: APPROVER })
      if (seedRes.ok()) {
        approverToken = await loginUser(request, APPROVER.email, APPROVER.password)
      }
    }
    try {
      creatorToken = await loginUser(request, CREATOR.email, CREATOR.password)
    } catch {
      const seedRes = await request.post('http://localhost:8000/api/seed', {
        data: { ...CREATOR, roles: ['creator'] },
      })
      if (seedRes.ok()) {
        creatorToken = await loginUser(request, CREATOR.email, CREATOR.password)
      }
    }
  })

  test('approver はユーザー管理画面にアクセスできる', async ({ page }) => {
    await setAuthToken(page, approverToken)
    await page.goto('/users')

    await expect(page).not.toHaveURL(/\/login/)
    await expect(page).not.toHaveURL(/\/dashboard/)
    await expect(page.getByRole('heading', { name: 'ユーザー管理' })).toBeVisible()
    await page.screenshot({ path: 'playwright-report/06-user-mgmt-approver.png' })
  })

  test('approver のナビに「ユーザー管理」リンクが表示される', async ({ page }) => {
    await setAuthToken(page, approverToken)
    await page.goto('/dashboard')

    await expect(page.getByRole('link', { name: 'ユーザー管理' })).toBeVisible()
  })

  test('creator のナビに「ユーザー管理」リンクが表示されない', async ({ page }) => {
    await setAuthToken(page, creatorToken)
    await page.goto('/dashboard')

    await expect(page.getByRole('link', { name: 'ユーザー管理' })).not.toBeVisible()
    await page.screenshot({ path: 'playwright-report/06-user-mgmt-creator-no-link.png' })
  })
})
