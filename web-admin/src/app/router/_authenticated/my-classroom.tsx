import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/my-classroom')({
  beforeLoad: ({ context }) => {
    if (!context.can('read:own', 'Enrollment')) {
      notifyAccessDenied('No tienes acceso a la vista del asesor de curso')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('classroom', 'show'),
  gcTime: 0,
})
