/**
 * API helpers used in test beforeEach hooks to set up test data.
 *
 * These functions call the backend directly via the Playwright `request` fixture
 * (bypassing the browser), so they work even when the frontend is not yet loaded.
 *
 * All helpers assume the backend is reachable at http://localhost:8000.
 */

import type { APIRequestContext } from '@playwright/test'

const API_BASE = 'http://localhost:8000/api'

export interface UserSeed {
  id: string
  name: string
  email: string
  password: string
  roles: string[]
  token: string
}

/**
 * Creates a user via POST /api/users (requires an existing approver token)
 * or bootstraps the first approver directly through the seed endpoint if one exists.
 *
 * For E2E convenience we always create an "admin" approver first using a
 * dedicated seed route.  If the backend does not expose a seed route we fall
 * back to the regular users endpoint with a pre-existing token.
 */
export async function createUser(
  request: APIRequestContext,
  adminToken: string,
  name: string,
  email: string,
  password: string,
  roles: string[],
): Promise<string> {
  const res = await request.post(`${API_BASE}/users`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { name, email, password, roles },
  })
  if (!res.ok()) {
    throw new Error(`createUser failed: ${res.status()} ${await res.text()}`)
  }
  const body = await res.json()
  return body.id as string
}

export async function loginUser(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<string> {
  const res = await request.post(`${API_BASE}/auth/login`, {
    data: { email, password },
  })
  if (!res.ok()) {
    throw new Error(`login failed for ${email}: ${res.status()} ${await res.text()}`)
  }
  const body = await res.json()
  return body.access_token as string
}

export async function createDocument(
  request: APIRequestContext,
  token: string,
  payload: {
    title: string
    doc_type: string
    form_data?: Record<string, unknown>
    reviewer_id?: string
    approver_id?: string
  },
): Promise<string> {
  const res = await request.post(`${API_BASE}/documents`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      title: payload.title,
      doc_type: payload.doc_type,
      form_data: payload.form_data ?? {},
      reviewer_id: payload.reviewer_id ?? null,
      approver_id: payload.approver_id ?? null,
    },
  })
  if (!res.ok()) {
    throw new Error(`createDocument failed: ${res.status()} ${await res.text()}`)
  }
  const body = await res.json()
  return body.id as string
}

export async function submitDocument(
  request: APIRequestContext,
  token: string,
  docId: string,
): Promise<void> {
  const res = await request.post(`${API_BASE}/documents/${docId}/submit`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok()) {
    throw new Error(`submitDocument failed: ${res.status()} ${await res.text()}`)
  }
}

export async function reviewApproveDocument(
  request: APIRequestContext,
  token: string,
  docId: string,
): Promise<void> {
  const res = await request.post(`${API_BASE}/documents/${docId}/review/approve`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok()) {
    throw new Error(`reviewApprove failed: ${res.status()} ${await res.text()}`)
  }
}

export async function reviewRejectDocument(
  request: APIRequestContext,
  token: string,
  docId: string,
  comment: string,
): Promise<void> {
  const res = await request.post(`${API_BASE}/documents/${docId}/review/reject`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { comment },
  })
  if (!res.ok()) {
    throw new Error(`reviewReject failed: ${res.status()} ${await res.text()}`)
  }
}

/**
 * Stores the JWT into localStorage so the React app restores the session
 * without requiring the user to fill in the login form in every test.
 */
/**
 * Injects the JWT into localStorage under the key the auth store reads ('access_token').
 * Must be called before page.goto() so the initScript runs before React hydrates.
 */
export async function setAuthToken(
  page: import('@playwright/test').Page,
  token: string,
): Promise<void> {
  await page.addInitScript((t: string) => {
    window.localStorage.setItem('access_token', t)
  }, token)
}
