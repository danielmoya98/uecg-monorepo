import { createFileRoute, redirect, Outlet } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute('/_authenticated/enrollments')({
  beforeLoad: ({ context }) => {
    const canRead =
      context.can('read:all', 'Enrollment') ||
      context.can('read:own', 'Student') ||
      context.can('manage:all', 'all')

    if (!canRead) {
      notifyAccessDenied('No tienes permisos para ver las inscripciones.')
      throw redirect({ to: '/dashboard' })
    }
  },
  component: Outlet,
  gcTime: 0,
})
