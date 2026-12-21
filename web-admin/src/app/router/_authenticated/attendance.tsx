import { createFileRoute, redirect } from '@tanstack/react-router'
import { listSearch } from '@/shared/lib/url-filters'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/attendance')({
  beforeLoad: ({ context }) => {
    const hasAccess =
      context.can('create:own', 'Attendance') ||
      context.can('read:all', 'Attendance') ||
      context.can('manage:all', 'Attendance')

    if (!hasAccess) {
      notifyAccessDenied('Acceso denegado al Control de Asistencia')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('tab', 'class'),
  gcTime: 0,
})
