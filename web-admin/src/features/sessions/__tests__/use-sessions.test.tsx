import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const list = vi.fn()
vi.mock('../api/sessions.service', () => ({
  SessionsService: { list: (...a: unknown[]) => list(...a), revoke: vi.fn(), revokeAllForUser: vi.fn() },
}))
vi.mock('@/shared/hooks/use-debounce', () => ({ useDebounce: <T,>(v: T) => v }))

import { useSessions } from '../hooks/use-sessions'

beforeEach(() => list.mockReset().mockResolvedValue({ data: [], meta: { total: 0, totalPages: 1 } }))

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  return renderHook(() => useSessions(), { wrapper })
}

describe('useSessions', () => {
  it('al cambiar la búsqueda vuelve a la página 1 y consulta con el texto nuevo', async () => {
    const { result } = setup()
    act(() => result.current.setPage(3))
    expect(result.current.page).toBe(3)
    act(() => result.current.setSearch('ana'))
    expect(result.current.page).toBe(1)
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(1, 'ana', {}, ''))
  })

  it('al cambiar un filtro también vuelve a la página 1', () => {
    const { result } = setup()
    act(() => result.current.setPage(2))
    act(() => result.current.setFilters({ role: 'DOCENTE' } as never))
    expect(result.current.page).toBe(1)
  })
})
