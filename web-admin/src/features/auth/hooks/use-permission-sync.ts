import { useEffect } from 'react'
import { useRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { AuthService } from '../api/auth.service'
import { isMobileOnly } from '../lib/panel-access'
import { useAuthStore } from '../store/auth.store'
import type { ActiveDelegation } from '../types/auth.types'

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
        const me = res.data?.user as
          | { id?: string; role?: string; email?: string; permissions?: unknown; delegations?: ActiveDelegation[] }
          | undefined
        const fresh: unknown = me?.permissions
        if (!me || !Array.isArray(fresh)) return
        const delegations = me.delegations ?? []

        // Las cookies son de otra cuenta (se inició sesión con otra persona en
        // otra pestaña): la pantalla no puede seguir mostrando la anterior.
        if (me.id && me.id !== current.id) {
          const profile = await api.get('/users/profile').catch(() => null)
          useAuthStore.getState().setUser({
            id: me.id,
            email: me.email ?? '',
            role: me.role ?? '',
            permissions: fresh as string[],
            delegations,
            fullName: profile?.data?.fullName ?? me.email ?? '',
          })
          await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
          await router.invalidate()
          return
        }

        const roleChanged = !!me.role && me.role !== current.role
        // Terminó la tarea delegada de quien solo usa la app móvil: ya no tiene nada que hacer aquí.
        if (isMobileOnly(me.role ?? current.role) && !delegations.length) {
          await AuthService.logout().catch(() => undefined)
          toast.info('Tu tarea delegada terminó. Sigue usando la aplicación móvil como siempre.')
          return
        }

        const before = current.delegations ?? []
        const started = delegations.filter((d) => !before.some((b) => b.id === d.id))
        const ended = before.filter((b) => !delegations.some((d) => d.id === b.id))
        if (!roleChanged && !started.length && !ended.length && sameSet(current.permissions ?? [], fresh as string[])) return
        useAuthStore
          .getState()
          .updateUser({ permissions: fresh as string[], delegations, ...(roleChanged ? { role: me.role } : {}) })
        // Espera a que AppRouter entregue el contexto nuevo al router y luego
        // revalida la ruta abierta: si ya no está permitida, la guardia la redirige.
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
        await router.invalidate()
        if (roleChanged) toast.info('Tu rol cambió: el panel se ajustó.')
        else if (started.length) toast.info(`Te delegaron: ${started.map((d) => d.label).join(', ')}`)
        else if (ended.length) toast.info(`Terminó tu tarea delegada: ${ended.map((d) => d.label).join(', ')}`)
        else toast.info('Tus permisos se actualizaron.')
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
