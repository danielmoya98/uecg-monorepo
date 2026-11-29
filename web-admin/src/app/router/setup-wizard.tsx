import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

// Ruta pública de uso único: su código se descarga solo al visitarla.
export const Route = createFileRoute('/setup-wizard')({
  component: lazyRouteComponent(() => import('@/features/institutions/components/setup-wizard/setup-wizard-page')),
})
