import { createFileRoute, redirect } from '@tanstack/react-router'
import { toast } from 'sonner'

export const Route = createFileRoute('/_authenticated/sessions')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'Session') && !context.can('manage:all', 'all')) {
      toast.error('Acceso denegado a Sesiones Activas')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
