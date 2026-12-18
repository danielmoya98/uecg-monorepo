import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch, searchText } from '@/shared/lib/url-filters'

const filters = listSearch('level', 'classroom', 'shift', 'status', 'gender', 'folder')

/**
 * Filtros de la lista, más los enlaces que abren un cajón (buscador Ctrl+K):
 * ?q=…&enrollment=…&open=kardex|carnet|annual
 */
export type StudentsSearch = ReturnType<typeof filters> & {
  enrollment?: string
  open?: 'kardex' | 'carnet' | 'annual'
}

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
    ...filters(s),
    enrollment: searchText(s.enrollment),
    open: s.open === 'kardex' || s.open === 'carnet' || s.open === 'annual' ? s.open : undefined,
  }),
  gcTime: 0,
})
