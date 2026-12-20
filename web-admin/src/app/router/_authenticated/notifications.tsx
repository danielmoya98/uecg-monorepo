import { createFileRoute } from '@tanstack/react-router'
import { listSearch } from '@/shared/lib/url-filters'

// Sin guardia de permisos: cada persona ve solo sus propias notificaciones.
export const Route = createFileRoute('/_authenticated/notifications')({
  validateSearch: listSearch('category', 'state', 'priority'),
  gcTime: 0,
})
