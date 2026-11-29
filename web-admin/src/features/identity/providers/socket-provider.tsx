/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState } from 'react'
import { api } from '@/shared/api/client'
import { logger } from '@/shared/utils/logger'

/** Cada suscriptor declara el tipo de su evento: `socket.on<ExportReady>('export-ready', fn)`. */
export interface RealtimeSSEClient {
  on<T = unknown>(event: string, callback: (data: T) => void): void;
  off<T = unknown>(event: string, callback?: (data: T) => void): void;
}

type Listener = (data: unknown) => void

const SocketContext = createContext<RealtimeSSEClient | null>(null)

export const useSocket = (): RealtimeSSEClient | null => useContext(SocketContext)

/** Evento interno: la conexión se recuperó y pudo haberse perdido algún aviso. */
export const SSE_RECONNECTED = 'sse-reconnected'

const EVENT_TYPES = [
  'carnets-ready',
  'carnets-progress',
  'carnets-failed',
  'export-reports-ready',
  'export-ready',
  'export-progress',
  'export-failed',
  'institution-updated',
  'notification-received',
]

/** `EventSource.CLOSED`: el navegador dejó de reintentar (p. ej. 401 por token vencido). */
const ES_CLOSED = 2
const MAX_BACKOFF_MS = 30_000

/**
 * Por defecto, ante una respuesta no válida (401 al vencer el token de acceso de 15 min)
 * el navegador cierra el EventSource para siempre y no vuelve a llegar ningún aviso.
 * Al detectarlo se renueva la sesión con una petición normal (el interceptor de axios
 * refresca la cookie) y se reconecta con espera creciente.
 */
class RealtimeSSEClientImpl implements RealtimeSSEClient {
  private eventSource: EventSource | null = null
  private listeners = new Map<string, Set<Listener>>()
  private readonly url: string
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private attempts = 0
  private hadConnection = false
  private disposed = false

  constructor(url: string) {
    this.url = url
    this.open()
    document.addEventListener('visibilitychange', this.onVisible)
    window.addEventListener('online', this.onVisible)
  }

  private open(): void {
    logger.debug('🔗 [SSE] Conectando a stream de eventos SSE:', this.url)
    // Send cookies (HttpOnly uecg_access_token) with the EventSource request
    const es = new EventSource(this.url, { withCredentials: true })
    this.eventSource = es

    es.onopen = () => {
      if (this.hadConnection) {
        logger.debug('🟢 [SSE] Conexión restablecida.')
        this.trigger(SSE_RECONNECTED, null)
      }
      this.hadConnection = true
      this.attempts = 0
    }

    es.onerror = () => {
      // CONNECTING: el navegador reintenta solo (caída de red breve). CLOSED: hay que intervenir.
      if (es.readyState !== ES_CLOSED || this.disposed) return
      logger.warn('🔴 [SSE] Conexión cerrada por el servidor; se reintentará.')
      this.scheduleReconnect()
    }

    EVENT_TYPES.forEach((type) => {
      es.addEventListener(type, (event) => {
        try {
          const parsed = JSON.parse((event as MessageEvent).data)
          const payload = parsed?.data !== undefined ? parsed.data : parsed
          const yearId = payload?.academicYearId || parsed?.academicYearId

          this.trigger(type, payload)
          if (yearId) {
            this.trigger(`${type}-${yearId}`, payload)
          }
        } catch (e) {
          logger.error('[SSE] Error parseando datos del evento:', e)
        }
      })
    })

    // Fallback dual para mensajes no tipados o encapsulados
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data)
        const type = parsed?.type
        const payload = parsed?.data !== undefined ? parsed.data : parsed
        const yearId = payload?.academicYearId || parsed?.academicYearId

        if (type) {
          this.trigger(type, payload)
          if (yearId) {
            this.trigger(`${type}-${yearId}`, payload)
          }
        }
      } catch {
        // Ignorar pings o texto plano
      }
    }
  }

  private scheduleReconnect(delay?: number): void {
    this.eventSource?.close()
    this.eventSource = null
    if (this.retryTimer || this.disposed) return
    const wait = delay ?? Math.min(MAX_BACKOFF_MS, 2000 * 2 ** this.attempts)
    this.attempts++
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      void this.reconnect()
    }, wait)
  }

  private async reconnect(): Promise<void> {
    if (this.disposed) return
    // Una petición autenticada cualquiera: si el token venció, el interceptor lo renueva.
    try {
      await api.get('/notifications?limit=1')
    } catch {
      // Sin red o sesión terminada: si se cerró la sesión, el proveedor desconecta.
    }
    if (this.disposed) return
    if (!localStorage.getItem('uecg_user')) {
      this.disconnect()
      return
    }
    this.open()
  }

  /** Al volver a la pestaña o recuperar la red, no esperar al siguiente reintento. */
  private onVisible = (): void => {
    if (this.disposed || document.visibilityState !== 'visible') return
    if (this.eventSource && this.eventSource.readyState !== ES_CLOSED) return
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
    this.scheduleReconnect(0)
  }

  on<T = unknown>(event: string, callback: (data: T) => void): void {
    let callbacks = this.listeners.get(event)
    if (!callbacks) {
      callbacks = new Set()
      this.listeners.set(event, callbacks)
    }
    // El bus guarda el oyente sin tipo; el suscriptor conoce la forma de su evento.
    callbacks.add(callback as Listener)
  }

  off<T = unknown>(event: string, callback?: (data: T) => void): void {
    if (!callback) {
      this.listeners.delete(event)
      return
    }
    const callbacks = this.listeners.get(event)
    if (callbacks) {
      callbacks.delete(callback as Listener)
      if (callbacks.size === 0) {
        this.listeners.delete(event)
      }
    }
  }

  disconnect(): void {
    this.disposed = true
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
    document.removeEventListener('visibilitychange', this.onVisible)
    window.removeEventListener('online', this.onVisible)
    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
      logger.debug('🔌 [SSE] Conexión EventSource cerrada.')
    }
  }

  private trigger(type: string, data: unknown): void {
    const callbacks = this.listeners.get(type)
    if (callbacks) {
      callbacks.forEach((cb) => {
        try {
          cb(data)
        } catch (e) {
          logger.error('[SSE] Error ejecutando callback de evento:', e)
        }
      })
    }
  }
}

interface SocketProviderProps {
  children: React.ReactNode
}

let globalClient: RealtimeSSEClientImpl | null = null
let activeConnectionsCount = 0
let disconnectTimeout: ReturnType<typeof setTimeout> | null = null

export const SocketProvider = ({ children }: SocketProviderProps) => {
  const [client] = useState<RealtimeSSEClient>(() => {
    if (!globalClient) {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1'
      const sseUrl = `${apiUrl}/realtime/events`
      globalClient = new RealtimeSSEClientImpl(sseUrl)
    }
    return globalClient
  })

  useEffect(() => {
    if (disconnectTimeout) {
      clearTimeout(disconnectTimeout)
      disconnectTimeout = null
    }

    activeConnectionsCount++

    return () => {
      activeConnectionsCount--
      if (activeConnectionsCount === 0) {
        // Si el usuario cerró sesión (el localStorage ya no tiene 'uecg_user'), desconectamos de inmediato por seguridad
        const isUserLoggedIn = !!localStorage.getItem('uecg_user')
        if (!isUserLoggedIn) {
          if (globalClient) {
            globalClient.disconnect()
            globalClient = null
          }
        } else {
          // De lo contrario, debouncamos la desconexión 1.5s por si es solo un remount de rutas (TanStack Router)
          disconnectTimeout = setTimeout(() => {
            if (globalClient) {
              globalClient.disconnect()
              globalClient = null
            }
          }, 1500)
        }
      }
    }
  }, [])

  return <SocketContext.Provider value={client}>{children}</SocketContext.Provider>
}
