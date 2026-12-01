import { useEffect } from 'react'
import { useRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { useAuthStore } from '../store/auth.store'

const SYNC_INTERVAL_MS = 60_000

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

/**
 * Mantiene los permisos de la sesión al día con la matriz de roles: si la
 * dirección o el administrador cambia los permisos de un rol, el menú y las
 * rutas se ajustan sin cerrar sesión (al volver a la pestaña o en un minuto).
 */
export function usePermissionSync() {
  const router = useRouter()

  useEffect(() => {
    let running = false
    const sync = async () => {
      if (running || document.visibilityState !== 'visible') return
      const current = useAuthStore.getState().user
      if (!current) return
      running = true
      try {
        const res = await api.get('/auth/me')
        const fresh: unknown = res.data?.user?.permissions
        if (!Array.isArray(fresh)) return
        if (sameSet(current.permissions ?? [], fresh as string[])) return
        useAuthStore.getState().updateUser({ permissions: fresh as string[] })
        // Espera a que AppRouter entregue el contexto nuevo al router y luego
        // revalida la ruta abierta: si ya no está permitida, la guardia la redirige.
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
        await router.invalidate()
        toast.info('Tus permisos se actualizaron.')
      } catch {
        // Sin conexión o sesión vencida: lo resuelve el interceptor de la API.
      } finally {
        running = false
      }
    }

    const onVisible = () => void sync()
    void sync() // Al abrir o recargar el panel.
    const timer = setInterval(sync, SYNC_INTERVAL_MS)
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onVisible)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [router])
}
