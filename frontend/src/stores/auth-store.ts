import { create } from 'zustand'
import type { User } from '../types'

const TOKEN_KEY = 'access_token'

interface AuthState {
  token: string | null
  user: User | null
  initialized: boolean
  login: (token: string, user: User) => void
  logout: () => void
  initialize: () => string | null
  restoreSession: (user: User) => void
  setInitialized: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  initialized: false,

  login: (token: string, user: User) => {
    localStorage.setItem(TOKEN_KEY, token)
    set({ token, user, initialized: true })
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({ token: null, user: null, initialized: true })
  },

  initialize: () => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) {
      set({ token })
      return token
    }
    set({ initialized: true })
    return null
  },

  restoreSession: (user: User) => set({ user, initialized: true }),

  setInitialized: () => set({ initialized: true }),
}))
