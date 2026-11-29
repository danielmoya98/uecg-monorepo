import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const send = vi.fn()
vi.mock('../api/notices.service', () => ({ NoticesService: { send: (...a: unknown[]) => send(...a) } }))
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))

import { errorMessage, useSendNotice } from '../hooks/use-notices'

beforeEach(() => {
  send.mockReset()
  toast.success.mockReset()
  toast.error.mockReset()
})

describe('errorMessage', () => {
  it('prefiere el mensaje del envoltorio de errores, luego el de NestJS y si no el texto por defecto', () => {
    expect(errorMessage({ response: { data: { error: { message: 'Audiencia vacía' } } } }, 'x')).toBe('Audiencia vacía')
    expect(errorMessage({ response: { data: { message: ['Título requerido', 'otro'] } } }, 'x')).toBe('Título requerido')
    expect(errorMessage(new Error('red'), 'No se pudo')).toBe('No se pudo')
  })
})

describe('useSendNotice', () => {
  it('al enviar informa a cuántas personas y refresca el historial', async () => {
    send.mockResolvedValue({ recipientsCount: 120, pushSent: 80 })
    const qc = new QueryClient()
    const invalidate = vi.spyOn(qc, 'invalidateQueries')
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    const { result } = renderHook(() => useSendNotice(), { wrapper })
    act(() => result.current.mutate({ title: 'Reunión', body: 'Mañana', audience: { scope: 'ALL' } } as never))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Aviso enviado a 120 personas', expect.anything()))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notice-history'] })
  })

  it('si falla muestra el error del servidor', async () => {
    send.mockRejectedValue({ response: { data: { message: 'Sin destinatarios' } } })
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    const { result } = renderHook(() => useSendNotice(), { wrapper })
    act(() => result.current.mutate({} as never))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Sin destinatarios'))
  })
})
