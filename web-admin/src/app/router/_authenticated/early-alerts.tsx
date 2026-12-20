import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/early-alerts')({
  beforeLoad: ({ context }) => {
    if (!context.can('read:all', 'Student') && !context.can('manage:all', 'all')) {
      notifyAccessDenied('No tienes acceso a las alertas tempranas')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('tab', 'classroom', 'reason', 'urgency'),
  gcTime: 0,
})
