import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/grade-comparison')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'TeacherAssignment') && !context.can('manage:all', 'all')) {
      notifyAccessDenied('No tienes acceso a la comparación de notas')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('tab', 'period', 'grade'),
  gcTime: 0,
})
