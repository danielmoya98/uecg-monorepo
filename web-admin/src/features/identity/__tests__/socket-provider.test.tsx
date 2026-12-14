import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { useEffect } from 'react'

// EventSource falso: permite emitir eventos como si llegaran del servidor.
class FakeEventSource {
  static last: FakeEventSource | null = null
  handlers = new Map<string, (e: { data: string }) => void>()
  onerror: (() => void) | null = null
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  readyState = 0
  closed = false
  url: string
  constructor(url: string) {
    this.url = url
    FakeEventSource.last = this
  }
  addEventListener(type: string, cb: (e: { data: string }) => void) {
    this.handlers.set(type, cb)
  }
  close() {
    this.closed = true
    this.readyState = 2
  }
  emit(type: string, data: unknown) {
    this.handlers.get(type)?.({ data: JSON.stringify(data) })
  }
}
vi.stubGlobal('EventSource', FakeEventSource)

const apiGet = vi.hoisted(() => vi.fn())
vi.mock('@/shared/api/client', () => ({ api: { get: apiGet } }))

import { SocketProvider, useSocket, SSE_RECONNECTED, STALE_MS } from '../providers/socket-provider'

function Listener({ event, onData }: { event: string; onData: (d: unknown) => void }) {
  const socket = useSocket()
  useEffect(() => {
    socket?.on(event, onData)
    return () => socket?.off(event, onData)
  }, [socket, event, onData])
  return null
}

beforeEach(() => localStorage.setItem('uecg_user', '{}'))

describe('SocketProvider (SSE)', () => {
  it('entrega el evento desenvuelto y también la variante por gestión', () => {
    const general = vi.fn()
    const perYear = vi.fn()
    render(
      <SocketProvider>
        <Listener event="export-ready" onData={general} />
        <Listener event="export-ready-y2026" onData={perYear} />
      </SocketProvider>,
    )
    act(() => FakeEventSource.last!.emit('export-ready', { data: { fileName: 'h.zip', academicYearId: 'y2026' } }))
    expect(general).toHaveBeenCalledWith({ fileName: 'h.zip', academicYearId: 'y2026' })
    expect(perYear).toHaveBeenCalledTimes(1)
  })

  it('al desmontar el oyente deja de recibir eventos', () => {
    const cb = vi.fn()
    const { rerender } = render(
      <SocketProvider>
        <Listener event="notification-received" onData={cb} />
      </SocketProvider>,
    )
    rerender(<SocketProvider>{null}</SocketProvider>)
    act(() => FakeEventSource.last!.emit('notification-received', { id: 'n1' }))
    expect(cb).not.toHaveBeenCalled()
  })

  it('un mensaje mal formado no rompe a los demás oyentes', () => {
    const cb = vi.fn()
    render(
      <SocketProvider>
        <Listener event="carnets-ready" onData={cb} />
      </SocketProvider>,
    )
    expect(() => FakeEventSource.last!.handlers.get('carnets-ready')!({ data: '{no json' })).not.toThrow()
    act(() => FakeEventSource.last!.emit('carnets-ready', { fileName: 'c.zip' }))
    expect(cb).toHaveBeenCalledWith({ fileName: 'c.zip' })
  })

  it('si el servidor cierra la conexión (token vencido), renueva la sesión y reconecta', async () => {
    vi.useFakeTimers()
    try {
      apiGet.mockResolvedValue({ data: {} })
      const reconnected = vi.fn()
      const notified = vi.fn()
      render(
        <SocketProvider>
          <Listener event={SSE_RECONNECTED} onData={reconnected} />
          <Listener event="notification-received" onData={notified} />
        </SocketProvider>,
      )
      const first = FakeEventSource.last!
      act(() => first.onopen?.())

      // 401: el navegador marca la conexión como CLOSED y ya no reintenta por su cuenta.
      first.readyState = 2
      act(() => first.onerror?.())
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000)
      })

      expect(apiGet).toHaveBeenCalledTimes(1)
      const second = FakeEventSource.last!
      expect(second).not.toBe(first)
      act(() => second.onopen?.())
      expect(reconnected).toHaveBeenCalledTimes(1)

      act(() => second.emit('notification-received', { id: 'n2' }))
      expect(notified).toHaveBeenCalledWith({ id: 'n2' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('si la conexión queda muda (sin latidos), abre otra y avisa para recargar', async () => {
    // Cliente nuevo: el de las pruebas anteriores tiene su vigilancia con relojes reales.
    localStorage.removeItem('uecg_user')
    render(<SocketProvider>{null}</SocketProvider>).unmount()
    localStorage.setItem('uecg_user', '{}')
    vi.useFakeTimers()
    try {
      apiGet.mockResolvedValue({ data: {} })
      const reconnected = vi.fn()
      render(
        <SocketProvider>
          <Listener event={SSE_RECONNECTED} onData={reconnected} />
        </SocketProvider>,
      )
      const first = FakeEventSource.last!
      act(() => first.onopen?.())

      // Con latidos cada 15 s la conexión se mantiene.
      for (let i = 0; i < 4; i++) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(15_000)
        })
        act(() => first.emit('heartbeat', 'keep-alive'))
      }
      expect(FakeEventSource.last).toBe(first)
      expect(first.closed).toBe(false)

      // Proxy colgado: no llega nada más.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(STALE_MS + 15_000)
      })
      expect(first.closed).toBe(true)
      const second = FakeEventSource.last!
      expect(second).not.toBe(first)
      act(() => second.onopen?.())
      expect(reconnected).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('un corte breve (el navegador sigue reintentando) no fuerza otra conexión', () => {
    render(
      <SocketProvider>
        <Listener event="export-ready" onData={vi.fn()} />
      </SocketProvider>,
    )
    const es = FakeEventSource.last!
    es.readyState = 0 // CONNECTING
    act(() => es.onerror?.())
    expect(FakeEventSource.last).toBe(es)
    expect(es.closed).toBe(false)
  })
})
