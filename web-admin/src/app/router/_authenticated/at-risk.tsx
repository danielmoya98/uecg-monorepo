import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/at-risk')({
  beforeLoad: ({ context }) => {
    if (!context.can('update:own', 'Grade')) {
      notifyAccessDenied('Esta lista es para docentes con materias asignadas')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('assignment', 'reason'),
  gcTime: 0,
})
