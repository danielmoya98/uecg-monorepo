import { useEffect } from 'react'
import { useRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { useAuthStore } from '../store/auth.store'

const SYNC_INTERVAL_MS = 60_000

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

/**
 * Mantiene la sesión al día con el servidor: si cambian los permisos de un rol
 * o el rol de la persona, el menú y las rutas se ajustan sin cerrar sesión (al
 * volver a la pestaña o en un minuto). Si las cookies ya son de otra cuenta, se
 * carga esa cuenta en lugar de seguir mostrando la anterior.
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
        const me = res.data?.user as { id?: string; role?: string; email?: string; permissions?: unknown } | undefined
        const fresh: unknown = me?.permissions
        if (!me || !Array.isArray(fresh)) return

        // Las cookies son de otra cuenta (se inició sesión con otra persona en
        // otra pestaña): la pantalla no puede seguir mostrando la anterior.
        if (me.id && me.id !== current.id) {
          const profile = await api.get('/users/profile').catch(() => null)
          useAuthStore.getState().setUser({
            id: me.id,
            email: me.email ?? '',
            role: me.role ?? '',
            permissions: fresh as string[],
            fullName: profile?.data?.fullName ?? me.email ?? '',
          })
          await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
          await router.invalidate()
          return
        }

        const roleChanged = !!me.role && me.role !== current.role
        if (!roleChanged && sameSet(current.permissions ?? [], fresh as string[])) return
        useAuthStore
          .getState()
          .updateUser({ permissions: fresh as string[], ...(roleChanged ? { role: me.role } : {}) })
        // Espera a que AppRouter entregue el contexto nuevo al router y luego
        // revalida la ruta abierta: si ya no está permitida, la guardia la redirige.
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
        await router.invalidate()
        toast.info(roleChanged ? 'Tu rol cambió: el panel se ajustó.' : 'Tus permisos se actualizaron.')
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
