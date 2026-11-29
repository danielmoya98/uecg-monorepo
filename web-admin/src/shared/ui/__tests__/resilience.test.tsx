import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { patchRowOptimistically } from '@/shared/lib/optimistic'
import { useConnection, isNetworkFailure } from '@/shared/api/connection.store'
import { ConnectionBanner } from '@/shared/ui/connection-banner'
import { ErrorScreen } from '@/shared/ui/route-error'

describe('patchRowOptimistically', () => {
  it('cambia la fila en todas las páginas cacheadas y la revierte', async () => {
    const qc = new QueryClient()
    qc.setQueryData(['users', 1], { data: [{ id: 'a', status: 'ACTIVE' }, { id: 'b', status: 'ACTIVE' }], meta: { total: 2 } })
    qc.setQueryData(['users', 2, 'búsqueda'], [{ id: 'a', status: 'ACTIVE' }])
    const rollback = await patchRowOptimistically(qc, ['users'], 'a', { status: 'INACTIVE' })
    expect(qc.getQueryData<{ data: { status: string }[] }>(['users', 1])?.data[0].status).toBe('INACTIVE')
    expect(qc.getQueryData<{ data: { status: string }[] }>(['users', 1])?.data[1].status).toBe('ACTIVE')
    expect(qc.getQueryData<{ status: string }[]>(['users', 2, 'búsqueda'])?.[0].status).toBe('INACTIVE')
    rollback()
    expect(qc.getQueryData<{ data: { status: string }[] }>(['users', 1])?.data[0].status).toBe('ACTIVE')
  })
})

describe('isNetworkFailure', () => {
  it('distingue «sin respuesta» de un error HTTP o una cancelación', () => {
    expect(isNetworkFailure({ code: 'ERR_NETWORK' })).toBe(true)
    expect(isNetworkFailure({ response: { status: 500 } })).toBe(false)
    expect(isNetworkFailure({ code: 'ERR_CANCELED' })).toBe(false)
  })
})

describe('ConnectionBanner', () => {
  beforeEach(() => useConnection.setState({ offline: false, slowCount: 0, offlineSince: null }))

  it('avisa sin conexión y, al volver, refresca y confirma', async () => {
    const qc = new QueryClient()
    const refetch = vi.spyOn(qc, 'refetchQueries').mockResolvedValue()
    render(
      <QueryClientProvider client={qc}>
        <ConnectionBanner />
      </QueryClientProvider>,
    )
    act(() => useConnection.getState().markOffline())
    expect(await screen.findByRole('alert')).toHaveTextContent(/sin conexión con el servidor/i)

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }))
    await waitFor(() => expect(useConnection.getState().offline).toBe(false))
    expect(refetch).toHaveBeenCalledWith({ type: 'active' })
  })

  it('muestra «el servidor está tardando» mientras hay peticiones lentas', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ConnectionBanner />
      </QueryClientProvider>,
    )
    act(() => useConnection.getState().slowStart())
    expect(await screen.findByText(/está tardando/i)).toBeInTheDocument()
  })
})

describe('ErrorScreen', () => {
  it('ante un trozo de código obsoleto ofrece recargar (versión nueva)', () => {
    render(<ErrorScreen error={new TypeError('Failed to fetch dynamically imported module: /assets/x.js')} onRetry={() => {}} />)
    expect(screen.getByText(/versión nueva/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /recargar página/i })).toBeInTheDocument()
  })

  it('error genérico: Reintentar llama a onRetry y el detalle técnico es opcional', () => {
    const onRetry = vi.fn()
    render(<ErrorScreen error={new Error('boom')} onRetry={onRetry} />)
    expect(screen.queryByText('boom')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /detalle técnico/i }))
    expect(screen.getByText('boom')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('un 403 explica que falta el permiso', () => {
    render(<ErrorScreen error={{ isAxiosError: true, response: { status: 403 } }} onRetry={() => {}} />)
    expect(screen.getByText(/no tienes acceso/i)).toBeInTheDocument()
  })
})
