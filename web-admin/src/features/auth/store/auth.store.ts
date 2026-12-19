import { create } from 'zustand'

import { resetDownloads } from '@/shared/lib/downloads'
import type { AuthUser } from '../types/auth.types'

interface AuthStore {
  user: AuthUser | null

  setUser: (user: AuthUser | null) => void

  updateUser: (partial: Partial<AuthUser>) => void

  clearUser: () => void
}

const getInitialUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem('uecg_user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: getInitialUser(),

  setUser: (user) => {
    set({ user })
    if (user) {
      localStorage.setItem('uecg_user', JSON.stringify(user))
    } else {
      localStorage.removeItem('uecg_user')
    }
  },

  updateUser: (partial) => {
    set((state) => {
      if (!state.user) return state
      const updated = { ...state.user, ...partial }
      localStorage.setItem('uecg_user', JSON.stringify(updated))
      return { user: updated }
    })
  },

  clearUser: () => {
    set({ user: null })
    localStorage.removeItem('uecg_user')
    localStorage.removeItem('uecg_setup_token')
  },
}))

// Los documentos generados llevan datos personales: no pasan de una persona a otra.
useAuthStore.subscribe((state, prev) => {
  if (prev.user && state.user?.id !== prev.user.id) resetDownloads()
})

if (typeof window !== 'undefined') {
  // Sync state from other tabs
  window.addEventListener('storage', (event) => {
    if (event.key === 'uecg_user') {
      try {
        const user = event.newValue ? JSON.parse(event.newValue) : null
        useAuthStore.setState({ user })
      } catch {
        useAuthStore.setState({ user: null })
      }
    }
  })

  // Sync state from manual updates in the same window
  window.addEventListener('storage-update', () => {
    try {
      const raw = localStorage.getItem('uecg_user')
      const user = raw ? JSON.parse(raw) : null
      useAuthStore.setState({ user })
    } catch {
      useAuthStore.setState({ user: null })
    }
  })
}
