import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useAuthStore } from '../auth-store'

const mockUser = {
  id: 'user-1',
  name: 'Alice',
  email: 'alice@test.com',
  roles: ['creator'] as const,
}

beforeEach(() => {
  // Reset store and localStorage before each test
  localStorage.clear()
  useAuthStore.setState({ token: null, user: null })
})

describe('useAuthStore', () => {
  describe('login', () => {
    it('login saves token and user to store', () => {
      const { login } = useAuthStore.getState()
      login('my-token', mockUser)

      const state = useAuthStore.getState()
      expect(state.token).toBe('my-token')
      expect(state.user).toEqual(mockUser)
    })

    it('login saves token to localStorage', () => {
      const { login } = useAuthStore.getState()
      login('my-token', mockUser)

      expect(localStorage.getItem('access_token')).toBe('my-token')
    })
  })

  describe('logout', () => {
    it('logout clears token and user from store', () => {
      useAuthStore.setState({ token: 'my-token', user: mockUser })

      const { logout } = useAuthStore.getState()
      logout()

      const state = useAuthStore.getState()
      expect(state.token).toBeNull()
      expect(state.user).toBeNull()
    })

    it('logout removes token from localStorage', () => {
      localStorage.setItem('access_token', 'my-token')
      useAuthStore.setState({ token: 'my-token', user: mockUser })

      const { logout } = useAuthStore.getState()
      logout()

      expect(localStorage.getItem('access_token')).toBeNull()
    })
  })

  describe('initialize', () => {
    it('initialize restores token from localStorage when present', () => {
      localStorage.setItem('access_token', 'stored-token')

      const { initialize } = useAuthStore.getState()
      initialize()

      const state = useAuthStore.getState()
      expect(state.token).toBe('stored-token')
    })

    it('initialize does nothing when no token in localStorage', () => {
      const { initialize } = useAuthStore.getState()
      initialize()

      const state = useAuthStore.getState()
      expect(state.token).toBeNull()
    })
  })
})
