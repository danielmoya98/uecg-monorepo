import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

/** Enlaces profundos (buscador Ctrl+K): ?q=…&enrollment=…&open=kardex|carnet|annual y ?classroom=… */
export interface StudentsSearch {
  q?: string
  enrollment?: string
  open?: 'kardex' | 'carnet' | 'annual'
  classroom?: string
}

const asText = (v: unknown) => (typeof v === 'string' && v.trim() ? v : typeof v === 'number' ? String(v) : undefined)

export const Route = createFileRoute('/_authenticated/students/')({
  // Mismos permisos que el menú (Población Escolar): sin ellos no se muestra una página que fallaría.
  beforeLoad: ({ context }) => {
    const canAccess =
      context.can('read:all', 'Student') || context.can('read:own', 'Student') || context.can('manage:all', 'all')
    if (!canAccess) {
      notifyAccessDenied('No tienes acceso a Población Escolar')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: (s: Record<string, unknown>): StudentsSearch => ({
    q: asText(s.q),
    enrollment: asText(s.enrollment),
    open: s.open === 'kardex' || s.open === 'carnet' || s.open === 'annual' ? s.open : undefined,
    classroom: asText(s.classroom),
  }),
  gcTime: 0,
})
