import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/enrollments/')({
  // Mismos permisos que el menú (Inscripciones): sin ellos no se muestra una página que fallaría.
  beforeLoad: ({ context }) => {
    const canAccess =
      context.can('read:all', 'Enrollment') || context.can('write:any', 'Enrollment') || context.can('manage:all', 'all')
    if (!canAccess) {
      notifyAccessDenied('No tienes acceso a Inscripciones')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('type', 'from', 'to'),
  gcTime: 0,
})
