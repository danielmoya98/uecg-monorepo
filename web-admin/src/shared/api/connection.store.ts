import { create } from 'zustand'

/**
 * Estado de la conexión con la API local (el PC del colegio).
 *  - offline: la última petición no obtuvo respuesta (servidor apagado, red caída, IP cambiada).
 *  - slow: hay peticiones esperando más de SLOW_MS.
 * Cualquier respuesta HTTP (incluso un 4xx/5xx) significa que el servidor está vivo.
 */
export const SLOW_MS = 4000

interface ConnectionState {
  offline: boolean
  slowCount: number
  /** Marca de tiempo del último cambio a offline (para el contador de reintento). */
  offlineSince: number | null
  markOnline: () => void
  markOffline: () => void
  slowStart: () => void
  slowEnd: () => void
}

export const useConnection = create<ConnectionState>((set, get) => ({
  offline: false,
  slowCount: 0,
  offlineSince: null,
  markOnline: () => {
    if (get().offline) set({ offline: false, offlineSince: null })
  },
  markOffline: () => {
    if (!get().offline) set({ offline: true, offlineSince: Date.now() })
  },
  slowStart: () => set((s) => ({ slowCount: s.slowCount + 1 })),
  slowEnd: () => set((s) => ({ slowCount: Math.max(0, s.slowCount - 1) })),
}))

/** ¿Es un fallo de red (sin respuesta del servidor) y no una cancelación? */
export function isNetworkFailure(error: unknown): boolean {
  const e = error as { response?: unknown; code?: string; name?: string }
  if (e?.response) return false
  if (e?.code === 'ERR_CANCELED' || e?.name === 'CanceledError' || e?.name === 'AbortError') return false
  return true
}
