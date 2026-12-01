import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/classrooms')({
  beforeLoad: ({ context }) => {
    const canManageClassrooms = context.can('manage:all', 'Classroom')

    if (!canManageClassrooms) {
      notifyAccessDenied('ACCESO DENEGADO A LA GESTIÓN DE AULAS Y CURSOS')
      throw redirect({ to: '/dashboard' })
    }
  },
  gcTime: 0,
})
