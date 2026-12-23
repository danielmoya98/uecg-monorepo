import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/surveys')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'Notice')) {
      notifyAccessDenied('No tienes acceso a las encuestas')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
