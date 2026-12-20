import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/teacher-compliance')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'TeacherAssignment') && !context.can('manage:all', 'all')) {
      notifyAccessDenied('No tienes acceso al cumplimiento docente')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('tab', 'reason'),
  gcTime: 0,
})
