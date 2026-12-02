import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/website')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'Website') && !context.can('manage:all', 'all')) {
      notifyAccessDenied('Acceso denegado al Sitio Web')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
