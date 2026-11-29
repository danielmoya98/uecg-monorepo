import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/setup-password',
)({
  component: lazyRouteComponent(() => import('@/features/auth/pages/setup-password-page'), 'SetupPasswordPage'),
})
