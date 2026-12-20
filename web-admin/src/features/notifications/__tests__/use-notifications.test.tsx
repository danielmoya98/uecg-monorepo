import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const listeners = new Map<string, (d: unknown) => void>()
const socket = {
  on: (e: string, cb: (d: unknown) => void) => listeners.set(e, cb),
  off: (e: string) => listeners.delete(e),
}
vi.mock('@/features/identity/providers/socket-provider', () => ({ useSocket: () => socket, SSE_RECONNECTED: 'sse-reconnected' }))
vi.mock('@/shared/utils/sound', () => ({ playNotificationSound: vi.fn() }))

const getAll = vi.fn()
const setRead = vi.fn()
vi.mock('../api/notifications.service', () => ({
  NotificationsService: {
    getAll: (...a: unknown[]) => getAll(...a),
    setRead: (...a: unknown[]) => setRead(...a),
    markAllAsRead: vi.fn(),
  },
}))

import { useNotificationActions } from '../hooks/use-notification-actions'
import { useNotifications } from '../hooks/use-notifications'

const n = (id: string, read = false) => ({ id, userId: 'u', type: 'INFO', title: id, message: '', read, createdAt: '' })

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  return renderHook(() => ({ ...useNotifications(), ...useNotificationActions() }), { wrapper })
}

beforeEach(() => {
  listeners.clear()
  getAll.mockReset().mockResolvedValue({ notifications: [n('a'), n('b', true)], unreadCount: 1 })
  setRead.mockReset()
})

describe('useNotifications', () => {
  it('una notificación en tiempo real se agrega arriba y suma al contador (sin duplicar)', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.notifications).toHaveLength(2))
    act(() => listeners.get('notification-received')!(n('c')))
    // React Query notifica a los componentes en un lote diferido: se espera el render.
    await waitFor(() => expect(result.current.notifications[0].id).toBe('c'))
    expect(result.current.unreadCount).toBe(2)
    act(() => listeners.get('notification-received')!(n('c')))
    await waitFor(() => expect(result.current.notifications).toHaveLength(3))
    expect(result.current.unreadCount).toBe(2)
  })

  it('marcar como leída es optimista y se revierte si la API falla', async () => {
    let fail!: (e: Error) => void
    setRead.mockReturnValue(new Promise((_, rej) => (fail = rej)))
    const { result } = setup()
    await waitFor(() => expect(result.current.unreadCount).toBe(1))
    act(() => result.current.setRead([result.current.notifications[0]], true))
    await waitFor(() => expect(result.current.unreadCount).toBe(0))
    getAll.mockResolvedValue({ notifications: [n('a'), n('b', true)], unreadCount: 1 })
    act(() => fail(new Error('500')))
    await waitFor(() => expect(result.current.unreadCount).toBe(1))
  })
})
