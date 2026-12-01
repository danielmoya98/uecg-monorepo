import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/enrollments/new')({
  beforeLoad: ({ context }) => {
    const canManage =
      context.can('write:any', 'Enrollment') ||
      context.can('manage:all', 'all')

    if (!canManage) {
      notifyAccessDenied('No tienes autorización para acceder a la Ventanilla de Inscripciones.')
      throw redirect({ to: '/enrollments' })
    }
  },
  gcTime: 0,
})
