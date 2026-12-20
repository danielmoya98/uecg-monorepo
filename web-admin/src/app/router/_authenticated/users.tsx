import { createFileRoute, redirect } from '@tanstack/react-router'
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute('/_authenticated/users')({
  beforeLoad: ({ context }) => {
    const canManageUsers = context.can('manage:all', 'User')

    if (!canManageUsers) {
      notifyAccessDenied('ACCESO DENEGADO A LA ADMINISTRACIÓN DE USUARIOS')
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: listSearch('tab', 'role', 'status'),
  gcTime: 0,
})
