import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/sessions')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'Session') && !context.can('manage:all', 'all')) {
      notifyAccessDenied('Acceso denegado a Sesiones Activas')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
