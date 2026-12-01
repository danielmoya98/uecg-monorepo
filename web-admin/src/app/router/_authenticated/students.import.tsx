import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/students/import')({
  beforeLoad: ({ context }) => {
    // Mismo permiso que exige POST /students/import-excel (write:any:Enrollment).
    const canCreateStudent =
      context.can('write:any', 'Enrollment') ||
      context.can('manage:all', 'all')

    if (!canCreateStudent) {
      notifyAccessDenied('No tienes permisos para realizar importaciones masivas.')
      throw redirect({ to: '/students' })
    }
  },
  gcTime: 0,
})
