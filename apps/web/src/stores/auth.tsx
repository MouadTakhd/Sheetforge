// src/stores/auth.ts
import api from '@/lib/api'
import { create } from 'zustand'

interface UserProfile {
  id: string
  email: string
  firstName: string
  lastName: string
  fullName: string
  role: string
  status: string
  profilePicture: string | null | undefined
}

interface AuthState {
  token: string | null
  isAuthenticated: boolean
  user: UserProfile | null
  login: (token: string, user?: UserProfile) => void
  setUser: (user: UserProfile) => void
  fetchMe: () => Promise<UserProfile | null>
  logout: () => Promise<void>
}

const STORAGE_KEY = 'sheetforge_jwt_token'

export const useAuth = create<AuthState>((set) => ({
  token: typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null,
  isAuthenticated: typeof window !== 'undefined' ? !!localStorage.getItem(STORAGE_KEY) : false,
  user: null,

  login: (token: string, user: UserProfile | null = null) => {
    localStorage.setItem(STORAGE_KEY, token)
    set({ token, isAuthenticated: true, ...(user ? { user } : {}) })
  },

  setUser: (user: UserProfile) => set({ user }),

  fetchMe: async () => {
    const token = localStorage.getItem(STORAGE_KEY)
    if (!token) return null

    try {
      const response = await api.get<UserProfile>('/me')
      set({ user: response.data, isAuthenticated: true })
      return response.data
    } catch (err) {
      localStorage.removeItem(STORAGE_KEY)
      set({ token: null, isAuthenticated: false, user: null })
      return null
    }
  },
  
  logout: async () => {
    try { await api.post('/logout') } catch (e) { console.warn(e) }
    localStorage.removeItem(STORAGE_KEY)
    set({ token: null, isAuthenticated: false, user: null })
  }
}))