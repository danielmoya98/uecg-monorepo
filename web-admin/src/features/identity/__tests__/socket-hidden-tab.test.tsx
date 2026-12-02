import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { useEffect } from 'react'

// EventSource falso: cuenta cuántos streams se abren y cuáles se cierran.
class FakeEventSource {
  static all: FakeEventSource[] = []
  onerror: (() => void) | null = null
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  readyState = 1
  closed = false
  url: string
  constructor(url: string) {
    this.url = url
    FakeEventSource.all.push(this)
  }
  addEventListener() {}
  close() {
    this.closed = true
    this.readyState = 2
  }
}
vi.stubGlobal('EventSource', FakeEventSource)
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn().mockResolvedValue({}) } }))

import { SocketProvider, useSocket, SSE_RECONNECTED, HIDDEN_GRACE_MS } from '../providers/socket-provider'
import { useExportsStore } from '@/shared/store/use-exports-store'

let visibility: DocumentVisibilityState = 'visible'
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
const setVisibility = (v: DocumentVisibilityState) => {
  visibility = v
  document.dispatchEvent(new Event('visibilitychange'))
}
const open = () => FakeEventSource.all.filter((e) => !e.closed)

function OnReconnect({ fn }: { fn: () => void }) {
  const socket = useSocket()
  useEffect(() => {
    socket?.on(SSE_RECONNECTED, fn)
    return () => socket?.off(SSE_RECONNECTED, fn)
  }, [socket, fn])
  return null
}

describe('Conexión en vivo con la pestaña oculta', () => {
  const reconnected = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.setItem('uecg_user', '{}')
    useExportsStore.setState({ isCarnetsExporting: false, isTimetablesExporting: false })
    visibility = 'visible'
    render(
      <SocketProvider>
        <OnReconnect fn={reconnected} />
      </SocketProvider>,
    )
    // El cliente es único por pestaña: si quedó en pausa de otra prueba, se reabre.
    act(() => setVisibility('visible'))
    act(() => open().at(-1)?.onopen?.())
    reconnected.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('suelta la conexión tras el margen y la reabre al volver avisando la reconexión', () => {
    expect(open()).toHaveLength(1)
    act(() => setVisibility('hidden'))
    act(() => vi.advanceTimersByTime(HIDDEN_GRACE_MS - 100))
    expect(open()).toHaveLength(1)
    act(() => vi.advanceTimersByTime(200))
    expect(open()).toHaveLength(0)

    act(() => setVisibility('visible'))
    expect(open()).toHaveLength(1)
    act(() => open()[0].onopen?.())
    expect(reconnected).toHaveBeenCalledTimes(1)
  })

  it('un vistazo breve a otra pestaña no corta nada', () => {
    const before = FakeEventSource.all.length
    act(() => setVisibility('hidden'))
    act(() => vi.advanceTimersByTime(3000))
    act(() => setVisibility('visible'))
    act(() => vi.advanceTimersByTime(HIDDEN_GRACE_MS * 2))
    expect(open()).toHaveLength(1)
    expect(FakeEventSource.all.length).toBe(before)
  })

  it('con una exportación en curso no suelta la conexión hasta que termine', () => {
    useExportsStore.setState({ isCarnetsExporting: true })
    act(() => setVisibility('hidden'))
    act(() => vi.advanceTimersByTime(HIDDEN_GRACE_MS * 3))
    expect(open()).toHaveLength(1)

    useExportsStore.setState({ isCarnetsExporting: false })
    act(() => vi.advanceTimersByTime(HIDDEN_GRACE_MS))
    expect(open()).toHaveLength(0)
  })

  it('al abandonar la página la suelta de inmediato', () => {
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(open()).toHaveLength(0)
  })
})
