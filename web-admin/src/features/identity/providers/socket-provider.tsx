/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState } from 'react'
import { api } from '@/shared/api/client'
import { logger } from '@/shared/utils/logger'
import { useExportsStore } from '@/shared/store/use-exports-store'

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
 * Una pestaña oculta suelta su conexión tras este margen. El navegador solo abre 6
 * conexiones por servidor: con 6 pestañas del panel, cada una con su stream abierto,
 * ninguna petición más salía y todo el panel quedaba esperando.
 */
export const HIDDEN_GRACE_MS = 10_000
/**
 * La API manda un latido cada 15 s. En línea hay proxies delante (Cloudflare, Render)
 * que pueden dejar la conexión «colgada» sin cerrarla: el navegador no se entera y los
 * avisos dejan de llegar. Si pasan STALE_MS sin ningún mensaje, se abre una conexión nueva.
 */
export const STALE_MS = 45_000
const WATCHDOG_EVERY_MS = 15_000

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
  /** Conexión soltada a propósito (pestaña oculta o página abandonada). */
  private paused = false
  private hideTimer: ReturnType<typeof setTimeout> | null = null
  /** Mientras devuelva true la conexión no se suelta (p. ej. una exportación en curso). */
  private readonly mustStayConnected: () => boolean
  /** Último mensaje recibido (latido o evento) de la conexión abierta; null si aún no abre. */
  private lastActivity: number | null = null
  private watchdog: ReturnType<typeof setInterval> | null = null

  constructor(url: string, mustStayConnected: () => boolean = () => false) {
    this.url = url
    this.mustStayConnected = mustStayConnected
    this.open()
    this.watchdog = setInterval(this.checkStale, WATCHDOG_EVERY_MS)
    document.addEventListener('visibilitychange', this.onVisible)
    document.addEventListener('visibilitychange', this.onHidden)
    window.addEventListener('online', this.onVisible)
    window.addEventListener('pagehide', this.onPageHide)
    window.addEventListener('pageshow', this.onVisible)
  }

  /** Pestaña oculta: tras el margen se suelta la conexión, salvo que haga falta. */
  private onHidden = (): void => {
    if (this.disposed || document.visibilityState !== 'hidden' || this.hideTimer) return
    this.hideTimer = setTimeout(() => {
      this.hideTimer = null
      if (this.disposed || document.visibilityState !== 'hidden') return
      // Exportación en curso: su aviso de «listo» llega por aquí; se vuelve a mirar luego.
      if (this.mustStayConnected()) return this.onHidden()
      this.pause()
    }, HIDDEN_GRACE_MS)
  }

  /** Página abandonada (navegar a otra dirección, cerrar): soltar ya la conexión. */
  private onPageHide = (): void => {
    if (!this.disposed) this.pause()
  }

  private touch = (): void => {
    this.lastActivity = Date.now()
  }

  /** Conexión abierta pero muda más allá del margen: se da por muerta y se reabre. */
  private checkStale = (): void => {
    if (this.disposed || this.paused || !this.eventSource || this.lastActivity === null) return
    if (Date.now() - this.lastActivity < STALE_MS) return
    logger.warn('🟠 [SSE] Sin latidos del servidor: se abre una conexión nueva.')
    this.lastActivity = null
    this.scheduleReconnect(0)
  }

  private pause(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
      logger.debug('⏸️ [SSE] Pestaña oculta: conexión en pausa.')
    }
    this.paused = true
  }

  private open(): void {
    logger.debug('🔗 [SSE] Conectando a stream de eventos SSE:', this.url)
    // Send cookies (HttpOnly uecg_access_token) with the EventSource request
    const es = new EventSource(this.url, { withCredentials: true })
    this.eventSource = es
    this.lastActivity = null

    es.onopen = () => {
      this.touch()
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

    // El latido solo sirve para saber que la conexión sigue viva.
    es.addEventListener('heartbeat', this.touch)

    EVENT_TYPES.forEach((type) => {
      es.addEventListener(type, (event) => {
        this.touch()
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
      this.touch()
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
    // La pestaña se ocultó mientras se renovaba la sesión: se abre al volver.
    if (this.paused) return
    this.open()
  }

  /** Al volver a la pestaña o recuperar la red, no esperar al siguiente reintento. */
  private onVisible = (): void => {
    if (this.disposed || document.visibilityState !== 'visible') return
    if (this.hideTimer) {
      clearTimeout(this.hideTimer)
      this.hideTimer = null
    }
    if (this.paused) {
      // Al reabrir, onopen avisa SSE_RECONNECTED y se recarga lo que pudo perderse.
      this.paused = false
      this.open()
      return
    }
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
    if (this.watchdog) {
      clearInterval(this.watchdog)
      this.watchdog = null
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
    if (this.hideTimer) {
      clearTimeout(this.hideTimer)
      this.hideTimer = null
    }
    document.removeEventListener('visibilitychange', this.onVisible)
    document.removeEventListener('visibilitychange', this.onHidden)
    window.removeEventListener('online', this.onVisible)
    window.removeEventListener('pagehide', this.onPageHide)
    window.removeEventListener('pageshow', this.onVisible)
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
      globalClient = new RealtimeSSEClientImpl(sseUrl, () => {
        const exports = useExportsStore.getState()
        return exports.isCarnetsExporting || exports.isTimetablesExporting
      })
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
