import { useRouteContext, useRouterState } from '@tanstack/react-router'
import { findNavMatch } from '@/shared/constants/navigation'
import type { BreadcrumbItem } from '@/shared/ui/page-header'

type ContextWithUser = { user?: { permissions?: string[] } | null }

/**
 * Migas de pan sacadas del menú lateral: «Categoría › Pantalla › …trail».
 * Así los nombres coinciden siempre con el sidebar y cada nivel lleva a su pantalla.
 * `trail` agrega los niveles internos (pestaña, subpantalla como «Importar desde Excel»).
 */
export function useNavBreadcrumbs(trail: BreadcrumbItem[] = []): BreadcrumbItem[] {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const ctx = useRouteContext({ strict: false }) as ContextWithUser | undefined
  const permissions = ctx?.user?.permissions ?? []

  const match = pathname ? findNavMatch(pathname, permissions) : undefined
  if (!match) return trail
  return [
    { label: match.category.title },
    { label: match.item.name, href: match.item.href, icon: trail.length ? undefined : match.item.icon },
    ...trail,
  ]
}
