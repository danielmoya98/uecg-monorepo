import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/notices')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'Notice') && !context.can('manage:all', 'all')) {
      notifyAccessDenied('Acceso denegado a Avisos y Comunicados')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
