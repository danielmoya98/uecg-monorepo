import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, m } from 'framer-motion'
import { RefreshCw, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { useConnection } from '@/shared/api/connection.store'
import { Spinner } from './spinner'

const RETRY_MS = 5000

/** ¿Responde el servidor? Cualquier respuesta HTTP cuenta (incluido un 404 de la raíz). */
async function ping(): Promise<boolean> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 4000)
  try {
    await fetch(String(api.defaults.baseURL), { method: 'GET', cache: 'no-store', signal: ctrl.signal })
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

/**
 * Avisos de conexión con la API local: franja superior cuando no hay respuesta (con
 * reintento automático) y una pastilla discreta cuando el servidor tarda en contestar.
 */
export function ConnectionBanner() {
  const offline = useConnection((s) => s.offline)
  const slow = useConnection((s) => s.slowCount > 0)
  const markOnline = useConnection((s) => s.markOnline)
  const markOffline = useConnection((s) => s.markOffline)
  const queryClient = useQueryClient()
  const [checking, setChecking] = useState(false)
  const wasOffline = useRef(false)

  const check = useCallback(async () => {
    setChecking(true)
    const ok = await ping()
    setChecking(false)
    if (ok) markOnline()
  }, [markOnline])

  // Reintento periódico mientras no hay conexión.
  useEffect(() => {
    if (!offline) return
    const id = setInterval(() => void check(), RETRY_MS)
    return () => clearInterval(id)
  }, [offline, check])

  // Al recuperar la conexión: refrescar lo que está en pantalla y avisar.
  useEffect(() => {
    if (offline) {
      wasOffline.current = true
      return
    }
    if (wasOffline.current) {
      wasOffline.current = false
      void queryClient.refetchQueries({ type: 'active' })
      toast.success('Conexión restablecida')
    }
  }, [offline, queryClient])

  // El navegador también avisa si se pierde la red del equipo.
  useEffect(() => {
    const goOffline = () => markOffline()
    const goOnline = () => void check()
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [markOffline, check])

  return (
    <>
      <AnimatePresence>
        {offline && (
          <m.div
            key="offline"
            role="alert"
            initial={{ y: -48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -48, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
            className="fixed top-0 inset-x-0 z-[10300] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2.5 bg-red-600 text-white shadow-uecg"
          >
            <span className="flex items-center gap-2 text-micro sm:text-caption font-black uppercase tracking-widest">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              Sin conexión con el servidor escolar
            </span>
            <span className="hidden sm:inline text-micro font-bold uppercase tracking-widest text-white/80">
              Los cambios no se guardarán hasta que vuelva · reintentando cada 5 s
            </span>
            <button
              type="button"
              onClick={() => void check()}
              disabled={checking}
              className="inline-flex items-center gap-1.5 h-7 px-3 border border-white/60 text-micro font-black uppercase tracking-widest hover:bg-white hover:text-red-700 transition-colors cursor-pointer disabled:opacity-70"
            >
              {checking ? <Spinner size="xs" label="" /> : <RefreshCw className="w-3 h-3" aria-hidden="true" />}
              Reintentar
            </button>
          </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {slow && !offline && (
          <m.div
            key="slow"
            role="status"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-4 left-4 z-[10300] flex items-center gap-2 px-3 py-2 bg-uecg-elevated border border-uecg-line shadow-uecg text-micro font-black uppercase tracking-widest text-uecg-gray"
          >
            <Spinner size="xs" label="" className="text-uecg-blue" />
            El servidor está tardando en responder…
          </m.div>
        )}
      </AnimatePresence>
    </>
  )
}
