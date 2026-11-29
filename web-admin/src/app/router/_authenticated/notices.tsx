import { createFileRoute, redirect } from '@tanstack/react-router'
import { toast } from 'sonner'

export const Route = createFileRoute('/_authenticated/notices')({
  beforeLoad: ({ context }) => {
    if (!context.can('manage:all', 'Notice') && !context.can('manage:all', 'all')) {
      toast.error('Acceso denegado a Avisos y Comunicados')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
