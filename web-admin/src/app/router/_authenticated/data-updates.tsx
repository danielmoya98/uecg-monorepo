import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/data-updates')({
  beforeLoad: ({ context }) => {
    const canReadRude = context.can('read:all', 'Student') || context.can('manage:all', 'all')

    if (!canReadRude) {
      notifyAccessDenied('Acceso denegado a la Bandeja RUDE')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch(),
  gcTime: 0,
})
