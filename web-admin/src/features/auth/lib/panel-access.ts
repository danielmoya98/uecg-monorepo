import { api } from '@/shared/api/client'
import type { AuthUser } from '../types/auth.types'

/** Roles que usan la app móvil; al panel entran solo mientras tengan una tarea delegada. */
const MOBILE_ONLY_ROLES = ['PADRE', 'ESTUDIANTE', 'PORTERO']

export const isMobileOnly = (role?: string | null) => MOBILE_ONLY_ROLES.includes(role ?? '')

export const MOBILE_ONLY_MESSAGE =
  'Tu perfil utiliza la aplicación móvil. El panel web es solo para el personal administrativo y docente.'

/**
 * Completa la sesión recién abierta con lo que rige ahora (permisos del rol más tareas
 * delegadas). `null` si esa persona no tiene nada que hacer en el panel.
 */
export async function withLiveAccess(user: AuthUser): Promise<AuthUser | null> {
  const me = await api
    .get('/auth/me')
    .then((r) => r.data?.user as Partial<AuthUser> | undefined)
    .catch(() => undefined)
  const delegations = me?.delegations ?? []
  if (isMobileOnly(user.role) && !delegations.length) return null
  return { ...user, permissions: me?.permissions ?? user.permissions, delegations }
}
