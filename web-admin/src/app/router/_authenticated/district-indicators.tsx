import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/district-indicators')({
  beforeLoad: ({ context }) => {
    if (!context.can('read:all', 'Enrollment') && !context.can('manage:all', 'all')) {
      notifyAccessDenied('No tienes acceso a los indicadores')
      throw redirect({ to: '/dashboard' })
    }
  },
})
