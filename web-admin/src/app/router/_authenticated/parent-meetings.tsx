import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/parent-meetings')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'Citation') && !context.can('read:own', 'Enrollment')) {
      notifyAccessDenied('No tienes acceso a las reuniones de padres')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
