import { createFileRoute, redirect } from '@tanstack/react-router'
import { toast } from 'sonner'

export const Route = createFileRoute('/_authenticated/students/import')({
  beforeLoad: ({ context }) => {
    // Mismo permiso que exige POST /students/import-excel (write:any:Enrollment).
    const canCreateStudent =
      context.can('write:any', 'Enrollment') ||
      context.can('manage:all', 'all')

    if (!canCreateStudent) {
      toast.error('No tienes permisos para realizar importaciones masivas.')
      throw redirect({ to: '/students' })
    }
  },
  gcTime: 0,
})
