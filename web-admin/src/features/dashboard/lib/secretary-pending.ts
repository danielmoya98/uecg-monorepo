import type { SecretaryStats } from '../types/dashboard.types'

export type PendingKey = 'updates' | 'observed' | 'rude' | 'guardian'

export interface PendingItem {
  key: PendingKey
  count: number
  label: string
  hint: string
  to: '/data-updates' | '/enrollments' | '/students'
  /** Si el rol puede abrir la pantalla; sin permiso se muestra sin enlace. */
  allowed: boolean
}

const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000))

/** Trámites de secretaría con algo por atender, con su pantalla según permisos. */
export function pendingItems(s: SecretaryStats, can: (action: string, subject: string) => boolean): PendingItem[] {
  const oldest = s.pending.oldestDataUpdateAt ? daysSince(s.pending.oldestDataUpdateAt) : null
  const items: PendingItem[] = [
    {
      key: 'updates',
      count: s.pending.dataUpdates,
      label: 'Solicitudes de actualización RUDE',
      hint:
        oldest == null
          ? 'Enviadas por los apoderados desde la app'
          : oldest === 0
            ? 'La más antigua es de hoy'
            : `La más antigua espera hace ${oldest} día${oldest === 1 ? '' : 's'}`,
      to: '/data-updates',
      allowed: can('read:all', 'Student'),
    },
    {
      key: 'observed',
      count: s.pending.observed,
      label: 'Inscripciones observadas',
      hint: 'Corrige lo que el SIE observó para que queden inscritas',
      to: '/enrollments',
      allowed: can('read:all', 'Enrollment'),
    },
    {
      key: 'rude',
      count: s.pending.withoutRude,
      label: 'Fichas RUDE por completar',
      hint: 'Inscripciones sin la ficha RUDE cargada',
      to: '/enrollments',
      allowed: can('read:all', 'Enrollment'),
    },
    {
      key: 'guardian',
      count: s.pending.withoutGuardian,
      label: 'Estudiantes sin apoderado',
      hint: 'Sin apoderado no reciben avisos ni ven notas en la app',
      to: '/students',
      allowed: can('read:all', 'Student'),
    },
  ]
  return items.filter((i) => i.count > 0)
}
